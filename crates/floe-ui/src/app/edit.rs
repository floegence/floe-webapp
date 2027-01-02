//! Native single-line editing. Indices are UTF-8 offsets internally and UTF-16 at the platform boundary.
use std::ops::Range;
use unicode_segmentation::UnicodeSegmentation;
#[derive(Clone, Default)]
struct Snapshot {
    value: String,
    anchor: usize,
    head: usize,
}
#[derive(Default)]
pub(super) struct Editor {
    pub id: String,
    state: Snapshot,
    pub marked: Option<Range<usize>>,
    undo: Vec<Snapshot>,
    redo: Vec<Snapshot>,
}
fn byte(s: &str, n: usize) -> usize {
    let mut k = 0;
    for (i, c) in s.char_indices() {
        k += c.len_utf16();
        if k > n {
            return i;
        }
    }
    s.len()
}
fn bytes(s: &str, r: Range<usize>) -> Range<usize> {
    byte(s, r.start)..byte(s, r.end.max(r.start))
}
impl Editor {
    pub fn new(id: &str, value: &str) -> Self {
        Self {
            id: id.into(),
            state: Snapshot {
                value: value.into(),
                head: value.len(),
                anchor: value.len(),
            },
            ..Self::default()
        }
    }
    pub fn value(&self) -> &str {
        &self.state.value
    }
    pub fn range(&self, r: Range<usize>) -> Range<usize> {
        bytes(self.value(), r)
    }
    pub fn units(&self, r: Range<usize>) -> Range<usize> {
        let units = |i| self.value()[..i].encode_utf16().count();
        units(r.start)..units(r.end)
    }
    pub fn head(&self) -> usize {
        self.state.head
    }
    pub fn selection(&self) -> Range<usize> {
        let a = self.state.anchor;
        let h = self.head();
        a.min(h)..a.max(h)
    }
    pub fn select(&mut self, r: Range<usize>) {
        self.state.anchor = r.start;
        self.state.head = r.end;
    }
    pub fn replace(
        &mut self,
        range: Option<Range<usize>>,
        text: &str,
        mark: bool,
        selection: Option<Range<usize>>,
    ) {
        let r = range
            .map(|v| self.range(v))
            .or_else(|| self.marked.clone())
            .unwrap_or_else(|| self.selection());
        if self.marked.is_none() {
            if self.undo.len() >= 64 {
                self.undo.remove(0);
            }
            self.undo.push(self.state.clone());
            self.redo.clear();
        }
        let text = text.replace(['\n', '\r'], " ");
        let end = r.start + text.len();
        self.state.value.replace_range(r.clone(), &text);
        self.marked = (mark && !text.is_empty()).then_some(r.start..end);
        self.select(
            selection
                .map(|s| bytes(&text, s))
                .map_or(end..end, |s| r.start + s.start..r.start + s.end),
        );
    }
    pub fn move_to(&mut self, index: usize, extend: bool) {
        if !extend {
            self.state.anchor = index;
        }
        self.state.head = index;
    }
    pub fn command(&mut self, key: &str, shortcut: bool, shift: bool) -> bool {
        if self.marked.is_some() {
            return false;
        }
        let range = self.selection();
        let head = self.head();
        let len = self.value().len();
        match (shortcut, key) {
            (true, "a") => self.select(0..len),
            (true, "z" | "y") => {
                let (from, to) = if shift || key == "y" {
                    (&mut self.redo, &mut self.undo)
                } else {
                    (&mut self.undo, &mut self.redo)
                };
                if let Some(snapshot) = from.pop() {
                    to.push(std::mem::replace(&mut self.state, snapshot));
                }
            }
            (_, "home") | (true, "left") => self.move_to(0, shift),
            (_, "end") | (true, "right") => self.move_to(len, shift),
            (false, "left" | "right" | "backspace" | "delete") => {
                let deleting = matches!(key, "delete" | "backspace");
                let left = matches!(key, "left" | "backspace");
                if !range.is_empty() && (deleting || !shift) {
                    if !deleting {
                        self.move_to(if left { range.start } else { range.end }, false);
                    }
                } else {
                    let target = if left {
                        self.value()[..head]
                            .grapheme_indices(true)
                            .next_back()
                            .map_or(0, |p| p.0)
                    } else {
                        head + self.value()[head..]
                            .graphemes(true)
                            .next()
                            .map_or(0, str::len)
                    };
                    self.move_to(target, shift || deleting);
                }
                if deleting && !self.selection().is_empty() {
                    self.replace(None, "", false, None);
                }
            }
            _ => return false,
        }
        true
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn composition_and_history() {
        let mut e = Editor::new("field", "🦀");
        e.replace(None, "zh", true, Some(0..2));
        assert_eq!(e.units(e.selection()), 2..4);
        e.replace(None, "中", false, None);
        assert_eq!(e.value(), "🦀中");
        e.command("z", true, false);
        assert_eq!(e.value(), "🦀");
        e.command("z", true, true);
        assert_eq!(e.value(), "🦀中");
        assert_eq!(e.range(1..999), 0..7);
    }
    #[test]
    fn grapheme_deletion() {
        let mut e = Editor::new("field", "e\u{301}👩‍💻");
        e.command("backspace", false, false);
        assert_eq!(e.value(), "e\u{301}");
        e.command("left", false, true);
        e.command("delete", false, false);
        assert_eq!(e.value(), "");
    }
}
