//! GPUI owns the window, text input context and GPU submission. Components
//! only see stable IDs and logical coordinates in the shared runtime.
use super::{Application, Draw, Event, Frame, Rect, Runtime, edit::Editor};
use gpui::{App, Context, prelude::*, *};
use std::{ops::Range, rc::Rc, time::Instant};

struct Host<A: Application> {
    runtime: Runtime<A>,
    focus: FocusHandle,
    last: Option<Instant>,
    editor: Editor,
    line: Option<(Pixels, ShapedLine)>,
    drag: Option<(String, Pixels)>,
    pressed: Option<String>,
}
fn bounds([x, y, w, h]: Rect) -> Bounds<Pixels> {
    Bounds::new(point(px(x), px(y)), size(px(w), px(h)))
}
fn shape(text: &str, color: u32, n: f32, bold: bool, win: &Window) -> ShapedLine {
    let mut font = win.text_style().font();
    if bold {
        font.weight = FontWeight::SEMIBOLD;
    }
    let run = TextRun {
        len: text.len(),
        font,
        color: rgba(color).into(),
        background_color: None,
        underline: None,
        strikethrough: None,
    };
    win.text_system()
        .shape_line(text.to_owned().into(), px(n), &[run], None)
}
fn paint_line(line: &ShapedLine, r: Bounds<Pixels>, win: &mut Window, cx: &mut App) {
    let _ = line.paint(r.origin, r.size.height, TextAlign::Left, None, win, cx);
}
impl<A: Application> Host<A> {
    fn sync(&mut self) {
        let id = &self.runtime.focus;
        if let Some(value) =
            self.runtime
                .widgets
                .iter()
                .find(|w| &w.id == id)
                .and_then(|w| match &w.kind {
                    super::view::Kind::Field { value, .. } => Some(value),
                    _ => None,
                })
        {
            if &self.editor.id != id
                || (self.editor.marked.is_none() && self.editor.value() != value)
            {
                self.editor = Editor::new(id, value);
                self.line = None;
            }
        } else if !self.editor.id.is_empty() {
            self.editor = Editor::default();
            self.line = None;
        }
    }
    fn send(&mut self, e: Event, cx: &mut Context<Self>) {
        if self.runtime.dispatch(e) {
            self.sync();
            cx.notify();
        }
    }
    fn changed(&mut self, w: &mut Window, cx: &mut Context<Self>) {
        if self.editor.marked.is_none() {
            self.send(
                Event::Edit {
                    id: self.editor.id.clone(),
                    value: self.editor.value().into(),
                },
                cx,
            );
        }
        w.notify_text_input_changed(&self.focus);
        cx.notify();
    }
    fn key(&mut self, e: &KeyDownEvent, w: &mut Window, cx: &mut Context<Self>) {
        let k = &e.keystroke;
        let key = k.key.as_str();
        let shift = k.modifiers.shift;
        let shortcut = if cfg!(target_os = "macos") {
            k.modifiers.platform
        } else {
            k.modifiers.control
        };
        if !self.editor.id.is_empty() {
            if self.editor.marked.is_some() {
                return;
            }
            if shortcut && matches!(key, "c" | "x" | "v") {
                if key == "v" {
                    if let Some(text) = cx.read_from_clipboard().and_then(|i| i.text()) {
                        self.editor.replace(None, &text, false, None);
                    }
                } else if !self.editor.selection().is_empty() {
                    cx.write_to_clipboard(ClipboardItem::new_string(
                        self.editor.value()[self.editor.selection()].to_string(),
                    ));
                    if key == "x" {
                        self.editor.replace(None, "", false, None);
                    }
                }
            } else if !self.editor.command(key, shortcut, shift) {
                if !matches!(key, "tab" | "escape") {
                    return;
                }
            } else {
                self.changed(w, cx);
                cx.stop_propagation();
                return;
            }
            if shortcut {
                self.changed(w, cx);
                cx.stop_propagation();
                return;
            }
        }
        if !shortcut
            && !k.modifiers.alt
            && self.runtime.dispatch(Event::Key {
                key: key.into(),
                shift,
            })
        {
            self.sync();
            cx.stop_propagation();
            cx.notify();
        }
    }
    fn field(&mut self, d: &Draw, win: &mut Window, cx: &mut Context<Self>) {
        let Draw::Field {
            id,
            rect,
            color,
            muted,
            label,
            value,
        } = d
        else {
            return;
        };
        let r = bounds(*rect);
        let editing = *id == self.editor.id;
        if editing {
            win.handle_input(&self.focus, ElementInputHandler::new(r, cx.entity()), cx);
        }
        let value = if editing { self.editor.value() } else { value };
        let line = shape(value, *color, 14., false, win);
        let head = if editing {
            line.x_for_index(self.editor.head())
        } else {
            px(0.)
        };
        let mut area = r;
        area.origin.x -= (head + px(2.) - r.size.width).max(px(0.));
        win.with_content_mask(Some(ContentMask { bounds: r }), |win| {
            if editing && self.focus.is_focused(win) {
                let sel = self.editor.selection();
                let x = |i| area.left() + line.x_for_index(i);
                let highlight = Bounds::new(
                    point(x(sel.start), r.top() + px(9.)),
                    size((x(sel.end) - x(sel.start)).max(px(1.)), px(20.)),
                );
                win.paint_quad(fill(
                    highlight,
                    rgba(if sel.is_empty() { *color } else { 0x509bb866 }),
                ));
                if let Some(mark) = &self.editor.marked {
                    win.paint_quad(fill(
                        Bounds::new(
                            point(x(mark.start), r.bottom() - px(9.)),
                            size(x(mark.end) - x(mark.start), px(1.)),
                        ),
                        rgba(*color),
                    ));
                }
            }
            if value.is_empty() {
                paint_line(&shape(label, *muted, 14., false, win), r, win, cx);
            } else {
                paint_line(&line, area, win, cx);
            }
        });
        if editing {
            self.line = Some((area.left(), line));
        }
    }
    fn draw(&mut self, ops: &mut std::slice::Iter<Draw>, win: &mut Window, cx: &mut Context<Self>) {
        while let Some(d) = ops.next() {
            match d {
                Draw::End => break,
                Draw::Clip { rect } => win.with_content_mask(
                    Some(ContentMask {
                        bounds: bounds(*rect),
                    }),
                    |win| self.draw(ops, win, cx),
                ),
                Draw::Box {
                    rect,
                    color,
                    radius,
                } => win.paint_quad(fill(bounds(*rect), rgba(*color)).corner_radii(px(*radius))),
                Draw::Label {
                    rect,
                    text,
                    color,
                    size,
                    bold,
                } => {
                    let b = bounds(*rect);
                    win.with_content_mask(Some(ContentMask { bounds: b }), |win| {
                        paint_line(&shape(text, *color, *size, *bold, win), b, win, cx)
                    });
                }
                Draw::Field { .. } => self.field(d, win, cx),
            }
        }
    }
}
fn hit(frame: &Frame, pos: Point<Pixels>) -> String {
    frame
        .hit(pos.x.into(), pos.y.into())
        .map(|n| n.id.clone())
        .unwrap_or_default()
}
impl<A: Application> Render for Host<A> {
    fn render(&mut self, w: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let sz = w.viewport_size();
        self.runtime.dispatch(Event::Resize {
            width: sz.width.into(),
            height: sz.height.into(),
            reduced: cx.reduce_motion(),
        });
        self.sync();
        let now = Instant::now();
        if let Some(t) = self.last.take() {
            self.runtime.dispatch(Event::Tick {
                ms: now.duration_since(t).as_millis().min(u32::MAX as u128) as u32,
            });
        }
        if self.runtime.active() {
            self.last = Some(now);
            w.request_animation_frame();
        }
        let frame = Rc::new(self.runtime.frame());
        let (down, up, wheel) = (frame.clone(), frame.clone(), frame.clone());
        let entity = cx.entity();
        div()
            .id("floe")
            .size_full()
            .track_focus(&self.focus)
            .on_key_down(cx.listener(Self::key))
            .on_mouse_down(
                MouseButton::Left,
                cx.listener(move |s, e: &MouseDownEvent, w, cx| {
                    w.focus(&s.focus, cx);
                    let id = hit(&down, e.position);
                    s.pressed = Some(id.clone());
                    s.send(
                        Event::Focus {
                            id: id.clone(),
                            keyboard: false,
                        },
                        cx,
                    );
                    if let Some(n) = down.nodes.iter().find(|n| n.id == id) {
                        if n.role == "separator" {
                            s.drag = Some((id, e.position.x));
                        } else if n.role == "textbox" && id == s.editor.id {
                            let line = shape(s.editor.value(), 0, 14., false, w);
                            let left = s.line.as_ref().map_or(px(n.rect[0] + 11.), |v| v.0);
                            s.editor.move_to(
                                line.closest_index_for_x(e.position.x - left),
                                e.modifiers.shift,
                            );
                            if e.click_count > 1 {
                                s.editor.select(0..s.editor.value().len());
                            }
                            cx.notify();
                        }
                    }
                }),
            )
            .on_mouse_up(
                MouseButton::Left,
                cx.listener(move |s, e: &MouseUpEvent, _, cx| {
                    let id = hit(&up, e.position);
                    s.drag = None;
                    s.send(
                        Event::Hover {
                            point: Some([e.position.x.into(), e.position.y.into()]),
                        },
                        cx,
                    );
                    if s.pressed.take().as_ref() == Some(&id) {
                        s.send(Event::Activate { id }, cx);
                    }
                }),
            )
            .on_mouse_up_out(
                MouseButton::Left,
                cx.listener(|s, _, _, _| {
                    s.drag = None;
                    s.pressed = None;
                }),
            )
            .on_mouse_move(cx.listener(move |s, e: &MouseMoveEvent, _, cx| {
                if e.pressed_button == Some(MouseButton::Left) {
                    if let Some((id, x)) = s.drag.take() {
                        let dx = (e.position.x - x).into();
                        s.drag = Some((id.clone(), e.position.x));
                        s.send(Event::Drag { id, dx }, cx);
                        return;
                    }
                    if s.pressed.as_ref() == Some(&s.editor.id)
                        && let Some((x, line)) = &s.line
                        && line.text.as_ref() == s.editor.value()
                    {
                        s.editor
                            .move_to(line.closest_index_for_x(e.position.x - *x), true);
                        cx.notify();
                        return;
                    }
                }
                s.send(
                    Event::Hover {
                        point: Some([e.position.x.into(), e.position.y.into()]),
                    },
                    cx,
                );
            }))
            // The host covers the entire viewport. Keyboard navigation changes
            // focus, but only a real pointer exit should clear its coordinates.
            .hover_listener_mode(HoverListenerMode::InputModalityIndependent)
            .on_hover(cx.listener(|s, over: &bool, _, cx| {
                if !over {
                    s.send(Event::Hover { point: None }, cx);
                }
            }))
            .on_scroll(cx.listener(move |s, e: &ScrollEvent, _, cx| {
                s.send(
                    Event::Scroll {
                        id: hit(&wheel, e.position),
                        dy: -e.delta.pixel_delta(px(24.)).y.to_f64(),
                    },
                    cx,
                )
            }))
            .child(
                canvas(
                    |_, _, _| (),
                    move |_, _, win, cx| {
                        entity.update(cx, |s, cx| s.draw(&mut frame.draw.iter(), win, cx))
                    },
                )
                .size_full(),
            )
    }
}

