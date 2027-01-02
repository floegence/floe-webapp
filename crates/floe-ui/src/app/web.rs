use super::{Application, Event, Runtime};
#[derive(Default)]
pub struct Bridge<A: Application> {
    app: Option<Runtime<A>>,
    bytes: Vec<u8>,
}
impl<A: Application> Bridge<A> {
    pub fn buffer(&mut self, len: usize) -> *const u8 {
        if len > 1024 * 1024 {
            return std::ptr::null();
        }
        if len > 0 {
            self.bytes.resize(len, 0);
        }
        self.bytes.as_ptr()
    }
    pub fn dispatch(&mut self) -> usize {
        let Ok(events) = serde_json::from_slice::<Vec<Event>>(&self.bytes) else {
            return usize::MAX;
        };
        let mut dirty = self.app.is_none();
        let app = self
            .app
            .get_or_insert_with(|| Runtime::new(A::default(), 960., 640., false));
        for event in events {
            dirty |= app.dispatch(event);
        }
        self.bytes.clear();
        if dirty {
            serde_json::to_writer(&mut self.bytes, &app.frame()).unwrap();
        }
        self.bytes.len()
    }
}
