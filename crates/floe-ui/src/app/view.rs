use std::{collections::HashMap, rc::Rc};
use taffy::prelude::*;
/// A persistent variable-height row index. Only the viewport generates nodes.
#[derive(Clone)]
pub struct Rows(Rc<Index>);
struct Index {
    source: Source,
    offsets: Vec<f64>,
}
enum Source {
    Keyed(Vec<Row>, HashMap<u64, usize>),
    Indexed(Box<dyn Fn(usize) -> Row>),
}
#[derive(Clone)]
pub struct Row {
    pub key: u64,
    pub title: String,
    pub detail: String,
    pub badge: String,
    pub height: u16,
}
impl Rows {
    pub fn new(rows: impl IntoIterator<Item = Row>) -> Self {
        let rows: Vec<_> = rows.into_iter().collect();
        let mut positions = HashMap::with_capacity(rows.len());
        let mut offsets = vec![0.];
        for (i, r) in rows.iter().enumerate() {
            assert!(r.height >= 24, "minimum row height is 24");
            assert!(positions.insert(r.key, i).is_none(), "duplicate row key");
            offsets.push(offsets[i] + f64::from(r.height));
        }
        Self(Rc::new(Index {
            source: Source::Keyed(rows, positions),
            offsets,
        }))
    }
    /// Dense, immutable keys 0..count. Build only a height index, then
    /// materialize visible rows on demand. Use new() for reorderable lists.
    pub fn indexed(
        count: usize,
        height: impl Fn(usize) -> u16,
        render: impl Fn(usize) -> Row + 'static,
    ) -> Self {
        let mut offsets = Vec::with_capacity(count + 1);
        offsets.push(0.);
        for i in 0..count {
            let h = height(i);
            assert!(h >= 24, "minimum row height is 24");
            offsets.push(offsets[i] + f64::from(h));
        }
        Self(Rc::new(Index {
            source: Source::Indexed(Box::new(render)),
            offsets,
        }))
    }
    pub fn len(&self) -> usize {
        self.0.offsets.len() - 1
    }
    pub fn is_empty(&self) -> bool {
        self.len() == 0
    }
    pub fn row(&self, i: usize) -> Option<Row> {
        if i >= self.len() {
            return None;
        }
        match &self.0.source {
            Source::Keyed(rows, _) => rows.get(i).cloned(),
            Source::Indexed(render) => {
                let mut row = render(i);
                row.key = i as u64;
                row.height = (self.y(i + 1) - self.y(i)) as u16;
                Some(row)
            }
        }
    }
    pub fn position(&self, id: u64) -> Option<usize> {
        match &self.0.source {
            Source::Keyed(_, positions) => positions.get(&id).copied(),
            Source::Indexed(_) => (id < self.len() as u64).then_some(id as usize),
        }
    }
    pub(super) fn at(&self, y: f64) -> usize {
        self.0
            .offsets
            .partition_point(|x| *x <= y)
            .saturating_sub(1)
    }
    pub(super) fn y(&self, i: usize) -> f64 {
        self.0.offsets[i]
    }
    pub(super) fn same(&self, b: &Self) -> bool {
        Rc::ptr_eq(&self.0, &b.0)
    }
}
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Tone {
    Body,
    Title,
    Caption,
    Eyebrow,
    Metric,
}
pub(super) enum Kind<M> {
    Panel(bool),
    Text(String, Tone),
    Button {
        label: String,
        selected: bool,
        primary: bool,
        action: M,
    },
    Switch(String, bool, M),
    Field {
        label: String,
        value: String,
        change: fn(String) -> M,
    },
    List {
        label: String,
        rows: Rows,
        selected: Option<u64>,
        activate: fn(u64) -> M,
    },
    Divider {
        initial: f32,
        min: f32,
        max: f32,
    },
    Chart(String, Vec<f32>),
}
/// Keys are unique within the window. The runtime reserves # for virtual children.
pub struct Element<M> {
    pub(super) id: String,
    pub(super) style: Style,
    pub(super) children: Vec<Self>,
    pub(super) kind: Kind<M>,
}
impl<M> Element<M> {
    fn new(id: impl Into<String>, kind: Kind<M>) -> Self {
        let id = id.into();
        assert!(!id.is_empty() && !id.contains('#'), "invalid component key");
        Self {
            id,
            kind,
            children: vec![],
            style: Style {
                flex_direction: FlexDirection::Column,
                flex_shrink: 0.,
                min_size: Size {
                    width: length(0.),
                    height: length(0.),
                },
                ..Default::default()
            },
        }
    }
    pub fn column(id: impl Into<String>) -> Self {
        Self::new(id, Kind::Panel(false))
    }
    pub fn row(id: impl Into<String>) -> Self {
        let mut s = Self::column(id);
        s.style.flex_direction = FlexDirection::Row;
        s
    }
    pub fn card(id: impl Into<String>) -> Self {
        Self::new(id, Kind::Panel(true)).padding(16.)
    }
    pub fn label(id: impl Into<String>, text: impl Into<String>, tone: Tone) -> Self {
        let h = match tone {
            Tone::Caption | Tone::Eyebrow => 18.,
            Tone::Title => 34.,
            Tone::Metric => 40.,
            Tone::Body => 24.,
        };
        Self::new(id, Kind::Text(text.into(), tone)).height(h)
    }
    pub fn button(id: impl Into<String>, label: impl Into<String>, action: M) -> Self {
        Self::new(
            id,
            Kind::Button {
                label: label.into(),
                selected: false,
                primary: false,
                action,
            },
        )
        .height(36.)
    }
    pub fn selected(mut self, on: bool) -> Self {
        if let Kind::Button { selected, .. } = &mut self.kind {
            *selected = on
        }
        self
    }
    pub fn primary(mut self) -> Self {
        if let Kind::Button { primary, .. } = &mut self.kind {
            *primary = true
        }
        self
    }
    pub fn switch(id: impl Into<String>, label: impl Into<String>, on: bool, action: M) -> Self {
        Self::new(id, Kind::Switch(label.into(), on, action)).height(38.)
    }
    pub fn input(
        id: impl Into<String>,
        label: impl Into<String>,
        value: impl Into<String>,
        change: fn(String) -> M,
    ) -> Self {
        Self::new(
            id,
            Kind::Field {
                label: label.into(),
                value: value.into(),
                change,
            },
        )
        .height(38.)
    }
    pub fn list(
        id: impl Into<String>,
        label: impl Into<String>,
        rows: Rows,
        selected: Option<u64>,
        activate: fn(u64) -> M,
    ) -> Self {
        Self::new(
            id,
            Kind::List {
                label: label.into(),
                rows,
                selected,
                activate,
            },
        )
        .grow()
    }
    pub fn split(
        id: impl Into<String>,
        leading: Self,
        trailing: Self,
        initial: f32,
        min: f32,
        max: f32,
    ) -> Self {
        let id = id.into();
        assert!(0. <= min && min <= initial && initial <= max);
        let bar =
            Self::new(format!("{id}/divider"), Kind::Divider { initial, min, max }).width(12.);
        Self::row(id)
            .child(leading.width(initial))
            .child(bar)
            .child(trailing.grow())
            .grow()
    }
    pub fn chart(id: impl Into<String>, label: impl Into<String>, values: Vec<f32>) -> Self {
        Self::new(id, Kind::Chart(label.into(), values)).grow()
    }
    pub fn child(mut self, child: Self) -> Self {
        self.children.push(child);
        self
    }
    pub fn grow(mut self) -> Self {
        self.style.flex_grow = 1.;
        self.style.flex_shrink = 1.;
        self.style.flex_basis = length(0.);
        self
    }
    pub fn height(mut self, n: f32) -> Self {
        self.style.size.height = length(n);
        self
    }
    pub fn width(mut self, n: f32) -> Self {
        self.style.size.width = length(n);
        self
    }
    pub fn padding(mut self, n: f32) -> Self {
        self.style.padding = Rect {
            left: length(n),
            top: length(n),
            bottom: length(n),
            right: length(n),
        };
        self
    }
    pub fn gap(mut self, n: f32) -> Self {
        self.style.gap = Size {
            width: length(n),
            height: length(n),
        };
        self
    }
}
