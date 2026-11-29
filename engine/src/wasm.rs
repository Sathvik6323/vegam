use crate::fsrs::FsrsCard;
use crate::schema::*;
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn validate_manifest(json: &str) -> Result<(), JsValue> {
    let m: RepoManifest =
        serde_json::from_str(json).map_err(|e| JsValue::from_str(&e.to_string()))?;
    m.validate().map_err(|e| JsValue::from_str(&e))
}

#[wasm_bindgen]
pub fn validate_chapter(json: &str) -> Result<(), JsValue> {
    let c: Chapter = serde_json::from_str(json).map_err(|e| JsValue::from_str(&e.to_string()))?;
    c.validate().map_err(|e| JsValue::from_str(&e))
}

#[wasm_bindgen]
pub fn grade_parsons_json(user: &str, correct: &str) -> bool {
    let u: Vec<String> = serde_json::from_str(user).unwrap_or_default();
    let c: Vec<String> = serde_json::from_str(correct).unwrap_or_default();
    crate::grading::grade_parsons(&u, &c).correct
}

#[wasm_bindgen]
pub fn grade_spot_bug(tapped_json: &str, buggy_json: &str) -> bool {
    let t: Vec<u32> = serde_json::from_str(tapped_json).unwrap_or_default();
    let b: Vec<u32> = serde_json::from_str(buggy_json).unwrap_or_default();
    crate::grading::grade_spot_the_bug(&t, &b).correct
}

#[wasm_bindgen]
pub fn grade_output_blitz(chosen: usize, correct_index: usize) -> bool {
    crate::grading::grade_output_blitz(chosen, correct_index).correct
}

#[wasm_bindgen]
pub fn grade_fill_blank(user_json: &str, correct_json: &str) -> bool {
    let u: Vec<String> = serde_json::from_str(user_json).unwrap_or_default();
    let c: Vec<String> = serde_json::from_str(correct_json).unwrap_or_default();
    crate::grading::grade_fill_blank(&u, &c).correct
}

#[wasm_bindgen]
pub fn grade_tradeoff(chosen: usize, correct_index: usize) -> bool {
    crate::grading::grade_architecture_tradeoff(chosen, correct_index).correct
}

#[wasm_bindgen]
pub fn fsrs_rating(correct: bool, elapsed_ms: u32, time_limit_sec: u32) -> u8 {
    crate::grading::fsrs_rating_from_result(correct, elapsed_ms, time_limit_sec)
}

#[wasm_bindgen]
pub fn fsrs_review(card_json: &str, rating: u8, now_days: i64) -> String {
    let card: FsrsCard = serde_json::from_str(card_json).unwrap_or_default();
    let new = crate::fsrs::review(&card, rating, now_days);
    serde_json::to_string(&new).unwrap_or_else(|_| "{}".into())
}

#[wasm_bindgen]
pub fn elo_update(user_elo: f64, item_elo: f64, correct: bool, k: f64) -> f64 {
    crate::elo::update_user_elo(user_elo, item_elo, correct, k)
}

#[wasm_bindgen]
pub fn daily_seed(date: &str) -> u64 {
    crate::seeded::seed_from_date(date)
}

#[wasm_bindgen]
pub fn select_daily_json(items_json: &str, date: &str, count: usize) -> String {
    let items: Vec<String> = serde_json::from_str(items_json).unwrap_or_default();
    let res = crate::seeded::select_daily(&items, date, count);
    serde_json::to_string(&res).unwrap_or_else(|_| "[]".into())
}

/// Adaptive review queue: parses `[{ "elo": …, "concept_tag": … }]` and returns
/// the selected input indices as a JSON array of numbers. Parse errors yield `[]`.
#[wasm_bindgen]
pub fn build_review_queue_json(items_json: &str, user_elo: f64, count: usize) -> String {
    crate::session::build_review_queue_json(items_json, user_elo, count)
}
