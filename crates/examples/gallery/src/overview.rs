use super::{E, Tone::*};
/// An additional page composed exclusively from public components.
pub(super) fn overview(body: E, name: &str, compact: bool) -> E {
    let values = vec![
        24., 36., 31., 56., 48., 52., 38., 65., 78., 61., 53., 80., 86., 64., 73., 91., 77., 90.,
        102., 97., 112.,
    ];
    let total = values.iter().sum::<f32>() as u32;
    body.child(E::label("heading", format!("{name}   /   Overview"), Title))
        .child(
            E::card("volume")
                .padding(if compact { 14. } else { 24. })
                .gap(8.)
                .grow()
                .child(E::label("legend", "COLLECTION ACTIVITY", Eyebrow))
                .child(E::label("total", format!("{total} changes"), Metric))
                .child(E::chart(
                    "history",
                    format!("Daily changes over three weeks, {total} total"),
                    values,
                ))
                .child(E::label("range", "Last 21 days", Caption)),
        )
}
