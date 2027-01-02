//! Shared visual tokens and composable control surfaces. Coordinates are logical pixels.
use crate::Canvas;
#[derive(Clone, Copy, Debug)]
pub struct Palette {
    pub bg: u32,
    pub ink: u32,
    pub muted: u32,
    pub rule: u32,
    pub chip: u32,
    pub pressed: u32,
    pub on_pressed: u32,
    pub selected: u32,
    pub active: u32,
    pub card: u32,
    pub status: u32,
    pub thumb: u32,
}
impl Palette {
    pub fn new(dark: bool) -> Self {
        if dark {
            Self {
                bg: 0x11131dff,
                ink: 0xeff1faff,
                muted: 0xa5b0c8ff,
                rule: 0x1d1e29ff,
                chip: 0x24272cff,
                pressed: 0x8bc5c7ff,
                on_pressed: 0x10232cff,
                selected: 0xe9ecf2ff,
                active: 0x161823ff,
                card: 0x1c1e28ff,
                status: 0x1a1e2aff,
                thumb: 0x474953ff,
            }
        } else {
            Self {
                bg: 0xf6f7fbff,
                ink: 0x1e2538ff,
                muted: 0x596785ff,
                rule: 0xeaebf0ff,
                chip: 0xe4e4e8ff,
                pressed: 0x30656fff,
                on_pressed: 0xffffffff,
                selected: 0xffffffff,
                active: 0x005459ff,
                card: 0xffffffff,
                status: 0xf2f4f9ff,
                thumb: 0xc3c7d1ff,
            }
        }
    }
}

pub fn mix(a: u32, b: u32, t: f32) -> u32 {
    let mut bytes = a.to_be_bytes();
    for (v, w) in bytes.iter_mut().zip(b.to_be_bytes()) {
        *v = (f32::from(*v) + (f32::from(w) - f32::from(*v)) * t.clamp(0., 1.)).round() as u8;
    }
    u32::from_be_bytes(bytes)
}

#[derive(Clone, Copy, Debug, Default)]
pub struct Interaction {
    pub selected: bool,
    pub focused: bool,
    pub hover: f32,
}
#[derive(Clone, Copy, Debug)]
pub enum Control {
    Navigation,
    Card,
    Row,
    Button,
    Primary,
    Input,
    Badge,
}

impl Palette {
    /// Paint the background and fixed boundary. Return the foreground for icons and labels.
    pub fn control(
        self,
        canvas: &mut Canvas,
        kind: Control,
        rect: [i32; 4],
        state: Interaction,
    ) -> u32 {
        use Control::*;
        let [x, y, w, h] = rect;
        let radius = match kind {
            Card => 12,
            Row | Navigation => 7,
            Badge => 10,
            _ => 8,
        };
        let primary = matches!(kind, Primary);
        let base = match kind {
            Primary => self.pressed,
            Input => self.status,
            Button => self.chip,
            Badge => mix(self.bg, self.pressed, 0.1),
            Card => self.card,
            _ if state.selected => self.selected,
            _ => 0,
        };
        let mut fill = if state.selected && matches!(kind, Card | Button) {
            mix(base, self.pressed, 0.09)
        } else {
            base
        };
        let fg = if primary {
            self.on_pressed
        } else if matches!(kind, Badge) || (state.selected && matches!(kind, Navigation | Row)) {
            self.active
        } else {
            self.ink
        };
        if state.hover > 0. && !matches!(kind, Input | Badge) {
            if fill == 0 {
                fill = (self.ink & !255) | ((state.hover.min(1.) * 18.).round() as u32)
            } else {
                fill = mix(fill, fg, 0.06 * state.hover)
            }
        }
        let edge = if state.focused {
            Some(self.pressed)
        } else if matches!(kind, Card | Input) {
            Some(mix(self.bg, self.ink, 0.14))
        } else {
            None
        };
        if w > 0 && h > 0 {
            if let Some(color) = edge {
                canvas.fill(rect, radius, color);
                if fill == 0 {
                    fill = self.bg;
                }
                canvas.fill(
                    [x.saturating_add(1), y.saturating_add(1), w - 2, h - 2],
                    radius - 1,
                    fill,
                );
            } else {
                canvas.fill(rect, radius, fill);
            }
        }
        fg
    }
}

/// A CSS grid with equal tracks, explicit gaps and no lost remainder at fractional track widths.
#[derive(Clone, Copy, Debug)]
pub struct Grid {
    bounds: [i32; 4],
    columns: usize,
    gap: i32,
}
impl Grid {
    pub fn new(bounds: [i32; 4], columns: usize, gap: i32) -> Self {
        let width = bounds[2].max(1);
        let gap = gap.clamp(0, 65536);
        let cap = (i64::from(width) + i64::from(gap)) / (1 + i64::from(gap));
        Self {
            bounds,
            columns: columns.clamp(1, cap as usize),
            gap,
        }
    }
    pub fn columns(self) -> usize {
        self.columns
    }
    pub fn rows(self, count: usize) -> usize {
        count.div_ceil(self.columns)
    }
    pub fn cell(self, column: usize, offset: i32, height: i32) -> Option<[i32; 4]> {
        if column >= self.columns || height <= 0 {
            return None;
        }
        let [x, y, w, h] = self.bounds;
        if w <= 0 || offset >= h || offset.saturating_add(height) <= 0 || h <= 0 {
            return None;
        }
        let n = self.columns as i64;
        let start = |i: usize| (i as i64 * (i64::from(w) + i64::from(self.gap)) + n / 2) / n;
        let left = start(column);
        Some([
            x.saturating_add(left as i32),
            y.saturating_add(offset),
            (start(column + 1) - left - i64::from(self.gap)) as i32,
            height,
        ])
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn tracks_cover_odd_widths_without_hitting_gaps() {
        for w in 1..1200 {
            let grid = Grid::new([5, 10, w, 80], 3, 12);
            let mut x = 5;
            for i in 0..grid.columns() {
                let [l, _, width, _] = grid.cell(i, -1, 40).unwrap();
                assert_eq!(l, x);
                assert!(width >= 1);
                x = l + width + 12;
            }
            assert_eq!(x - 12, 5 + w);
            assert!(grid.cell(0, 80, 30).is_none());
        }
    }
    #[test]
    fn focused_input_only_changes_the_border() {
        for dark in [false, true] {
            let render = |focused| {
                let mut c = Canvas::new(42, 24, 1).unwrap();
                let p = Palette::new(dark);
                c.fill([0, 0, 42, 24], 0, p.bg);
                p.control(
                    &mut c,
                    Control::Input,
                    [1, 1, 40, 22],
                    Interaction {
                        focused,
                        ..Default::default()
                    },
                );
                c.into_rgba()
            };
            let (a, b) = (render(false), render(true));
            let row = 42 * 4 * 12;
            assert_ne!(a, b);
            assert_eq!(&a[row + 8..row + 160], &b[row + 8..row + 160]);
            assert_eq!(&a[..168], &b[..168]);
        }
    }
}
