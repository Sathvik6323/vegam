use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum FsrsState {
    New = 0,
    Learning = 1,
    Review = 2,
    Relearning = 3,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct FsrsCard {
    pub stability: f64,  // S
    pub difficulty: f64, // D (1..10)
    pub elapsed_days: f64,
    pub scheduled_days: f64,
    pub reps: u32,
    pub lapses: u32,
    pub state: FsrsState,
    pub last_review: i64, // unix days
}

impl Default for FsrsCard {
    fn default() -> Self {
        Self {
            stability: 0.0,
            difficulty: 0.0,
            elapsed_days: 0.0,
            scheduled_days: 0.0,
            reps: 0,
            lapses: 0,
            state: FsrsState::New,
            last_review: 0,
        }
    }
}

impl FsrsCard {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn is_due(&self, now_days: i64) -> bool {
        if self.state == FsrsState::New {
            return true;
        }
        now_days >= self.last_review + self.scheduled_days as i64
    }
}

// Default FSRS weights (FSRS-4.5-ish).
const W: [f64; 19] = [
    0.4, 0.6, 2.4, 5.8, 4.93, 0.94, 0.86, 0.01, 1.49, 0.14, 0.94, 2.18, 0.05, 0.34, 1.26, 0.29,
    2.61, 0.0, 0.0,
];

fn clamp(x: f64, lo: f64, hi: f64) -> f64 {
    if x < lo {
        lo
    } else if x > hi {
        hi
    } else {
        x
    }
}

fn init_stability(rating: u8) -> f64 {
    // rating 1..4
    let r = (rating as usize).saturating_sub(1).min(3);
    W[r].max(0.1)
}

fn init_difficulty(rating: u8) -> f64 {
    let r = rating as f64;
    clamp(W[4] - W[5] * (r - 3.0), 1.0, 10.0)
}

/// Review a card with a rating (1=Again,2=Hard,3=Good,4=Easy) at `now_days`.
/// Returns the updated card. Caller computes next due date from scheduled_days.
pub fn review(card: &FsrsCard, rating: u8, now_days: i64) -> FsrsCard {
    let r = rating.clamp(1, 4);
    let mut c = card.clone();

    if c.state == FsrsState::New {
        c.stability = init_stability(r);
        c.difficulty = init_difficulty(r);
        c.state = if r == 1 {
            FsrsState::Learning
        } else {
            FsrsState::Review
        };
        c.reps = 1;
        if r == 1 {
            c.lapses += 1;
        }
    } else {
        let elapsed = (now_days - c.last_review).max(0) as f64;
        c.elapsed_days = elapsed;
        let retrievability = (-elapsed / c.stability).exp().clamp(0.001, 1.0);

        // difficulty update
        let new_d = c.difficulty - W[6] * (r as f64 - 3.0);
        c.difficulty = clamp(new_d, 1.0, 10.0);

        // stability update
        let hard_penalty = if r == 2 { W[15] } else { 1.0 };
        let easy_bonus = if r == 4 { W[16] } else { 1.0 };
        let new_s = if r == 1 {
            // lapse
            W[11]
                * c.difficulty.powf(-W[12])
                * ((c.stability + 1.0).powf(W[13]) - 1.0)
                * (W[14] * (1.0 - retrievability)).exp().max(0.1)
        } else {
            c.stability
                * (1.0
                    + (W[8].exp()
                        * (11.0 - c.difficulty)
                        * c.stability.powf(-W[9])
                        * ((elapsed + 1.0).powf(W[10]) - 1.0)
                        * hard_penalty
                        * easy_bonus))
        };
        c.stability = new_s.max(0.1);
        c.reps += 1;
        if r == 1 {
            c.lapses += 1;
            c.state = FsrsState::Relearning;
        } else {
            c.state = FsrsState::Review;
        }
    }

    // schedule interval for target retention 0.9
    let interval = if c.stability <= 0.0 {
        1.0
    } else {
        // I = S * ln(0.9) / ln(R) approximated; use standard: round(S * factor)
        let factor = match r {
            1 => 0.0, // relearn soon
            2 => 1.2,
            3 => 1.0,
            4 => 1.3,
            _ => 1.0,
        };
        (c.stability * 0.5 * factor).max(1.0)
    };
    c.scheduled_days = if r == 1 { 1.0 } else { interval.max(1.0) };
    c.last_review = now_days;
    c.elapsed_days = 0.0;
    c
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn new_card_due() {
        let c = FsrsCard::new();
        assert!(c.is_due(0));
    }

    #[test]
    fn review_sets_stability() {
        let c = FsrsCard::new();
        let c2 = review(&c, 3, 0);
        assert!(c2.stability > 0.0);
        assert!(c2.scheduled_days >= 1.0);
    }

    #[test]
    fn easy_longer_than_hard() {
        let c = FsrsCard::new();
        let hard = review(&c, 2, 0);
        let easy = review(&c, 4, 0);
        // both from new; compare scheduled days
        assert!(easy.scheduled_days >= hard.scheduled_days);
    }

    #[test]
    fn again_resets_to_short() {
        let c = FsrsCard::new();
        let good = review(&c, 3, 0);
        let again = review(&good, 1, 1);
        assert!(again.scheduled_days <= good.scheduled_days + 1.0);
    }
}
