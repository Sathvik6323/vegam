/// Elo rating helpers. Per-answer update of the user's rating given an item's difficulty rating.

pub fn expected_score(user_elo: f64, item_elo: f64) -> f64 {
    1.0 / (1.0 + 10.0_f64.powf((item_elo - user_elo) / 400.0))
}

pub fn update_user_elo(user_elo: f64, item_elo: f64, correct: bool, k: f64) -> f64 {
    let actual = if correct { 1.0 } else { 0.0 };
    let expected = expected_score(user_elo, item_elo);
    let new = user_elo + k * (actual - expected);
    new.clamp(100.0, 3000.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn win_increases_rating() {
        let r = update_user_elo(1200.0, 1200.0, true, 32.0);
        assert!(r > 1200.0);
    }

    #[test]
    fn loss_decreases_rating() {
        let r = update_user_elo(1200.0, 1200.0, false, 32.0);
        assert!(r < 1200.0);
    }

    #[test]
    fn beating_stronger_gives_more() {
        let r_strong = update_user_elo(1200.0, 1600.0, true, 32.0);
        let r_weak = update_user_elo(1200.0, 800.0, true, 32.0);
        assert!(r_strong - 1200.0 > r_weak - 1200.0);
    }

    #[test]
    fn clamped() {
        let r = update_user_elo(100.0, 3000.0, false, 32.0);
        assert!(r >= 100.0);
    }
}
