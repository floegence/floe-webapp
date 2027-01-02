use rustybuzz::{Face as Buzz, UnicodeBuffer};
use std::collections::HashMap;

use tiny_skia::{FillRule, Mask, PathBuilder, Transform};
use ttf_parser::{Face, OutlineBuilder};
struct Outline(PathBuilder);
impl OutlineBuilder for Outline {
    fn move_to(&mut self, x: f32, y: f32) {
        self.0.move_to(x, y)
    }
    fn line_to(&mut self, x: f32, y: f32) {
        self.0.line_to(x, y)
    }
    fn quad_to(&mut self, a: f32, b: f32, x: f32, y: f32) {
        self.0.quad_to(a, b, x, y)
    }
    fn curve_to(&mut self, a: f32, b: f32, c: f32, d: f32, x: f32, y: f32) {
        self.0.cubic_to(a, b, c, d, x, y)
    }
    fn close(&mut self) {
        self.0.close()
    }
}
#[derive(Default)]
struct Glyph {
    w: i32,
    h: i32,
    x: i32,
    y: i32,

    alpha: Vec<u8>,
}
fn glyph(face: &Face, gid: u16, sz: f32) -> Glyph {
    let id = ttf_parser::GlyphId(gid);
    let scale = sz / face.units_per_em() as f32;
    let mut path = Outline(PathBuilder::new());
    let bb = face.outline_glyph(id, &mut path);
    if let (Some(b), Some(p)) = (bb, path.0.finish()) {
        let x = (b.x_min as f32 * scale).floor() as i32 - 1;
        let y = (-f32::from(b.y_max) * scale).floor() as i32 - 1;
        let w = (b.x_max as f32 * scale).ceil() as i32 - x + 1;
        let h = (-f32::from(b.y_min) * scale).ceil() as i32 - y + 1;
        let Some(mut mask) = Mask::new(w as u32, h as u32) else {
            return Glyph::default();
        };
        mask.fill_path(
            &p,
            FillRule::Winding,
            true,
            Transform::from_row(scale, 0., 0., -scale, -x as f32, -y as f32),
        );
        Glyph {
            w,
            h,
            x,
            y,

            alpha: mask.data().to_vec(),
        }
    } else {
        Glyph {
            w: 0,
            h: 0,
            x: 0,
            y: 0,

            alpha: vec![],
        }
    }
}
#[inline]
fn over(pixel: &mut [u8], c: [u8; 4], opacity: u32) {
    let a = (u32::from(c[3]) * opacity + 127) / 255;
    if a == 0 {
        return;
    }
    if a == 255 {
        pixel.copy_from_slice(&c);
        return;
    }
    for j in 0..3 {
        pixel[j] = ((u32::from(pixel[j]) * (255 - a) + u32::from(c[j]) * a + 127) / 255) as u8;
    }
    pixel[3] = 255;
}
/// A rasterized, trusted application icon. Never pass user-provided markup.
pub struct Icon(tiny_skia::Pixmap);
impl Icon {
    pub fn from_svg(svg: &[u8], size: u32, scale: u32) -> Option<Self> {
        if !(1..=3).contains(&scale) || !(1..=256).contains(&size) {
            return None;
        }
        let tree = resvg::usvg::Tree::from_data(svg, &Default::default()).ok()?;
        let side = size * scale;
        let mut map = tiny_skia::Pixmap::new(side, side)?;
        let s = side as f32 / tree.size().width().max(tree.size().height());
        resvg::render(
            &tree,
            tiny_skia::Transform::from_scale(s, s),
            &mut map.as_mut(),
        );
        Some(Self(map))
    }
    /// Clip the icon to an independently scrolling region, in logical coordinates.
    pub fn paint(&self, c: &mut Canvas, x: i32, y: i32, clip: [i32; 4]) {
        let [l, t, r, b] = c.clip(clip.map(|v| v.clamp(-65536, 65536) as f32));
        let x = (x.clamp(-65536, 65536) as f32 * c.scale) as i32;
        let y = (y.clamp(-65536, 65536) as f32 * c.scale) as i32;
        let n = self.0.width() as i32;
        for j in t.max(y)..b.min(y + n) {
            for i in l.max(x)..r.min(x + n) {
                let p = self.0.pixels()[((j - y) * n + i - x) as usize].demultiply();
                let k = ((j * c.w + i) * 4) as usize;
                over(
                    &mut c.buf[k..k + 4],
                    [p.red(), p.green(), p.blue(), p.alpha()],
                    255,
                );
            }
        }
    }
}
/// Opaque RGBA8 surface. Rectangles are [left, top, width, height] in logical pixels.
pub struct Canvas {
    buf: Vec<u8>,
    w: i32,
    h: i32,
    scale: f32,
}
impl Canvas {
    pub fn new(width: u32, height: u32, scale: u32) -> Option<Self> {
        if !(1..=3).contains(&scale) || width == 0 || height == 0 {
            return None;
        }
        let w = width.checked_mul(scale)?;
        let h = height.checked_mul(scale)?;
        let pixels = w.checked_mul(h)?;
        if pixels > 16_777_216 || w > 16384 || h > 16384 {
            return None;
        }
        Some(Self {
            buf: vec![0; pixels as usize * 4],
            w: w as i32,
            h: h as i32,
            scale: scale as f32,
        })
    }
    pub fn rgba(&self) -> &[u8] {
        &self.buf
    }
    pub fn into_rgba(self) -> Vec<u8> {
        self.buf
    }
    pub fn fill(&mut self, rect: [i32; 4], radius: u8, color: u32) {
        let scale = self.scale;
        let xywh = rect.map(|v| v.clamp(-65536, 65536) as f32 * scale);
        self.box_fill(xywh, [0, 0, self.w, self.h], radius as f32 * scale, color);
    }
    fn box_fill(&mut self, r: [f32; 4], clip: [i32; 4], rad: f32, color: u32) {
        let c = color.to_be_bytes();
        if c[3] == 0 {
            return;
        }
        let [x, y, w, h] = r.map(|v| v.round() as i32);
        let k = (rad.round() as i32).min(w / 2).min(h / 2).max(0);
        let (l, t, right, bot) = (
            x.max(clip[0]),
            y.max(clip[1]),
            (x + w).min(clip[2]),
            (y + h).min(clip[3]),
        );
        if right <= l || bot <= t {
            return;
        }
        for j in t..bot {
            let offset = (j * self.w) as usize * 4;
            let dy = (k - 1 - (j - y).min(y + h - 1 - j)).max(-1);
            let span = &mut self.buf[offset + 4 * l as usize..offset + 4 * right as usize];
            if dy < 0 && c[3] == 255 {
                span.as_chunks_mut::<4>().0.fill(c);
                continue;
            }
            for (index, p) in span.as_chunks_mut::<4>().0.iter_mut().enumerate() {
                let i = l + index as i32;
                let dx = k - 1 - (i - x).min(x + w - 1 - i);
                let a = if dy < 0 || dx < 0 {
                    255
                } else {
                    let mut n = 0;
                    for ax in [1, 3, 5, 7] {
                        for ay in [1, 3, 5, 7] {
                            if (dx * 8 + ax).pow(2) + (dy * 8 + ay).pow(2) <= 64 * k * k {
                                n += 1
                            }
                        }
                    }
                    n * 255 / 16
                };
                over(p, c, a)
            }
        }
    }

