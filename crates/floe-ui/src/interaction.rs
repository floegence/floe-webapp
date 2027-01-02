//! Hosts own monotonic frame clocks. These values mirror styles/language.css.
pub const FAST_MS: u32 = 140;
pub const BASE_MS: u32 = 200;
/// Invert x for cubic-bezier(.16,1,.3,1). Do not treat elapsed time as the curve parameter.
pub fn ease_out(t: f32) -> f32 {
    if t <= 0. || !t.is_finite() {
        return 0.;
    }
    if t >= 1. {
        return 1.;
    }
    let (mut lo, mut hi) = (0., 1.);
    for _ in 0..18 {
        let u = (lo + hi) * 0.5;
        let v = 1. - u;
        if u * (0.48 * v * v + 0.9 * u * v + u * u) < t {
            lo = u;
        } else {
            hi = u;
        }
    }
    let v = 1. - (lo + hi) * 0.5;
    1. - v * v * v
}
/// Scalar transition. Retargets start at the last painted sample, even on reversal.
#[derive(Default, Debug, Clone, Copy)]
pub struct Motion {
    from: f32,
    value: f32,
    target: f32,
    elapsed: u32,
    duration: u32,
}
impl Motion {
    pub fn value(self) -> f32 {
        self.value
    }
    pub fn active(self) -> bool {
        self.elapsed < self.duration
    }
    pub fn snap(&mut self, value: f32) {
        if value.is_finite() {
            *self = Self {
                value,
                from: value,
                target: value,
                ..Default::default()
            };
        }
    }
    pub fn to(&mut self, target: f32, duration_ms: u32, reduced: bool) {
        if reduced || duration_ms == 0 || target == self.value {
            self.snap(target);
        } else if target.is_finite() && target != self.target {
            *self = Self {
                from: self.value,
                value: self.value,
                target,
                elapsed: 0,
                duration: duration_ms,
            };
        }
    }
    pub fn advance(&mut self, delta_ms: u32) -> bool {
        if !self.active() || delta_ms == 0 {
            return false;
        }
        self.elapsed = self.elapsed.saturating_add(delta_ms).min(self.duration);
        let t = ease_out(self.elapsed as f32 / self.duration as f32);
        self.value = if self.active() {
            (1. - t) * self.from + t * self.target
        } else {
            self.target
        };
        true
    }
}
/// Bind each paint pass to its own target list. A later child wins a hit in a nested control.
#[derive(Debug)]
pub struct HitMap<A> {
    pub id: u32,
    targets: Vec<([i32; 4], A)>,
}
impl<A> HitMap<A> {
    pub fn new(id: u32) -> Self {
        Self {
            id,
            targets: Vec::new(),
        }
    }
    pub fn push(&mut self, rect: [i32; 4], action: A) {
        if rect[2] > 0 && rect[3] > 0 {
            self.targets.push((rect, action));
        }
    }
    pub fn hit(&self, x: i32, y: i32) -> Option<&A> {
        self.targets
            .iter()
            .rev()
            .find(|([l, t, w, h], _)| {
                x >= *l && y >= *t && x.saturating_sub(*l) < *w && y.saturating_sub(*t) < *h
            })
            .map(|(_, a)| a)
    }
    pub fn iter(&self) -> impl DoubleEndedIterator<Item = &([i32; 4], A)> {
        self.targets.iter()
    }
}
/// Bounded, keyed cross-fade. A host may discard it when changing scenes.
#[derive(Debug)]
pub struct Hover<A> {
    current: Option<(A, Motion)>,
    leaving: Option<(A, Motion)>,
}
impl<A> Default for Hover<A> {
    fn default() -> Self {
        Self {
            current: None,
            leaving: None,
        }
    }
}
impl<A: Eq> Hover<A> {
    pub fn target(&self) -> Option<&A> {
        self.current.as_ref().map(|(key, _)| key)
    }
    pub fn amount(&self, key: &A) -> f32 {
        self.current
            .iter()
            .chain(&self.leaving)
            .find(|(k, _)| k == key)
            .map_or(0., |(_, m)| m.value())
    }
    pub fn active(&self) -> bool {
        self.current
            .iter()
            .chain(&self.leaving)
            .any(|(_, m)| m.active())
    }
    pub fn set(&mut self, key: Option<A>, reduced: bool) -> bool {
        if self.current.as_ref().map(|(k, _)| k) == key.as_ref() {
            return reduced && self.advance(u32::MAX);
        }
        let next = key.map(|k| {
            let mut m = Motion::default();
            m.snap(self.amount(&k));
            m.to(1., FAST_MS, reduced);
            (k, m)
        });
        self.leaving = self.current.take().and_then(|(k, mut m)| {
            m.to(0., FAST_MS, reduced);
            m.active().then_some((k, m))
        });
        self.current = next;
        true
    }
    pub fn advance(&mut self, ms: u32) -> bool {
        let mut changed = false;
        for (_, m) in self.current.iter_mut().chain(&mut self.leaving) {
            changed |= m.advance(ms);
        }
        if self.leaving.as_ref().is_some_and(|(_, m)| !m.active()) {
            self.leaving = None;
        }
        changed
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn curve_matches_web_tokens() {
        let css = include_str!("../../../packages/core/src/styles/language.css");
        for (key, ms) in [("fast", FAST_MS), ("base", BASE_MS)] {
            assert!(css.contains(&format!("--floe-duration-{key}: {ms}ms;")));
        }
        assert!(css.contains("--floe-ease-out: cubic-bezier(0.16, 1, 0.3, 1)"));
        assert!((ease_out(0.2975) - 0.875).abs() < 0.0001);
    }
    #[test]
    fn interruption_and_reduce() {
        let mut m = Motion::default();
        m.to(1., FAST_MS, false);
        m.advance(27);
        let a = m.value();
        assert!(a > 0. && a < 1.);
        m.to(0., FAST_MS, false);
        assert_eq!(a, m.value());
        m.advance(16);
        assert!(a > m.value());
        m.advance(u32::MAX);
        assert_eq!(m.value(), 0.);
        assert!(!m.active());
        m.to(1., FAST_MS, true);
        assert_eq!(m.value(), 1.);
        assert!(!m.active());
    }
    #[test]
    fn hover_reenters_from_last_sample() {
        let mut h = Hover::default();
        h.set(Some(2), false);
        h.advance(20);
        let t = h.amount(&2);
        h.set(Some(3), false);
        assert_eq!(h.amount(&2), t);
        h.advance(12);
        let s = h.amount(&2);
        assert!(s < t && s > 0.);
        h.set(Some(2), false);
        assert_eq!(s, h.amount(&2));
        h.set(Some(2), true);
        assert!(!h.active());
        assert_eq!(h.amount(&2), 1.);
        assert_eq!(h.amount(&3), 0.);
        h.set(None, true);
        assert_eq!(h.amount(&2), 0.);
    }
    #[test]
    fn clipped_children_and_empty_gaps() {
        let mut m = HitMap::new(7);
        m.push([2, 4, 22, 12], 0);
        m.push([14, 4, 10, 12], 1);
        m.push([3, 4, 0, 0], 2);
        assert_eq!(m.hit(14, 5), Some(&1));
        assert_eq!(m.hit(5, 5), Some(&0));
        assert_eq!(m.hit(24, 5), None);
    }
}
