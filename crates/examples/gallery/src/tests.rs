use super::*;
use floe_ui::app::{Event::*, Runtime};
fn app() -> Runtime<Gallery> {
    Runtime::new(Gallery::default(), 960., 640., false)
}
fn activate(id: &str) -> floe_ui::app::Event {
    Activate { id: id.into() }
}
fn key(key: &str) -> floe_ui::app::Event {
    Key {
        key: key.into(),
        shift: false,
    }
}
fn x(rt: &Runtime<Gallery>, id: &str) -> f32 {
    rt.frame().nodes.iter().find(|n| n.id == id).unwrap().rect[0]
}
#[test]
fn stale_row_events_cannot_select_replacement_items() {
    let mut r = app();
    r.dispatch(activate("collections#1"));
    assert_eq!(r.app().selection, Some(1));
    r.dispatch(Edit {
        id: "query".into(),
        value: "research".into(),
    });
    assert_eq!(r.app().library.len(), 4);
    assert!(!r.dispatch(activate("collections#1")));
    assert_eq!(r.app().selection, None);
    r.dispatch(activate("collections#4"));
    assert_eq!(r.app().selection, Some(4));
    r.dispatch(activate("nav.overview"));
    assert!(!r.dispatch(activate("collections#4")));
    assert!(!r.dispatch(Edit {
        id: "query".into(),
        value: "late".into()
    }));
}
#[test]
fn viewport_is_bounded_and_resumes_after_navigation() {
    let mut r = app();
    r.dispatch(activate("nav.activity"));
    r.dispatch(Focus {
        id: "events#1".into(),
        keyboard: false,
    });
    r.dispatch(activate("events#1"));
    assert_eq!(r.frame().focus, "events");
    for _ in 0..400 {
        r.dispatch(Scroll {
            id: "events".into(),
            dy: 0.25,
        });
    }
    assert!(!r.dispatch(key("enter")));
    assert_eq!(r.app().event, Some(1));
    r.dispatch(key("end"));
    r.dispatch(key("enter"));
    assert_eq!(r.app().event, Some(99_999));
    r.dispatch(activate("nav.library"));
    assert_eq!(r.frame().focus, "");
    r.dispatch(activate("nav.activity"));
    let frame = r.frame();
    assert!(frame.nodes.len() < 40);
    let node = frame.nodes.iter().find(|n| n.id == "events#99999").unwrap();
    assert!(node.selected);
    assert_eq!(node.position, 100_000);
    let [x, y, ..] = node.rect;
    assert_eq!(frame.hit(x + 1., y + 1.).unwrap().id, node.id);
}
#[test]
fn compact_remount_restores_split_and_focus_stays_logical() {
    let mut r = app();
    let id = "app/divider";
    let start = x(&r, id);
    r.dispatch(Drag {
        id: id.into(),
        dx: 67.,
    });
    r.dispatch(Focus {
        id: "query".into(),
        keyboard: true,
    });
    for width in [390., 960.] {
        r.dispatch(Resize {
            width,
            height: 640.,
            reduced: false,
        });
        assert_eq!(r.frame().focus, "query");
    }
    assert_eq!(x(&r, id), start + 67.);
    r.dispatch(Drag {
        id: id.into(),
        dx: f32::NAN,
    });
    assert_eq!(x(&r, id), start + 67.);
}
#[test]
fn motion_stops_after_reversal_and_respects_reduced_motion() {
    let mut r = app();
    assert!(!r.active());
    r.dispatch(activate("mode"));
    assert!(r.active());
    r.dispatch(Tick { ms: 45 });
    r.dispatch(activate("mode"));
    assert!(r.active());
    r.dispatch(Tick { ms: 150 });
    assert!(!r.active());
    assert!(!r.dispatch(Tick { ms: 20 }));
    r.dispatch(Resize {
        width: 960.,
        height: 640.,
        reduced: true,
    });
    r.dispatch(activate("mode"));
    r.dispatch(Hover {
        point: Some([245., 86.]),
    });
    assert!(!r.active());
    assert!(r.frame().dark);
}

#[test]
fn stationary_pointer_tracks_new_row_and_clicks_its_identity() {
    let mut r = app();
    r.dispatch(activate("nav.activity"));
    let frame = r.frame();
    let [x, y, w, h] = frame
        .nodes
        .iter()
        .find(|n| n.id == "events#1")
        .unwrap()
        .rect;
    let point = [x + w / 2., y + h / 2.];
    r.dispatch(Hover { point: Some(point) });
    assert_eq!(r.frame().hovered.as_deref(), Some("events#1"));
    r.dispatch(Scroll {
        id: "events".into(),
        dy: 72.,
    });
    r.dispatch(Tick { ms: 150 });
    let after = r.frame();
    let under = &after.hit(point[0], point[1]).unwrap().id;
    assert_ne!(under, "events#1");
    assert_eq!(after.hovered.as_ref(), Some(under));
    r.dispatch(activate(under));
    assert!(r.frame().nodes.iter().any(|n| &n.id == under && n.selected));
    r.dispatch(Hover { point: None });
    assert!(r.frame().hovered.is_none());
}