    fn clip(&self, r: [f32; 4]) -> [i32; 4] {
        let [x, y, w, h] = r.map(|v| v * self.scale);
        [
            (x.round() as i32).max(0),
            (y.round() as i32).max(0),
            ((x + w).round() as i32).min(self.w),
            ((y + h).round() as i32).min(self.h),
        ]
    }
    fn stamp(&mut self, g: &Glyph, left: i32, baseline: i32, clip: [i32; 4], c: [u8; 4]) {
        let x = left + g.x;
        let y = baseline + g.y;
        for j in y.max(clip[1])..(y + g.h).min(clip[3]) {
            for i in x.max(clip[0])..(x + g.w).min(clip[2]) {
                let a = g.alpha[((j - y) * g.w + i - x) as usize];
                let at = ((j * self.w + i) * 4) as usize;
                over(&mut self.buf[at..at + 4], c, a as u32)
            }
        }
    }
}

/// A single line clipped to the supplied rectangle, with a baseline relative to its top.
pub struct Label<'a> {
    pub text: &'a str,
    pub rect: [i32; 4],
    pub baseline: i32,
    pub size: u8,
    pub bold: bool,
    pub color: u32,
}

/// A bounded glyph cache for one trusted, application-supplied font (optional wght axis).
pub struct Font<'a> {
    faces: [Buzz<'a>; 2],
    cache: HashMap<(bool, u16, u16), Glyph>,
    bytes: usize,
}
impl<'a> Font<'a> {
    pub fn new(data: &'a [u8]) -> Option<Self> {
        let mut regular = Buzz::from_slice(data, 0)?;
        let mut bold = regular.clone();
        for (face, weight) in [(&mut regular, 400.0), (&mut bold, 600.0)] {
            face.set_variations(&[rustybuzz::Variation {
                tag: ttf_parser::Tag::from_bytes(b"wght"),
                value: weight,
            }]);
        }
        Some(Self {
            faces: [regular, bold],
            cache: HashMap::new(),
            bytes: 0,
        })
    }
    /// Logical advance, using the same shape, weight and input limits as draw.
    pub fn measure(&self, text: &str, size: u8, bold: bool) -> f32 {
        let face = &self.faces[bold as usize];
        let mut buf = UnicodeBuffer::new();
        buf.push_str(&text[..text.floor_char_boundary(16384.min(text.len()))]);
        buf.guess_segment_properties();
        rustybuzz::shape(face, &[], buf)
            .glyph_positions()
            .iter()
            .map(|p| p.x_advance as f32)
            .sum::<f32>()
            * f32::from(size.min(96))
            / face.units_per_em() as f32
    }
    pub fn draw(&mut self, canvas: &mut Canvas, label: Label<'_>) {
        let Label {
            text,
            rect,
            baseline,
            size,
            bold,
            color,
        } = label;
        if text.is_empty() || rect[2] <= 0 || rect[3] <= 0 || size == 0 {
            return;
        }
        let scale = canvas.scale;
        let clip = canvas.clip(rect.map(|v| v.clamp(-65536, 65536) as f32));
        if clip[0] >= clip[2] || clip[1] >= clip[3] {
            return;
        }
        let face = &self.faces[bold as usize];
        let px = f32::from(size.min(96)) * scale;
        let factor = px / face.units_per_em() as f32;
        let mut x = rect[0] as f32 * scale;
        let y = (rect[1] as f32 + baseline.clamp(-65536, 65536) as f32) * scale;
        let mut buffer = UnicodeBuffer::new();
        buffer.push_str(&text[..text.floor_char_boundary(16384.min(text.len()))]);
        buffer.guess_segment_properties();
        let shaped = rustybuzz::shape(face, &[], buffer);
        for (info, pos) in shaped.glyph_infos().iter().zip(shaped.glyph_positions()) {
            if x >= clip[2] as f32 {
                break;
            }
            if self.cache.len() >= 4096 || self.bytes >= 8 * 1024 * 1024 {
                self.cache.clear();
                self.bytes = 0;
            }
            let id = if info.glyph_id == 0 {
                face.glyph_index('□').map_or(0, |g| g.0)
            } else {
                info.glyph_id as u16
            };
            let g = self.cache.entry((bold, id, px as u16)).or_insert_with(|| {
                let g = glyph(face, id, px);
                self.bytes += g.alpha.len();
                g
            });
            canvas.stamp(
                g,
                (x + pos.x_offset as f32 * factor).round() as i32,
                (y - pos.y_offset as f32 * factor).round() as i32,
                clip,
                color.to_be_bytes(),
            );
            x += pos.x_advance as f32 * factor;
        }
    }
}

