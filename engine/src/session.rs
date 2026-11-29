//! Adaptive session queue ordering.
//!
//! A session is ordered as warm-up → stretch → finisher: the first and last
//! items are ones the user is expected to solve with high probability
//! (target expected score 0.85, or 0.82 for a single-item session), while the
//! middle positions are deliberately harder (target 0.575).
//!
//! Selection is deterministic: for each target the unused item whose
//! `expected_score(user_elo, item.elo)` is closest to the target wins, with
//! ties broken by lower input index. Consecutive items from the same
//! `concept_tag` are avoided when an alternative exists.

use serde::{Deserialize, Serialize};
use std::cmp::Ordering;

use crate::elo::expected_score;

/// Minimal description of a candidate exercise for queue building.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct SessionItem {
    pub elo: f64,
    #[serde(default)]
    pub concept_tag: Option<String>,
}

/// Warm-up / finisher target expected score.
const EASY_TARGET: f64 = 0.85;
/// Middle (stretch) target expected score.
const STRETCH_TARGET: f64 = 0.575;
/// Single-item session target expected score.
const SOLO_TARGET: f64 = 0.82;

/// Target expected scores for a queue of `n` items (n >= 1).
fn targets_for(n: usize) -> Vec<f64> {
    if n == 1 {
        return vec![SOLO_TARGET];
    }
    let mut targets = Vec::with_capacity(n);
    targets.push(EASY_TARGET);
    for _ in 0..n.saturating_sub(2) {
        targets.push(STRETCH_TARGET);
    }
    targets.push(EASY_TARGET);
    targets
}

/// True when `(diff, index)` beats the current best `(best_index, best_diff)`.
fn is_better(diff: f64, index: usize, best: Option<(usize, f64)>) -> bool {
    match best {
        None => true,
        Some((best_index, best_diff)) => match diff.partial_cmp(&best_diff) {
            Some(Ordering::Less) => true,
            Some(Ordering::Greater) => false,
            // Equal scores (or NaN inputs) fall back to the lower input index.
            _ => index < best_index,
        },
    }
}

/// Pick the unused item closest to `target`.
///
/// When `prev_tag` is `Some`, indices whose `concept_tag` equals it are skipped
/// unless that would leave no candidate at all. A previous item without a tag
/// imposes no ordering preference.
fn select_index(
    items: &[SessionItem],
    user_elo: f64,
    target: f64,
    used: &[bool],
    prev_tag: Option<&str>,
) -> Option<usize> {
    let mut best: Option<(usize, f64)> = None;

    if let Some(prev) = prev_tag {
        for (i, item) in items.iter().enumerate() {
            if used[i] || item.concept_tag.as_deref() == Some(prev) {
                continue;
            }
            let diff = (expected_score(user_elo, item.elo) - target).abs();
            if is_better(diff, i, best) {
                best = Some((i, diff));
            }
        }
        if best.is_some() {
            return best.map(|(i, _)| i);
        }
    }

    for (i, item) in items.iter().enumerate() {
        if used[i] {
            continue;
        }
        let diff = (expected_score(user_elo, item.elo) - target).abs();
        if is_better(diff, i, best) {
            best = Some((i, diff));
        }
    }

    best.map(|(i, _)| i)
}

/// Build a review queue of at most `count` item indices (indices into `items`).
///
/// Indices are never repeated. Returns an empty vector when `count` is 0 or
/// `items` is empty.
pub fn build_adaptive_queue(items: &[SessionItem], user_elo: f64, count: usize) -> Vec<usize> {
    let n = count.min(items.len());
    if n == 0 {
        return Vec::new();
    }

    let mut used = vec![false; items.len()];
    let mut queue: Vec<usize> = Vec::with_capacity(n);

    for target in targets_for(n) {
        let prev_tag = queue.last().and_then(|&i| items[i].concept_tag.as_deref());
        match select_index(items, user_elo, target, &used, prev_tag) {
            Some(index) => {
                used[index] = true;
                queue.push(index);
            }
            None => break,
        }
    }

    queue
}

