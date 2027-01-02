use crate::{Icon, artwork::ART};

/// FileGridView geometry at the default 16px root font size. Use the panel width.
#[derive(Clone, Copy, Debug)]
pub struct FileGrid {
    width: i32,
    pub columns: usize,
}
impl FileGrid {
    pub const PITCH: u32 = 120;
    pub const INSET: i32 = 12;
    pub fn new(panel_width: i32) -> Self {
        let width = (panel_width.clamp(0, 16384) - 2 * Self::INSET + 8).max(0);
        Self {
            width,
            columns: (width / 188).clamp(2, 6) as usize,
        }
    }
    /// Tile bounds relative to the panel given the top of its virtual row.
    pub fn tile(&self, index: usize, top: i32) -> [i32; 4] {
        let n = self.columns as i32;
        let pos = |col| Self::INSET + (self.width * col + n / 2) / n;
        let col = (index % self.columns) as i32;
        let x = pos(col);
        [x, top, (pos(col + 1) - x - 8).max(0), 112]
    }
}

#[derive(Clone, Copy, Debug)]
pub enum FileIcon {
    Folder,
    OpenFolder,
    File,
    Text,
    Markdown,
}
impl FileIcon {
    pub fn raster(self, dark: bool, size: u32, scale: u32) -> Option<Icon> {
        let svg = ART[self as usize][dark as usize][usize::from(size <= 20)];
        Icon::from_svg(svg.as_bytes(), size, scale)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::Canvas;
    #[test]
    fn panel_relative_tiles() {
        let grid = FileGrid::new(664);
        assert_eq!(grid.columns, 3);
        assert_eq!(grid.tile(0, 56), [12, 56, 208, 112]);
        assert_eq!(grid.tile(5, 176), [444, 176, 208, 112]);
        assert_eq!(FileGrid::new(579).columns, 2);
        assert_eq!(FileGrid::new(580).columns, 3);
        assert_eq!(FileGrid::new(2800).columns, 6);
        assert_eq!(FileGrid::new(0).tile(0, 0)[2], 0);
    }
    #[test]
    fn native_artwork_clips_to_viewport() {
        for kind in [
            FileIcon::Folder,
            FileIcon::OpenFolder,
            FileIcon::File,
            FileIcon::Text,
            FileIcon::Markdown,
        ] {
            for dark in [false, true] {
                for sz in [16, 40] {
                    let icon = kind.raster(dark, sz, 2).unwrap();
                    let mut c = Canvas::new(sz, sz, 2).unwrap();
                    icon.paint(&mut c, 0, 0, [0, 5, sz as i32, sz as i32]);
                    let (above, below) = c.rgba().split_at(10 * sz as usize * 8);
                    assert!(above.iter().all(|v| *v == 0));
                    assert!(below.iter().any(|v| *v != 0));
                }
            }
        }
    }
}
