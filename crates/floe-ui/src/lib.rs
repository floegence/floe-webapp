//! Platform-independent, logical-pixel primitives for virtualized reading surfaces.
#![forbid(unsafe_code)]
mod artwork;
mod controls;
mod grid;
mod interaction;
pub use controls::{Control, Grid, Interaction, Palette, mix};
pub use interaction::{BASE_MS, FAST_MS, HitMap, Hover, Motion, ease_out};
mod paint;
pub use grid::{FileGrid, FileIcon};
pub use paint::{Canvas, Font, Icon, Label};

/// A fixed-line viewport. Preserve subpixel input until placement, including at 2x.
#[derive(Clone, Debug)]
pub struct Viewport {
    step: u32,
    height: u32,
    count: usize,
    offset: f64,
}
impl Viewport {
    pub fn new(line_height: u32) -> Self {
        Self {
            step: line_height.max(1),
            height: 0,
            count: 0,
            offset: 0.0,
        }
    }
    pub fn layout(&mut self, height: u32, count: usize) {
        self.height = height;
        self.count = count;
        self.offset = self.offset.min(self.limit());
    }
    fn limit(&self) -> f64 {
        (self.count as f64 * self.step as f64 - self.height as f64).max(0.0)
    }
    pub fn at_end(&self) -> bool {
        self.offset >= self.limit()
    }
    pub fn end(&mut self) {
        self.offset = self.limit();
    }
    pub fn start(&mut self) {
        self.offset = 0.0;
    }
    pub fn scroll(&mut self, pixels: f64) {
        if pixels.is_finite() {
            self.offset = (self.offset + pixels).clamp(0.0, self.limit());
        }
    }
    pub fn reveal(&mut self, index: usize) {
        if index >= self.count {
            return;
        }
        let y = index as f64 * self.step as f64;
        self.offset = self
            .offset
            .clamp((y + self.step as f64 - self.height as f64).clamp(0.0, y), y)
            .min(self.limit());
    }
    pub fn visible(&self) -> std::ops::Range<usize> {
        let first = (self.offset.round() / self.step as f64) as usize;
        let end = ((self.offset.round() + self.height as f64) / self.step as f64).ceil() as usize;
        first..if self.height == 0 {
            first
        } else {
            end.min(self.count)
        }
    }
    pub fn top(&self, index: usize) -> i32 {
        (index as f64 * self.step as f64 - self.offset.round()) as i32
    }
    pub fn hit(&self, y: i32) -> Option<usize> {
        if y < 0 || y as u32 >= self.height {
            return None;
        }
        let i = ((self.offset.round() + y as f64) / self.step as f64) as usize;
        (i < self.count).then_some(i)
    }
    /// (top, height) of a non-interactive position indicator in logical pixels.
    pub fn thumb(&self) -> Option<(i32, i32)> {
        let limit = self.limit();
        let h = self.height as f64;
        if limit == 0.0 || h == 0.0 {
            return None;
        }
        let size = (h * h / (h + limit)).round().max(16.0).min(h);
        Some((
            ((h - size) * self.offset / limit).round() as i32,
            size as i32,
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn hit_matches_paint_and_does_not_discard_fine_motion() {
        let mut v = Viewport::new(30);
        v.layout(100, 100_000);
        for _ in 0..160 {
            v.scroll(0.25);
        }
        assert_eq!(v.visible(), 1..5);
        assert_eq!(v.top(1), -10);
        for y in -1..=100 {
            let expected = v
                .visible()
                .find(|i| (0..100).contains(&y) && (v.top(*i)..v.top(*i) + 30).contains(&y));
            assert_eq!(v.hit(y), expected);
        }
        v.scroll(f64::NAN);
        v.scroll(-100.0);
        v.scroll(2.0);
        assert_eq!(v.top(0), -2);
        v.reveal(99_999);
        assert_eq!(v.hit(99), Some(99_999));
        assert!(v.at_end());
        v.scroll(10.0);
        v.scroll(-1.0);
        assert!(!v.at_end());
        v.layout(50, 0);
        assert_eq!(v.visible().len(), 0);
        assert_eq!(v.hit(0), None);
        assert_eq!(v.thumb(), None);
    }
    #[test]
    fn allocation_and_font_guards() {
        assert!(Canvas::new(0, 1, 1).is_none());
        assert!(Canvas::new(u32::MAX, 200, 2).is_none());
        assert!(Font::new(&[]).is_none());
        let mut canvas = Canvas::new(20, 12, 2).unwrap();
        canvas.fill([-2, -1, 3, 2], 0, 0x112233ff);
        assert_eq!(&canvas.rgba()[..4], &[17, 34, 51, 255]);
        assert_eq!(&canvas.rgba()[8..12], &[0; 4]);
    }
}

/// Applications opt into a runtime and platform adapters.
#[cfg(feature = "app")]
pub mod app;
#[cfg(feature = "app")]
pub mod prelude {
    pub use super::app::{Application, Element, Row, Rows, Tone, ViewContext};
}
