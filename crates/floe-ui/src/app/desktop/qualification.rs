//! Test-only driver. Keystrokes and pointer events are scoped to this GPUI window.
use super::*;
use std::{fs, path::PathBuf};
#[derive(serde::Deserialize)]
#[serde(rename_all = "snake_case")]
enum Step {
    Click(String),
    Input(String),
    Key(String),
    Has(String),
    Focus(String),
    Text(String),
    Drag(String, f32, f32),
    Wheel(String),
    CheckPointer,
    Leave,
    Shot(String),
}
pub(super) fn replay<A: Application>(script: PathBuf) {
    let steps: Vec<Step> = serde_json::from_slice(&fs::read(script).unwrap()).unwrap();
    let out = PathBuf::from(std::env::var_os("FLOE_CAPTURES").expect("set FLOE_CAPTURES"));
    fs::create_dir_all(&out).unwrap();
    let mut app = VisualTestAppContext::new(gpui_platform::current_platform(false));
    let [w, h]: [f32; 2] =
        serde_json::from_str(&std::env::var("FLOE_SIZE").unwrap_or_else(|_| "[960,640]".into()))
            .unwrap();
    let window = app
        .open_offscreen_window(size(px(w), px(h)), |w, cx| {
            cx.new(|cx| Host::<A>::new(w, cx))
        })
        .unwrap();
    let entity = app.read(|cx| window.entity(cx).unwrap());
    let win = window.into();
    let mods = Modifiers::default();
    let mut pointer = None;
    for step in steps {
        app.run_until_parked();
        app.update_window(win, |_, w, cx| {
            entity.update(cx, |s, _| {
                s.runtime.dispatch(Event::Tick { ms: 1000 });
            });
            w.refresh();
            w.draw(cx).clear(cx);
        })
        .unwrap();
        let f = app.read(|cx| entity.read(cx).runtime.frame());
        let center = |id: &str| {
            let node = f
                .nodes
                .iter()
                .find(|n| n.id == id)
                .unwrap_or_else(|| panic!("missing {id} in {:?}", f.nodes));
            bounds(node.rect).center()
        };
        match step {
            Step::Click(id) => {
                let p = center(&id);
                pointer = Some(p);
                app.simulate_mouse_move(win, p, None, mods);
                app.simulate_click(win, p, mods);
            }
            Step::Input(text) => app.simulate_input(win, &text),
            Step::Key(k) => app.simulate_keystrokes(win, &k),
            Step::Has(id) => {
                center(&id);
            }
            Step::Focus(id) => assert_eq!(f.focus, id),
            Step::Text(label) => assert!(
                f.nodes.iter().any(|n| n.label.contains(&label)
                    || n.value.as_ref().is_some_and(|v| v.contains(&label))),
                "{label} not in {:?}",
                f.nodes
            ),
            Step::Drag(id, dx, min_width) => {
                if w < min_width {
                    assert!(!f.nodes.iter().any(|n| n.id == id));
                    continue;
                }
                let p = center(&id);
                let end = p + point(px(dx), px(0.));
                app.simulate_mouse_move(win, p, None, mods);
                app.simulate_mouse_down(win, p, MouseButton::Left, mods);
                app.simulate_mouse_move(win, end, MouseButton::Left, mods);
                app.simulate_mouse_up(win, end, MouseButton::Left, mods);
                pointer = Some(end);
                let next = app.read(|cx| entity.read(cx).runtime.frame());
                assert_eq!(
                    bounds(next.nodes.iter().find(|n| n.id == id).unwrap().rect)
                        .center()
                        .x,
                    end.x
                );
            }
            Step::Wheel(id) => {
                let p = center(&id);
                pointer = Some(p);
                app.simulate_mouse_move(win, p, None, mods);
                app.simulate_event(
                    win,
                    ScrollEvent {
                        position: p,
                        delta: ScrollDelta::Lines(point(0., -3.)),
                        ..Default::default()
                    },
                );
                let next = app.read(|cx| entity.read(cx).runtime.frame());
                let under_pointer = hit(&next, p);
                assert_ne!(under_pointer, id);
                assert_eq!(next.hovered.as_deref(), Some(under_pointer.as_str()));
            }
            Step::CheckPointer => {
                let under = pointer.map(|p| {
                    f.hit(p.x.into(), p.y.into())
                        .expect("pointer must remain above a visible control")
                });
                assert_eq!(f.hovered.as_deref(), under.map(|n| n.id.as_str()));
            }
            Step::Leave => {
                pointer = None;
                app.simulate_event(
                    win,
                    MouseExitEvent {
                        position: point(px(-1.), px(-1.)),
                        pressed_button: None,
                        modifiers: mods,
                    },
                );
            }
            Step::Shot(name) => {
                assert!(name.chars().all(|c| c.is_ascii_alphanumeric() || c == '-'));
                println!("{name} {:?} {} {}", f.size, f.focus, f.revision);
                app.capture_screenshot(win)
                    .unwrap()
                    .save(out.join(format!("{name}.png")))
                    .unwrap();
                fs::write(
                    out.join(format!("{name}.json")),
                    serde_json::to_vec(&f).unwrap(),
                )
                .unwrap();
            }
        }
    }
    app.update_window(win, |_, w, _| w.remove_window()).unwrap();
}
