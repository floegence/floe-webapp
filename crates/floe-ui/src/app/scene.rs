use super::{Application, Runtime, Tone, view::Kind};
use crate::{Palette, mix};
use serde::Serialize;
/// Logical x, y, width and height. Color channels are packed in RGBA order.
pub type Rect = [f32; 4];
#[derive(Serialize, Clone, Debug)]
pub struct Node {
    pub id: String,
    pub role: &'static str,
    pub label: String,
    pub rect: Rect,
    pub selected: bool,
    pub value: Option<String>,
    pub position: usize,
    pub count: usize,
}
#[derive(Serialize, Debug)]
#[serde(tag = "op", rename_all = "snake_case")]
pub enum Draw {
    Box {
        rect: Rect,
        color: u32,
        radius: f32,
    },
    Label {
        rect: Rect,
        color: u32,
        text: String,
        size: f32,
        bold: bool,
    },
    Field {
        id: String,
        rect: Rect,
        color: u32,
        muted: u32,
        value: String,
        label: String,
    },
    Clip {
        rect: Rect,
    },
    End,
}
#[derive(Serialize)]
pub struct Frame {
    pub version: u32,
    pub revision: u64,
    pub title: &'static str,
    pub size: [f32; 2],
    pub dark: bool,
    pub active: bool,
    pub focus: String,
    pub hovered: Option<String>,
    pub nodes: Vec<Node>,
    pub draw: Vec<Draw>,
}
fn inset([x, y, w, h]: Rect, n: f32) -> Rect {
    [x + n, y + n, w - 2. * n, h - 2. * n]
}
pub(super) fn contains([l, t, w, h]: Rect, x: f32, y: f32) -> bool {
    x >= l && y >= t && x < l + w && y < t + h
}
impl Frame {
    pub fn hit(&self, x: f32, y: f32) -> Option<&Node> {
        self.nodes
            .iter()
            .rev()
            .find(|n| !matches!(n.role, "img" | "text") && contains(n.rect, x, y))
    }
    fn fill(&mut self, r: Rect, c: u32, radius: f32) {
        if r[2] > 0. && r[3] > 0. {
            self.draw.push(Draw::Box {
                rect: r,
                color: c,
                radius: radius.min(r[2] * 0.5).min(r[3] * 0.5),
            })
        }
    }
    fn label(&mut self, r: Rect, t: &str, n: f32, bold: bool, color: u32) {
        if r[2] > 0. && r[3] > 0. && !t.is_empty() {
            self.draw.push(Draw::Label {
                rect: r,
                text: t.into(),
                size: n,
                bold,
                color,
            })
        }
    }
    fn node(
        &mut self,
        id: &str,
        role: &'static str,
        label: &str,
        rect: Rect,
        selected: bool,
    ) -> &mut Node {
        self.nodes.push(Node {
            id: id.into(),
            role,
            label: label.into(),
            rect,
            selected,
            value: None,
            position: 0,
            count: 0,
        });
        self.nodes.last_mut().unwrap()
    }
    pub(super) fn from_runtime<A: Application>(rt: &Runtime<A>) -> Self {
        let dark = rt.app.dark();
        let p = Palette::new(dark);
        let width = rt.cx.width;
        let height = rt.cx.height;
        let mut s = Frame {
            version: 1,
            revision: rt.revision,
            title: A::TITLE,
            size: [width, height],
            dark,
            active: rt.active(),
            focus: rt.focus.clone(),
            hovered: rt.hover.target().cloned(),
            nodes: vec![],
            draw: vec![],
        };
        s.fill([0., 0., width, height], p.bg, 0.);
        for widget in &rt.widgets {
            let id = &widget.id;
            let r = widget.rect;
            let [x, y, w, h] = r;
            if w <= 0. || h <= 0. {
                continue;
            }
            let hot = rt.hover.amount(id);
            let focus = rt.focus == *id;
            let ring = focus && rt.keyboard;
            match &widget.kind {
                Kind::Panel(card) => {
                    if *card {
                        s.fill(r, p.rule, 13.);
                        s.fill(inset(r, 1.), p.card, 12.)
                    }
                }
                Kind::Text(text, tone) => {
                    let (size, bold, ink) = match tone {
                        Tone::Title => (24., true, p.ink),
                        Tone::Caption => (12., false, p.muted),
                        Tone::Eyebrow => (11., true, p.pressed),
                        Tone::Metric => (30., true, p.ink),
                        Tone::Body => (14., false, p.ink),
                    };
                    s.label(r, text, size, bold, ink);
                    s.node(id, "text", text, r, false);
                }
                Kind::Button {
                    label,
                    selected,
                    primary,
                    ..
                } => {
                    let bg = if *primary {
                        p.pressed
                    } else if *selected {
                        mix(p.card, p.pressed, 0.14)
                    } else {
                        p.bg
                    };
                    if ring {
                        s.fill(inset(r, -2.), p.pressed, 10.)
                    }
                    s.fill(r, mix(bg, p.pressed, hot * 0.1), 8.);
                    s.label(
                        [x + 12., y, w - 22., h],
                        label,
                        13.,
                        *primary || *selected,
                        if *primary {
                            p.on_pressed
                        } else if *selected {
                            p.pressed
                        } else {
                            p.ink
                        },
                    );
                    s.node(id, "button", label, r, *selected);
                }
                Kind::Switch(label, on, _) => {
                    if ring {
                        s.fill(r, p.pressed, 8.);
                        s.fill(inset(r, 2.), p.card, 6.);
                    }
                    let amount = rt.switches[id].value();
                    s.label([x + 6., y, w - 58., h], label, 14., false, p.ink);
                    s.fill(
                        [x + w - 42., y + h * 0.5 - 10., 36., 20.],
                        mix(p.thumb, p.pressed, amount),
                        10.,
                    );
                    s.fill(
                        [x + w - 39. + 16. * amount, y + h * 0.5 - 7., 14., 14.],
                        if dark && *on { p.bg } else { 0xffffffff },
                        7.,
                    );
                    s.node(id, "switch", label, r, *on);
                }
                Kind::Divider { .. } => {
                    s.fill(
                        [x + w * 0.5 - 1., y + 8., 2., h - 16.],
                        mix(p.rule, p.pressed, if ring { 1. } else { hot }),
                        1.,
                    );
                    s.fill(
                        [x + w * 0.5 - 1.5, y + h * 0.5 - 15., 3., 30.],
                        if ring { p.pressed } else { p.thumb },
                        1.5,
                    );
                    s.node(id, "separator", "Resize panels", r, false);
                }
                Kind::Field { value, label, .. } => {
                    s.fill(
                        r,
                        if focus {
                            p.pressed
                        } else {
                            mix(p.thumb, p.pressed, hot * 0.5)
                        },
                        8.,
                    );
                    s.fill(inset(r, 1.), p.card, 7.);
                    s.draw.push(Draw::Field {
                        id: id.clone(),
                        rect: [x + 11., y, w - 22., h],
                        value: value.clone(),
                        label: label.clone(),
                        color: p.ink,
                        muted: p.muted,
                    });
                    s.node(id, "textbox", label, r, false).value = Some(value.clone());
                }
                Kind::List {
                    label,
                    rows,
                    selected,
                    ..
                } => {
                    let list = &rt.scroll[id];
                    s.node(id, "listbox", label, r, false).count = rows.len();
                    if ring {
                        s.fill(inset(r, -2.), p.pressed, 9.);
                        s.fill(r, p.card, 7.);
                    }
                    s.draw.push(Draw::Clip { rect: r });
                    let first = rows.at(list.offset);
                    let last = rows
                        .at(list.offset + list.height)
                        .saturating_add(1)
                        .min(rows.len());
                    for i in first..last {
                        let row = rows.row(i).unwrap();
                        let key = format!("{id}#{}", row.key);
                        let top = y + (rows.y(i) - list.offset) as f32;
                        let rh = f32::from(row.height);
                        let bottom = (top + rh).min(y + h);
                        if bottom <= top.max(y) {
                            continue;
                        }
                        let selected = *selected == Some(row.key);
                        let cursor = ring && list.cursor == Some(row.key);
                        let rect = [x, top + 1., w - 6., rh - 2.];
                        if cursor {
                            s.fill(rect, p.pressed, 7.);
                        }
                        let bg = mix(
                            p.card,
                            p.pressed,
                            if selected {
                                0.15
                            } else {
                                0.075 * rt.hover.amount(&key)
                            },
                        );
                        s.fill(inset(rect, if cursor { 1. } else { 0. }), bg, 7.);
                        let badge = if w >= 320. && !row.badge.is_empty() {
                            96.
                        } else {
                            0.
                        };
                        let detail = !row.detail.is_empty() && rh >= 44.;
                        let accent =
                            [p.pressed, 0x9370baff, 0xbe7a46ff, 0x537ec1ff][row.key as usize % 4];
                        s.fill([x + 10., top + rh * 0.5 - 5., 10., 10.], accent, 4.);
                        s.label(
                            [
                                x + 31.,
                                top + if detail { rh * 0.5 - 19. } else { 0. },
                                w - 48. - badge,
                                if detail { 20. } else { rh },
                            ],
                            &row.title,
                            14.,
                            selected || detail,
                            p.ink,
                        );
                        if detail {
                            s.label(
                                [x + 31., top + rh * 0.5 + 1., w - 48. - badge, 18.],
                                &row.detail,
                                12.,
                                false,
                                p.muted,
                            );
                        }
                        if badge > 0. {
                            s.label(
                                [x + w - badge, top, badge - 12., rh],
                                &row.badge,
                                12.,
                                false,
                                p.muted,
                            );
                        }
                        let node = s.node(
                            &key,
                            "option",
                            &row.title,
                            [x, top.max(y), w - 6., bottom - top.max(y)],
                            selected,
                        );
                        node.position = i + 1;
                        node.count = rows.len();
                    }
                    let length = rows.y(rows.len());
                    if length > list.height {
                        let thumb = (h * h / length as f32).max(18.).min(h);
                        s.fill(
                            [
                                x + w - 4.,
                                y + (h - thumb) * (list.offset / (length - list.height)) as f32,
                                3.,
                                thumb,
                            ],
                            p.thumb,
                            1.5,
                        );
                    }
                    s.draw.push(Draw::End);
                }
                Kind::Chart(label, data) => {
                    let slot = w / data.len().max(1) as f32;
                    let peak = data.iter().copied().fold(1., f32::max);
                    for (i, v) in data.iter().enumerate() {
                        let n = (v / peak).clamp(0., 1.);
                        let bh = n * h;
                        s.fill(
                            [x + i as f32 * slot, y + h - bh, slot * 0.72, bh],
                            mix(p.card, p.pressed, 0.38 + n * 0.62),
                            4.,
                        );
                    }
                    s.node(id, "img", label, r, false);
                }
            }
        }
        s
    }
}
