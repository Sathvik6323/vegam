use crate::schema::*;
use std::collections::HashSet;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GradeResult {
    pub correct: bool,
}

pub fn grade_parsons(user_order: &[String], correct: &[String]) -> GradeResult {
    GradeResult {
        correct: user_order == correct,
    }
}

pub fn grade_spot_the_bug(tapped: &[u32], buggy: &[u32]) -> GradeResult {
    let a: HashSet<u32> = tapped.iter().copied().collect();
    let b: HashSet<u32> = buggy.iter().copied().collect();
    GradeResult { correct: a == b }
}

pub fn grade_output_blitz(chosen: usize, correct_index: usize) -> GradeResult {
    GradeResult {
        correct: chosen == correct_index,
    }
}

pub fn grade_fill_blank(user_blanks: &[String], correct_blanks: &[String]) -> GradeResult {
    GradeResult {
        correct: user_blanks == correct_blanks,
    }
}

pub fn grade_architecture_tradeoff(chosen: usize, correct_index: usize) -> GradeResult {
    GradeResult {
        correct: chosen == correct_index,
    }
}

/// Map correctness + response time to an FSRS rating (1=Again,2=Hard,3=Good,4=Easy).
pub fn fsrs_rating_from_result(correct: bool, elapsed_ms: u32, time_limit_sec: u32) -> u8 {
    if !correct {
        return 1;
    }
    if time_limit_sec == 0 {
        return 3;
    }
    let limit_ms = time_limit_sec * 1000;
    if elapsed_ms <= limit_ms / 4 {
        4
    } else if elapsed_ms <= limit_ms / 2 {
        3
    } else {
        2
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parsons_correct_order() {
        let correct = vec!["a".into(), "b".into()];
        assert!(grade_parsons(&["a".into(), "b".into()], &correct).correct);
        assert!(!grade_parsons(&["b".into(), "a".into()], &correct).correct);
    }

    #[test]
    fn spot_bug_set_equality() {
        assert!(grade_spot_the_bug(&[3, 7], &[7, 3]).correct);
        assert!(!grade_spot_the_bug(&[3], &[3, 7]).correct);
        assert!(!grade_spot_the_bug(&[3, 5], &[3, 7]).correct);
    }

    #[test]
    fn blitz_index() {
        assert!(grade_output_blitz(2, 2).correct);
        assert!(!grade_output_blitz(1, 2).correct);
    }

    #[test]
    fn fill_blank_order() {
        assert!(grade_fill_blank(&["x".into()], &["x".into()]).correct);
        assert!(!grade_fill_blank(&["y".into()], &["x".into()]).correct);
    }

    #[test]
    fn tradeoff_index() {
        assert!(grade_architecture_tradeoff(0, 0).correct);
        assert!(!grade_architecture_tradeoff(1, 0).correct);
    }

    #[test]
    fn fsrs_rating_mapping() {
        assert_eq!(fsrs_rating_from_result(false, 100, 20), 1);
        assert_eq!(fsrs_rating_from_result(true, 1000, 20), 4); // very fast
        assert_eq!(fsrs_rating_from_result(true, 8000, 20), 3); // fast
        assert_eq!(fsrs_rating_from_result(true, 15000, 20), 2); // slow
    }
}
