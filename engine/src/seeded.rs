use rand::prelude::*;
use rand::rngs::StdRng;

/// Deterministic u64 seed from a date string (YYYY-MM-DD).
pub fn seed_from_date(date: &str) -> u64 {
    // FNV-1a 64-bit
    let mut hash: u64 = 0xcbf29ce484222325;
    for b in date.bytes() {
        hash ^= b as u64;
        hash = hash.wrapping_mul(0x100000001b3);
    }
    hash
}

/// Deterministically select `count` items from `items` using the date seed.
pub fn select_daily(items: &[String], date: &str, count: usize) -> Vec<String> {
    if items.is_empty() || count == 0 {
        return vec![];
    }
    let seed = seed_from_date(date);
    let mut rng = StdRng::seed_from_u64(seed);
    let mut shuffled: Vec<String> = items.to_vec();
    shuffled.shuffle(&mut rng);
    let n = count.min(shuffled.len());
    shuffled.truncate(n);
    shuffled
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deterministic_same_date() {
        let items: Vec<String> = (0..20).map(|i| format!("e{}", i)).collect();
        let a = select_daily(&items, "2026-11-28", 5);
        let b = select_daily(&items, "2026-11-28", 5);
        assert_eq!(a, b);
    }

    #[test]
    fn different_dates_differ() {
        let items: Vec<String> = (0..20).map(|i| format!("e{}", i)).collect();
        let a = select_daily(&items, "2026-11-28", 5);
        let b = select_daily(&items, "2026-11-29", 5);
        assert_ne!(a, b);
    }

    #[test]
    fn returns_count() {
        let items: Vec<String> = (0..20).map(|i| format!("e{}", i)).collect();
        assert_eq!(select_daily(&items, "2026-11-28", 5).len(), 5);
    }

    #[test]
    fn seed_stable() {
        assert_eq!(seed_from_date("2026-11-28"), seed_from_date("2026-11-28"));
    }
}
