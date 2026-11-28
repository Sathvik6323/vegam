# Vyuha Architecture

## Data flow
1. Repo install: user pastes a URL (or loads bundled `/plugins/index.json`). Web fetches manifest (https, size-limited, 10s timeout), validates via Rust WASM `validate_manifest`, stores `RepoRecord` in IndexedDB.
2. Chapter install: for each `ChapterRef`, fetch chapter JSON, validate via `validate_chapter`, store as `ChapterRecord` (key `repo_id:chapter_id`) with cached JSON.
3. Play: web parses cached chapter JSON, renders exercises via `ExercisePlayer` components. On submit, grading calls Rust WASM (`grade_*`); FSRS rating via `fsrs_rating`; Elo via `elo_update`; scheduling via `fsrs_review`.
4. Progress stored under composite key `repo_id:chapter_id:exercise_id` in `cards` and `attempts` stores.

## IndexedDB schema
- `repos` (keyPath repo_id): RepoRecord
- `chapters` (keyPath key): ChapterRecord { key, repo_id, chapter_id, ... json }
- `cards` (keyPath key): CardRecord { key, repo_id, chapter_id, exercise_id, fsrs }
- `attempts` (autoIncrement id): AttemptRecord { key, repo_id, chapter_id, exercise_id, correct, elapsed_ms, rating, timestamp }
- `settings` (keyPath key): { key, value }
- `daily` (keyPath date): { date, ... }

## XP formula
base 10 * difficulty factor (elo/1000 clamped 0.8–2.0) * modifier multipliers (Blind Syntax 1.5x, Sudden Death 2.0x, Turbo Clock 1.4x). 0 if incorrect.

## Elo
Per-answer: expected = 1/(1+10^((item_elo-user_elo)/400)); new = user + K*(actual-expected), K=32, clamped 100–3000.

## Hearts
5 max, full reset daily, regen 1 per 10 min. Sudden Death reduces to 1.

## FSRS
Simplified FSRS; rating 1=Again,2=Hard,3=Good,4=Easy auto-mapped from correctness + speed.
