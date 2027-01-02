//! A declarative application, retained layout and shared interaction state.
#[cfg(not(target_arch = "wasm32"))]
mod desktop;
#[cfg(not(target_arch = "wasm32"))]
mod edit;
mod runtime;
mod scene;
mod view;
#[cfg(not(target_arch = "wasm32"))]
#[doc(hidden)]
pub use desktop::run;
#[cfg(target_arch = "wasm32")]
#[doc(hidden)]
pub mod web;
pub use runtime::{Event, Runtime};
pub use scene::{Draw, Frame, Node, Rect};
pub use view::{Element, Row, Rows, Tone};
pub struct ViewContext {
    pub width: f32,
    pub height: f32,
    pub reduced_motion: bool,
}
impl ViewContext {
    pub fn compact(&self) -> bool {
        self.width < 680.
    }
}
pub trait Application: Default + 'static {
    type Message: Clone + 'static;
    const TITLE: &'static str;
    fn view(&self, context: &ViewContext) -> Element<Self::Message>;
    fn update(&mut self, message: Self::Message);
    fn dark(&self) -> bool {
        false
    }
}

/// Both targets use the exact same user entry point. A browser instance owns
/// one app and one exchange buffer. The host never supplies arbitrary pointers.
#[macro_export]
macro_rules! launch {
 ($app:ty) => {
 #[cfg(not(target_arch="wasm32"))]
 fn main(){ $crate::app::run::<$app>(); }
 #[cfg(target_arch="wasm32")] fn main(){}
 #[cfg(target_arch="wasm32")]
 std::thread_local! { static FLOE_APP: std::cell::RefCell<$crate::app::web::Bridge<$app>>=std::cell::RefCell::default(); }
 #[cfg(target_arch="wasm32")] #[unsafe(no_mangle)]
 pub extern "C" fn floe_buffer(len:usize)->*const u8 {FLOE_APP.with_borrow_mut(|b|b.buffer(len))}
 #[cfg(target_arch="wasm32")] #[unsafe(no_mangle)]
 pub extern "C" fn floe_dispatch()->usize{FLOE_APP.with_borrow_mut(|b|b.dispatch())}
 };
}
