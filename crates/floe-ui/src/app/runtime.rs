use super::{Application, Element, Frame, Rect, Rows, ViewContext, view::Kind};
use crate::{Hover, Motion};
use serde::Deserialize;
use std::collections::{HashMap, HashSet};
use taffy::prelude::{AvailableSpace, NodeId, Size, TaffyTree, length};

#[derive(Deserialize, Debug)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum Event {
    Resize {
        width: f32,
        height: f32,
        reduced: bool,
    },
    Hover {
        point: Option<[f32; 2]>,
    },
    Focus {
        id: String,
        keyboard: bool,
    },
    Activate {
        id: String,
    },
    Edit {
        id: String,
        value: String,
    },
    Key {
        key: String,
        shift: bool,
    },
    Scroll {
        id: String,
        dy: f64,
    },
    Drag {
        id: String,
        dx: f32,
    },
    Tick {
        ms: u32,
    },
}
#[derive(Default)]
struct Layout {
    tree: TaffyTree<()>,
    nodes: HashMap<String, NodeId>,
}
impl Layout {
    fn bind<M>(&mut self, e: &Element<M>, seen: &mut HashSet<String>) -> NodeId {
        assert!(seen.insert(e.id.clone()), "duplicate component id {}", e.id);
        let children: Vec<_> = e.children.iter().map(|c| self.bind(c, seen)).collect();
        let node = *self
            .nodes
            .entry(e.id.clone())
            .or_insert_with(|| self.tree.new_leaf(e.style.clone()).unwrap());
        if self.tree.style(node).unwrap() != &e.style {
            self.tree.set_style(node, e.style.clone()).unwrap();
        }
        if self.tree.children(node).unwrap() != children {
            self.tree.set_children(node, &children).unwrap();
        }
        node
    }
    fn collect<M>(&self, e: Element<M>, x: f32, y: f32, result: &mut Vec<Widget<M>>) {
        let layout = self.tree.layout(self.nodes[&e.id]).unwrap();
        let x = x + layout.location.x;
        let y = y + layout.location.y;
        result.push(Widget {
            id: e.id,
            kind: e.kind,
            rect: [x, y, layout.size.width, layout.size.height],
        });
        for child in e.children {
            self.collect(child, x, y, result);
        }
    }
    fn update<M>(
        &mut self,
        mut root: Element<M>,
        cx: &ViewContext,
        split: &mut HashMap<String, f32>,
        widths: &mut Bookmarks<f32>,
    ) -> Vec<Widget<M>> {
        fn apply<M>(
            e: &mut Element<M>,
            splits: &mut HashMap<String, f32>,
            widths: &mut Bookmarks<f32>,
        ) {
            if let [lead, bar, _] = &mut e.children[..]
                && let Kind::Divider { initial, min, max } = bar.kind
            {
                let width = splits
                    .entry(bar.id.clone())
                    .or_insert_with(|| widths.take(&bar.id).unwrap_or(initial));
                *width = width.clamp(min, max);
                lead.style.size.width = length(*width);
            }
            for c in &mut e.children {
                apply(c, splits, widths)
            }
        }
        apply(&mut root, split, widths);
        root.style.size = Size {
            width: length(cx.width),
            height: length(cx.height),
        };
        let mut seen = HashSet::new();
        let id = self.bind(&root, &mut seen);
        self.nodes.retain(|key, node| {
            if seen.contains(key) {
                return true;
            }
            self.tree.remove(*node).unwrap();
            false
        });
        self.tree
            .compute_layout(
                id,
                Size {
                    width: AvailableSpace::Definite(cx.width),
                    height: AvailableSpace::Definite(cx.height),
                },
            )
            .unwrap();
        let mut widgets = vec![];
        self.collect(root, 0., 0., &mut widgets);
        widgets
    }
}
pub(super) struct Widget<M> {
    pub id: String,
    pub rect: Rect,
    pub kind: Kind<M>,
}
impl<M> Widget<M> {
    fn interactive(&self) -> bool {
        matches!(
            self.kind,
            Kind::Button { .. }
                | Kind::Field { .. }
                | Kind::Switch(..)
                | Kind::List { .. }
                | Kind::Divider { .. }
        ) && self.rect[2] > 0.
            && self.rect[3] > 0.
    }
}
pub(super) struct Scroll {
    pub rows: Rows,
    pub offset: f64,
    pub cursor: Option<u64>,
    pub height: f64,
}
impl Scroll {
    fn update(&mut self, data: &Rows, h: f32) {
        if !data.same(&self.rows) {
            let i = self.rows.at(self.offset);
            self.offset = self
                .rows
                .row(i)
                .and_then(|r| data.position(r.key))
                .map_or(0., |j| {
                    data.y(j) + (self.offset - self.rows.y(i)).min(data.y(j + 1) - data.y(j) - 1.)
                });
            self.rows = data.clone();
            self.cursor = self.cursor.filter(|key| data.position(*key).is_some());
        }
        self.height = h.into();
        self.scroll(0.);
    }
    fn scroll(&mut self, dy: f64) -> bool {
        let before = self.offset;
        if dy.is_finite() {
            self.offset =
                (before + dy).clamp(0., (self.rows.y(self.rows.len()) - self.height).max(0.));
        }
        before != self.offset
    }
    fn navigate(&mut self, key: &str) -> Option<u64> {
        let rows = &self.rows;
        let end = rows.len().checked_sub(1)?;
        let idx = self
            .cursor
            .and_then(|k| rows.position(k))
            .filter(|i| rows.y(*i) < self.offset + self.height && rows.y(*i + 1) > self.offset);
        let first = rows.at(self.offset).min(end);
        let next = match key {
            "home" => 0,
            "end" => end,
            "down" => idx.map_or(first, |i| (i + 1).min(end)),
            "up" => idx.map_or(first, |i| i.saturating_sub(1)),
            "pagedown" => rows.at(rows.y(idx.unwrap_or(first)) + self.height).min(end),
            "pageup" => rows.at((rows.y(idx.unwrap_or(first)) - self.height).max(0.)),
            "enter" | "space" => return idx.map(|i| rows.row(i).unwrap().key),
            _ => return None,
        };
        self.cursor = Some(rows.row(next).unwrap().key);
        self.offset = self.offset.clamp(
            (rows.y(next + 1) - self.height).max(0.).min(rows.y(next)),
            rows.y(next),
        );
        None
    }
}
// Only retain small bookmarks across responsive remounts and route changes.
// Never retain an unmounted collection or its rendering closure.
#[derive(Default)]
struct Bookmarks<T>(std::collections::VecDeque<(String, T)>);
impl<T> Bookmarks<T> {
    fn take(&mut self, id: &str) -> Option<T> {
        let i = self.0.iter().position(|(k, _)| k == id)?;
        self.0.remove(i).map(|(_, v)| v)
    }
    fn save(&mut self, id: &str, v: T) {
        self.take(id);
        if self.0.len() == 32 {
            self.0.pop_front();
        }
        self.0.push_back((id.into(), v));
    }
}
/// Stable target IDs come from the displayed frame. Recheck membership against
/// the current model so late events cannot activate a replacement row.
pub struct Runtime<A: Application> {
    pub(super) app: A,
    pub(super) cx: ViewContext,
    layout: Layout,
    pub(super) widgets: Vec<Widget<A::Message>>,
    pub(super) scroll: HashMap<String, Scroll>,
    split: HashMap<String, f32>,
    offsets: Bookmarks<(u64, f64)>,
    widths: Bookmarks<f32>,
    pub(super) focus: String,
    pub(super) keyboard: bool,
    pointer: Option<[f32; 2]>,
    pub(super) hover: Hover<String>,
    pub(super) switches: HashMap<String, Motion>,
    pub(super) revision: u64,
}
impl<A: Application> Runtime<A> {
    pub fn new(app: A, width: f32, height: f32, reduced: bool) -> Self {
        let mut me = Self {
            app,
            cx: ViewContext {
                width,
                height,
                reduced_motion: reduced,
            },
            layout: Layout::default(),
            widgets: vec![],
            scroll: HashMap::new(),
            split: HashMap::new(),
            offsets: Bookmarks::default(),
            widths: Bookmarks::default(),
            focus: String::new(),
            keyboard: false,
            pointer: None,
            hover: Hover::default(),
            switches: HashMap::new(),
            revision: 1,
        };
        me.rebuild();
        me
    }
    fn rebuild(&mut self) {
        self.widgets = self.layout.update(
            self.app.view(&self.cx),
            &self.cx,
            &mut self.split,
            &mut self.widths,
        );
        self.scroll.retain(|id, s| {
            let keep = self
                .widgets
                .iter()
                .any(|w| &w.id == id && matches!(w.kind, Kind::List { .. }));
            if !keep {
                let i = s.rows.at(s.offset);
                if let Some(row) = s.rows.row(i) {
                    self.offsets.save(id, (row.key, s.offset - s.rows.y(i)));
                }
            }
            keep
        });
        self.switches.retain(|id, _| {
            self.widgets
                .iter()
                .any(|w| &w.id == id && matches!(w.kind, Kind::Switch(..)))
        });
        self.split.retain(|id, width| {
            let keep = self.layout.nodes.contains_key(id);
            if !keep {
                self.widths.save(id, *width);
            }
            keep
        });
        if !self
            .widgets
            .iter()
            .any(|w| w.interactive() && w.id == self.focus)
        {
            self.focus.clear()
        }
        for w in &self.widgets {
            match &w.kind {
                Kind::List { rows, selected, .. } => self
                    .scroll
                    .entry(w.id.clone())
                    .or_insert_with(|| Scroll {
                        rows: rows.clone(),
                        offset: self
                            .offsets
                            .take(&w.id)
                            .and_then(|(key, dy)| {
                                rows.position(key)
                                    .map(|i| (rows.y(i) + dy).min(rows.y(i + 1) - 1.))
                            })
                            .unwrap_or(0.),
                        height: 0.,
                        cursor: *selected,
                    })
                    .update(rows, w.rect[3]),
                Kind::Switch(_, on, _) => {
                    let v = if *on { 1. } else { 0. };
                    self.switches
                        .entry(w.id.clone())
                        .or_insert_with(|| {
                            let mut m = Motion::default();
                            m.snap(v);
                            m
                        })
                        .to(v, 140, self.cx.reduced_motion);
                }
                _ => {}
            }
        }
    }
    pub fn app(&self) -> &A {
        &self.app
    }
    pub fn frame(&self) -> Frame {
        Frame::from_runtime(self)
    }
    pub fn active(&self) -> bool {
        self.hover.active() || self.switches.values().any(|m| m.active())
    }
    pub fn dispatch(&mut self, event: Event) -> bool {
        let retarget = !matches!(event, Event::Tick { .. } | Event::Hover { .. });
        let changed = self.handle(event);
        if changed && retarget && self.pointer.is_some() {
            self.retarget();
        }
        if changed {
            self.revision += 1;
        }
        changed
    }
    // Retain the pointer in viewport coordinates. Scrolling, filtering and
    // resizing can move another control under a stationary pointer.
    fn retarget(&mut self) -> bool {
        let target = self.pointer.and_then(|[x, y]| {
            let w = self
                .widgets
                .iter()
                .rev()
                .find(|w| w.interactive() && super::scene::contains(w.rect, x, y))?;
            if let Some(s) = self.scroll.get(&w.id)
                && x < w.rect[0] + w.rect[2] - 6.
            {
                let i = s.rows.at(s.offset + f64::from(y - w.rect[1]));
                if let Some(row) = s.rows.row(i) {
                    return Some(format!("{}#{}", w.id, row.key));
                }
            }
            Some(w.id.clone())
        });
        self.hover.set(target, self.cx.reduced_motion)
    }
    fn handle(&mut self, event: Event) -> bool {
        use Event::*;
        let msg = match event {
            Resize {
                width,
                height,
                reduced,
            } => {
                if !(width > 0. && height > 0. && width.is_finite() && height.is_finite())
                    || (width, height, reduced)
                        == (self.cx.width, self.cx.height, self.cx.reduced_motion)
                {
                    return false;
                }
                self.cx = ViewContext {
                    width,
                    height,
                    reduced_motion: reduced,
                };
                if reduced {
                    self.hover.advance(u32::MAX);
                }
                None
            }
            Hover { point } => {
                self.pointer = point;
                return self.retarget();
            }
            Tick { ms } => {
                let mut changed = self.hover.advance(ms);
                for m in self.switches.values_mut() {
                    changed |= m.advance(ms);
                }
                return changed;
            }
            Focus { id, keyboard } => {
                let id = base(&id);
                if !id.is_empty() && !self.widgets.iter().any(|w| w.id == id && w.interactive()) {
                    return false;
                }
                if self.focus == id && self.keyboard == keyboard {
                    return false;
                }
                self.focus = id.into();
                self.keyboard = keyboard;
                return true;
            }
            Scroll { id, dy } => {
                return self.scroll.get_mut(base(&id)).is_some_and(|s| s.scroll(dy));
            }
            Drag { id, dx } => {
                let Some(w) = self.widgets.iter().find(|w| w.id == id) else {
                    return false;
                };
                let Kind::Divider { min, max, .. } = w.kind else {
                    return false;
                };
                let width = self.split.get_mut(&id).unwrap();
                let new = (*width + dx).clamp(min, max);
                if !dx.is_finite() || new == *width {
                    return false;
                }
                *width = new;
                None
            }
            Edit { id, value } => {
                let Some(w) = self.widgets.iter().find(|w| w.id == id) else {
                    return false;
                };
                let Kind::Field {
                    change,
                    value: ref current,
                    ..
                } = w.kind
                else {
                    return false;
                };
                if current == &value {
                    return false;
                }
                Some(change(value))
            }
            Activate { id } => {
                let Some(w) = self.widgets.iter().find(|w| w.id == base(&id)) else {
                    return false;
                };
                match &w.kind {
                    Kind::Button { action, .. } | Kind::Switch(_, _, action) if id == w.id => {
                        Some(action.clone())
                    }
                    Kind::List { rows, activate, .. } => {
                        let Some(key) = id
                            .split_once('#')
                            .and_then(|(_, k)| k.parse().ok())
                            .filter(|k| rows.position(*k).is_some())
                        else {
                            return false;
                        };
                        self.scroll.get_mut(&w.id).unwrap().cursor = Some(key);
                        Some(activate(key))
                    }
                    _ => return false,
                }
            }
            Key { key, shift } => {
                if key == "tab" {
                    let items: Vec<_> = self.widgets.iter().filter(|w| w.interactive()).collect();
                    let n = items.len();
                    if n == 0 {
                        return false;
                    }
                    let idx = items.iter().position(|w| w.id == self.focus);
                    let next = if shift {
                        (idx.unwrap_or(0) + n - 1) % n
                    } else {
                        idx.map_or(0, |i| (i + 1) % n)
                    };
                    self.focus = items[next].id.clone();
                    self.keyboard = true;
                    return true;
                }
                if key == "escape" {
                    return self.handle(Focus {
                        id: String::new(),
                        keyboard: true,
                    });
                }
                let Some(w) = self.widgets.iter().find(|w| w.id == self.focus) else {
                    return false;
                };
                self.keyboard = true;
                match &w.kind {
                    Kind::Divider { .. } if key == "left" || key == "right" => {
                        return self.handle(Drag {
                            id: w.id.clone(),
                            dx: if key == "left" { -8. } else { 8. },
                        });
                    }
                    Kind::List { activate, .. } => {
                        let s = self.scroll.get_mut(&w.id).unwrap();
                        let before = (s.offset, s.cursor);
                        let Some(id) = s.navigate(&key) else {
                            return before != (s.offset, s.cursor);
                        };
                        Some(activate(id))
                    }
                    Kind::Button { action, .. } | Kind::Switch(_, _, action)
                        if key == "enter" || key == "space" =>
                    {
                        Some(action.clone())
                    }
                    _ => return false,
                }
            }
        };
        if let Some(message) = msg {
            self.app.update(message);
        }
        self.rebuild();
        true
    }
}
pub(super) fn base(id: &str) -> &str {
    id.split_once('#').map_or(id, |p| p.0)
}