impl<A: Application> EntityInputHandler for Host<A> {
    fn text_for_range(
        &mut self,
        r: Range<usize>,
        actual: &mut Option<Range<usize>>,
        _: &mut Window,
        _: &mut Context<Self>,
    ) -> Option<String> {
        let r = self.editor.range(r);
        *actual = Some(self.editor.units(r.clone()));
        Some(self.editor.value()[r].into())
    }
    fn selected_text_range(
        &mut self,
        _: bool,
        _: &mut Window,
        _: &mut Context<Self>,
    ) -> Option<UTF16Selection> {
        let r = self.editor.selection();
        Some(UTF16Selection {
            reversed: self.editor.head() < r.end,
            range: self.editor.units(r),
        })
    }
    fn set_selected_text_range(
        &mut self,
        r: Range<usize>,
        win: &mut Window,
        cx: &mut Context<Self>,
    ) {
        self.editor.select(self.editor.range(r));
        win.notify_text_selection_changed(&self.focus);
        cx.notify();
    }
    fn text_length_utf16(&mut self, _: &mut Window, _: &mut Context<Self>) -> Option<usize> {
        Some(self.editor.value().encode_utf16().count())
    }
    fn marked_text_range(&self, _: &mut Window, _: &mut Context<Self>) -> Option<Range<usize>> {
        self.editor.marked.clone().map(|r| self.editor.units(r))
    }
    fn unmark_text(&mut self, w: &mut Window, cx: &mut Context<Self>) {
        self.editor.marked = None;
        self.changed(w, cx);
    }
    fn replace_text_in_range(
        &mut self,
        r: Option<Range<usize>>,
        text: &str,
        w: &mut Window,
        cx: &mut Context<Self>,
    ) {
        self.editor.replace(r, text, false, None);
        self.changed(w, cx);
    }
    fn replace_and_mark_text_in_range(
        &mut self,
        r: Option<Range<usize>>,
        text: &str,
        sel: Option<Range<usize>>,
        w: &mut Window,
        cx: &mut Context<Self>,
    ) {
        self.editor.replace(r, text, true, sel);
        self.changed(w, cx);
    }
    fn bounds_for_range(
        &mut self,
        r: Range<usize>,
        b: Bounds<Pixels>,
        _: &mut Window,
        _: &mut Context<Self>,
    ) -> Option<Bounds<Pixels>> {
        let (left, line) = self.line.as_ref()?;
        let r = self.editor.range(r);
        if line.text != self.editor.value() {
            return None;
        }
        let x = |i| *left + line.x_for_index(i);
        Some(Bounds::from_corners(
            point(x(r.start), b.top()),
            point(x(r.end), b.bottom()),
        ))
    }
    fn selection_bounds_for_range(
        &mut self,
        r: Range<usize>,
        b: Bounds<Pixels>,
        w: &mut Window,
        cx: &mut Context<Self>,
    ) -> Vec<Bounds<Pixels>> {
        self.bounds_for_range(r, b, w, cx).into_iter().collect()
    }
    fn character_index_for_point(
        &mut self,
        p: Point<Pixels>,
        _: &mut Window,
        _: &mut Context<Self>,
    ) -> Option<usize> {
        let (left, line) = self.line.as_ref()?;
        if line.text != self.editor.value() {
            return None;
        }
        Some(
            self.editor
                .units(0..line.closest_index_for_x(p.x - *left))
                .end,
        )
    }
}
impl<A: Application> Host<A> {
    fn new(w: &mut Window, cx: &mut Context<Self>) -> Self {
        #[cfg(feature = "qualification")]
        if let Ok(lifetime) = std::env::var("FLOE_LIFETIME_MS") {
            let wait = std::time::Duration::from_millis(lifetime.parse().unwrap());
            cx.spawn_in(w, async move |host, cx| {
                cx.background_executor().timer(wait).await;
                let _ = host.update_in(cx, |s, w, _| {
                    println!(
                        "closing active={} scale={} size={:?} revision={}",
                        w.is_window_active(),
                        w.scale_factor(),
                        w.viewport_size(),
                        s.runtime.frame().revision
                    );
                    w.remove_window();
                });
            })
            .detach();
        }
        let focus = cx.focus_handle();
        w.focus(&focus, cx);
        w.set_window_title(A::TITLE);
        cx.observe_window_bounds(w, |_, _, cx| cx.notify()).detach();
        let sz = w.viewport_size();
        Self {
            runtime: Runtime::new(
                A::default(),
                sz.width.into(),
                sz.height.into(),
                cx.reduce_motion(),
            ),
            focus,
            last: None,
            editor: Editor::default(),
            line: None,
            drag: None,
            pressed: None,
        }
    }
}
#[cfg(feature = "qualification")]
mod qualification;
pub fn run<A: Application>() {
    #[cfg(feature = "qualification")]
    if let Some(script) = std::env::var_os("FLOE_SCENARIO") {
        qualification::replay::<A>(script.into());
        return;
    }
    gpui_platform::application().run(|cx| {
        cx.on_window_closed(|cx, _| cx.quit()).detach();
        let rect = Bounds::centered(None, size(px(960.), px(640.)), cx);
        cx.open_window(
            WindowOptions {
                window_bounds: Some(WindowBounds::Windowed(rect)),
                window_min_size: Some(size(px(360.), px(414.))),
                ..Default::default()
            },
            |w, cx| cx.new(|cx| Host::<A>::new(w, cx)),
        )
        .detach_and_log_err(cx);
        cx.activate(false);
    });
}