/// JSON wrapper used by the WASM layer: parses `[{ "elo": …, "concept_tag": … }]`
/// and returns the selected indices as a JSON array. Parse failures yield `[]`.
pub fn build_review_queue_json(items_json: &str, user_elo: f64, count: usize) -> String {
    let items: Vec<SessionItem> = match serde_json::from_str(items_json) {
        Ok(items) => items,
        Err(_) => return "[]".to_string(),
    };
    let indices = build_adaptive_queue(&items, user_elo, count);
    serde_json::to_string(&indices).unwrap_or_else(|_| "[]".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    fn item(elo: f64, tag: Option<&str>) -> SessionItem {
        SessionItem {
            elo,
            concept_tag: tag.map(|t| t.to_string()),
        }
    }

    /// Item Elo whose expected score against `user_elo` is `target`.
    fn elo_for_target(user_elo: f64, target: f64) -> f64 {
        user_elo + 400.0 * (1.0 / target - 1.0).log10()
    }

    #[test]
    fn empty_and_zero_count() {
        assert!(build_adaptive_queue(&[], 1200.0, 5).is_empty());
        let items = vec![item(1200.0, None)];
        assert!(build_adaptive_queue(&items, 1200.0, 0).is_empty());
    }

    #[test]
    fn targets_shape() {
        assert_eq!(targets_for(1), vec![0.82]);
        assert_eq!(targets_for(2), vec![0.85, 0.85]);
        assert_eq!(targets_for(3), vec![0.85, 0.575, 0.85]);
        assert_eq!(targets_for(5), vec![0.85, 0.575, 0.575, 0.575, 0.85]);
    }

    #[test]
    fn no_repeats_and_count_cap() {
        let items: Vec<SessionItem> = (0..40)
            .map(|i| item(700.0 + (i as f64) * 25.0, None))
            .collect();

        let queue = build_adaptive_queue(&items, 1200.0, 12);
        assert_eq!(queue.len(), 12);
        let unique: HashSet<usize> = queue.iter().copied().collect();
        assert_eq!(unique.len(), queue.len(), "queue contains repeats");
        assert!(queue.iter().all(|&i| i < items.len()));

        // count larger than the pool selects every item exactly once.
        let full = build_adaptive_queue(&items, 1200.0, 999);
        assert_eq!(full.len(), items.len());
        let unique: HashSet<usize> = full.iter().copied().collect();
        assert_eq!(unique.len(), items.len());
    }

    #[test]
    fn single_item_uses_solo_target() {
        let user_elo = 1200.0;
        let items = vec![
            item(1200.0, None),
            item(elo_for_target(user_elo, 0.82), None),
            item(700.0, None),
            item(1600.0, None),
        ];
        let queue = build_adaptive_queue(&items, user_elo, 1);
        assert_eq!(queue, vec![1]);

        let score = expected_score(user_elo, items[queue[0]].elo);
        assert!((score - 0.82).abs() < 1e-6);
    }

    #[test]
    fn warm_up_stretch_finisher() {
        let user_elo = 1200.0;
        let easy_a = elo_for_target(user_elo, 0.85) - 10.0; // easiest
        let easy_b = elo_for_target(user_elo, 0.85) + 10.0;
        let stretch = elo_for_target(user_elo, 0.575);
        let items = vec![item(easy_a, None), item(stretch, None), item(easy_b, None)];

        let queue = build_adaptive_queue(&items, user_elo, 3);
        assert_eq!(queue.len(), 3);

        let scores: Vec<f64> = queue
            .iter()
            .map(|&i| expected_score(user_elo, items[i].elo))
            .collect();
        assert!((scores[0] - 0.85).abs() < 0.02, "warm-up: {scores:?}");
        assert!((scores[1] - 0.575).abs() < 0.02, "stretch: {scores:?}");
        assert!((scores[2] - 0.85).abs() < 0.02, "finisher: {scores:?}");
        assert!(scores[1] < scores[0] && scores[1] < scores[2]);
        // warm-up is the easier of the two easy items, finisher the harder one
        assert_eq!(queue, vec![0, 1, 2]);
    }

    #[test]
    fn concept_tags_interleave_when_possible() {
        let items = vec![
            item(1200.0, Some("a")),
            item(1200.0, Some("a")),
            item(1200.0, Some("b")),
        ];
        let queue = build_adaptive_queue(&items, 1200.0, 3);
        assert_eq!(queue, vec![0, 2, 1]);

        let tags: Vec<Option<&str>> = queue
            .iter()
            .map(|&i| items[i].concept_tag.as_deref())
            .collect();
        assert_ne!(tags[0], tags[1]);
        assert_ne!(tags[1], tags[2]);
    }

    #[test]
    fn concept_tags_repeat_when_no_alternative() {
        let items = vec![
            item(1200.0, Some("a")),
            item(1200.0, Some("a")),
            item(1200.0, Some("a")),
        ];
        assert_eq!(build_adaptive_queue(&items, 1200.0, 3), vec![0, 1, 2]);

        // Untagged items impose no ordering preference; ties go to lower index.
        let items = vec![item(1200.0, None), item(1200.0, None), item(1200.0, None)];
        assert_eq!(build_adaptive_queue(&items, 1200.0, 3), vec![0, 1, 2]);
    }

    #[test]
    fn concept_preference_outranks_difficulty_match() {
        // Tag variation is a hard preference: a different-tag item is chosen
        // even when an unused same-tag item matches the target exactly.
        let user_elo = 1200.0;
        let items = vec![
            item(elo_for_target(user_elo, 0.85), Some("a")),
            item(elo_for_target(user_elo, 0.575), Some("a")),
            item(elo_for_target(user_elo, 0.85), Some("b")),
        ];
        let queue = build_adaptive_queue(&items, user_elo, 3);
        assert_eq!(queue[0], 0);
        assert_eq!(queue[1], 2, "different-tag item preferred over exact match");
        assert_eq!(queue[2], 1);
    }

    #[test]
    fn serde_defaults_for_concept_tag() {
        let parsed: Vec<SessionItem> = serde_json::from_str(r#"[{"elo":1200.0}]"#).unwrap();
        assert_eq!(parsed.len(), 1);
        assert_eq!(parsed[0].elo, 1200.0);
        assert_eq!(parsed[0].concept_tag, None);

        let tagged: SessionItem =
            serde_json::from_str(r#"{"elo":900.0,"concept_tag":"loops"}"#).unwrap();
        assert_eq!(tagged.concept_tag.as_deref(), Some("loops"));

        // Round trip keeps the defaulted field as null.
        let json = serde_json::to_string(&SessionItem::default()).unwrap();
        assert_eq!(json, r#"{"elo":0.0,"concept_tag":null}"#);
    }

    #[test]
    fn json_wrapper_shape_and_failures() {
        let items_json = r#"[
            {"elo":1100.0,"concept_tag":"a"},
            {"elo":1150.0},
            {"elo":1180.0,"concept_tag":"b"}
        ]"#;
        let out = build_review_queue_json(items_json, 1200.0, 2);
        let indices: Vec<usize> = serde_json::from_str(&out).unwrap();
        assert_eq!(indices.len(), 2);
        assert_eq!(out.trim_start().chars().next(), Some('['));

        assert_eq!(build_review_queue_json("not json", 1200.0, 3), "[]");
        assert_eq!(build_review_queue_json("[]", 1200.0, 3), "[]");
        assert_eq!(
            build_review_queue_json(r#"[{"elo":1200.0}]"#, 1200.0, 0),
            "[]"
        );
    }
}