impl Font<'_> {
    /// Greedy line breaks for left-to-right reading surfaces. Keep shaping clusters intact.
    /// Call with bounded paragraphs. Explicit newlines belong to the caller.
    pub fn wrap<'t>(&self, text: &'t str, size: u8, width: u32) -> Vec<&'t str> {
        let face = &self.faces[0];
        let mut buf = UnicodeBuffer::new();
        buf.push_str(text);
        buf.guess_segment_properties();
        buf.set_direction(rustybuzz::Direction::LeftToRight);
        let shaped = rustybuzz::shape(face, &[], buf);
        let mut lines = Vec::new();
        let factor = size.min(96) as f32 / face.units_per_em() as f32;
        let (mut start, mut used, mut last) = (0, 0.0, 0);
        for (info, pos) in shaped.glyph_infos().iter().zip(shaped.glyph_positions()) {
            let p = info.cluster as usize;
            let w = pos.x_advance as f32 * factor;
            if p > last && used + w > width as f32 {
                lines.push(&text[start..p]);
                start = p;
                used = 0.0;
            }
            last = p;
            used += w;
        }
        lines.push(&text[start..]);
        lines
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn shape_clip_and_wrap() {
        let mut font = Font::new(epaint_default_fonts::UBUNTU_LIGHT).unwrap();
        let text = "office CJK 中文 🦀";
        let lines = font.wrap(text, 14, 30);
        assert!(lines.len() > 1);
        assert_eq!(lines.join(""), text);
        let mut c = Canvas::new(120, 40, 2).unwrap();
        font.draw(
            &mut c,
            Label {
                text,
                rect: [4, 2, 90, 25],
                baseline: 15,
                size: 14,
                bold: false,
                color: 0x248affff,
            },
        );
        assert!(c.rgba().iter().any(|v| *v != 0));
        for row in c.rgba().as_chunks::<{ 240 * 4 }>().0 {
            assert!(row[188 * 4..].iter().all(|v| *v == 0));
        }
    }
}
