use serde::{Deserialize, Serialize};

// ---------- Security bounds ----------
pub const MAX_PROMPT: usize = 2000;
pub const MAX_CODE: usize = 10000;
pub const MAX_EXPLANATION: usize = 3000;
pub const MAX_SCENARIO: usize = 2000;
pub const MAX_REPO_ID: usize = 128;
pub const MAX_CHAPTERS: usize = 100;
pub const MAX_EXERCISES: usize = 100;
pub const MAX_LINES: usize = 30;
pub const MAX_OPTIONS: usize = 8;
pub const MAX_ARRAY_ITEMS: usize = 50;

pub const ALLOWED_LANGUAGES: &[&str] = &[
    "text",
    "python",
    "rust",
    "javascript",
    "typescript",
    "sql",
    "go",
    "java",
    "c",
    "cpp",
    "csharp",
    "bash",
    "html",
    "css",
    "json",
    "yaml",
    "markdown",
    "kotlin",
    "swift",
];

fn check_str(s: &str, field: &str, max: usize) -> Result<(), String> {
    if s.trim().is_empty() {
        return Err(format!("{} must not be empty", field));
    }
    if s.chars().count() > max {
        return Err(format!("{} exceeds {} chars", field, max));
    }
    Ok(())
}

fn check_lang(lang: &str) -> Result<(), String> {
    if !ALLOWED_LANGUAGES.contains(&lang) {
        return Err(format!("language '{}' not allowed", lang));
    }
    Ok(())
}

// ---------- Attribution ----------

pub const MAX_ATTRIBUTION_TITLE: usize = 200;
pub const MAX_ATTRIBUTION_AUTHORS: usize = 20;
pub const MAX_ATTRIBUTION_AUTHOR_LEN: usize = 100;
pub const MAX_ATTRIBUTION_URL: usize = 500;
pub const MAX_ATTRIBUTION_LICENSE: usize = 100;
pub const MAX_ADAPTED_FROM: usize = 20;

fn check_https_url(s: &str, field: &str, max: usize) -> Result<(), String> {
    check_str(s, field, max)?;
    if !s.trim().starts_with("https://") {
        return Err(format!("{} must start with https://", field));
    }
    Ok(())
}

fn check_authors(authors: &[String], field: &str) -> Result<(), String> {
    if authors.len() > MAX_ATTRIBUTION_AUTHORS {
        return Err(format!(
            "{} exceeds {} entries",
            field, MAX_ATTRIBUTION_AUTHORS
        ));
    }
    for a in authors {
        check_str(a, field, MAX_ATTRIBUTION_AUTHOR_LEN)?;
    }
    Ok(())
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Attribution {
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub authors: Vec<String>,
    #[serde(default)]
    pub source_url: Option<String>,
    #[serde(default)]
    pub license: Option<String>,
}

impl Attribution {
    pub fn validate(&self) -> Result<(), String> {
        if let Some(title) = &self.title {
            if title.chars().count() > MAX_ATTRIBUTION_TITLE {
                return Err(format!(
                    "attribution title exceeds {} chars",
                    MAX_ATTRIBUTION_TITLE
                ));
            }
        }
        check_authors(&self.authors, "attribution author")?;
        if let Some(url) = &self.source_url {
            check_https_url(url, "attribution source_url", MAX_ATTRIBUTION_URL)?;
        }
        if let Some(license) = &self.license {
            check_str(license, "attribution license", MAX_ATTRIBUTION_LICENSE)?;
        }
        Ok(())
    }
}

// ---------- Repository manifest ----------

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ChapterRef {
    pub id: String,
    pub title: String,
    pub category: String,
    pub difficulty: String,
    pub estimated_minutes: u32,
    pub version: String,
    pub path: String,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub concept_tag: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct RepoManifest {
    pub repo_id: String,
    pub name: String,
    pub author: String,
    pub version: String,
    pub description: String,
    pub chapters: Vec<ChapterRef>,
    #[serde(default)]
    pub authors: Vec<String>,
    #[serde(default)]
    pub license: Option<String>,
    #[serde(default)]
    pub repository: Option<String>,
    #[serde(default)]
    pub source_url: Option<String>,
    #[serde(default)]
    pub adapted_from: Vec<Attribution>,
}

impl RepoManifest {
    pub fn validate(&self) -> Result<(), String> {
        check_str(&self.repo_id, "repo_id", MAX_REPO_ID)?;
        check_str(&self.name, "name", 200)?;
        check_authors(&self.authors, "manifest author")?;
        if let Some(license) = &self.license {
            check_str(license, "manifest license", MAX_ATTRIBUTION_LICENSE)?;
        }
        if let Some(repo) = &self.repository {
            check_https_url(repo, "manifest repository", MAX_ATTRIBUTION_URL)?;
        }
        if let Some(url) = &self.source_url {
            check_https_url(url, "manifest source_url", MAX_ATTRIBUTION_URL)?;
        }
        if self.adapted_from.len() > MAX_ADAPTED_FROM {
            return Err(format!(
                "too many adapted_from entries (max {})",
                MAX_ADAPTED_FROM
            ));
        }
        for (i, a) in self.adapted_from.iter().enumerate() {
            a.validate()
                .map_err(|err| format!("adapted_from[{}]: {}", i, err))?;
        }
        if self.chapters.is_empty() {
            return Err("manifest must contain at least one chapter".into());
        }
        if self.chapters.len() > MAX_CHAPTERS {
            return Err(format!("too many chapters (max {})", MAX_CHAPTERS));
        }
        for c in &self.chapters {
            check_str(&c.id, "chapter id", 128)?;
            check_str(&c.title, "chapter title", 200)?;
            if c.path.trim().is_empty() {
                return Err(format!("chapter '{}' path must not be empty", c.id));
            }
            if c.tags.len() > MAX_ARRAY_ITEMS {
                return Err("too many tags".into());
            }
        }
        Ok(())
    }
}

// ---------- Chapter ----------

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ChapterMeta {
    pub id: String,
    pub title: String,
    pub category: String,
    pub difficulty: String,
    pub estimated_minutes: u32,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub concept_tag: Option<String>,
    #[serde(default)]
    pub attribution: Option<Attribution>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct LessonConcept {
    pub title: String,
    pub body: String,
    #[serde(default)]
    pub example: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Lesson {
    pub title: String,
    pub objective: String,
    pub concepts: Vec<LessonConcept>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct Chapter {
    pub meta: ChapterMeta,
    pub lesson: Lesson,
    pub exercises: Vec<Exercise>,
}

impl Chapter {
    pub fn validate(&self) -> Result<(), String> {
        check_str(&self.meta.id, "chapter meta.id", 128)?;
        check_str(&self.meta.title, "chapter title", 200)?;
        if let Some(attr) = &self.meta.attribution {
            attr.validate()
                .map_err(|err| format!("chapter meta.attribution: {}", err))?;
        }
        check_str(&self.lesson.title, "lesson title", 200)?;
        check_str(&self.lesson.objective, "lesson objective", MAX_PROMPT)?;
        if self.lesson.concepts.is_empty() || self.lesson.concepts.len() > 10 {
            return Err("lesson concepts must have 1-10 entries".into());
        }
        for c in &self.lesson.concepts {
            check_str(&c.title, "concept title", 200)?;
            check_str(&c.body, "concept body", MAX_PROMPT)?;
            if let Some(ex) = &c.example {
                if !ex.trim().is_empty() {
                    check_str(ex, "concept example", MAX_CODE)?;
                }
            }
        }
        if self.exercises.is_empty() {
            return Err("chapter must contain at least one exercise".into());
        }
        if self.exercises.len() > MAX_EXERCISES {
            return Err(format!("too many exercises (max {})", MAX_EXERCISES));
        }
        for (i, e) in self.exercises.iter().enumerate() {
            e.validate()
                .map_err(|err| format!("exercise[{}]: {}", i, err))?;
        }
        Ok(())
    }
}

// ---------- Exercises (tagged enum) ----------

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(tag = "pattern", deny_unknown_fields)]
pub enum Exercise {
    #[serde(rename = "parsons_order")]
    ParsonsOrder(ParsonsOrder),
    #[serde(rename = "spot_the_bug")]
    SpotTheBug(SpotTheBug),
    #[serde(rename = "output_blitz")]
    OutputBlitz(OutputBlitz),
    #[serde(rename = "fill_blank")]
    FillBlank(FillBlank),
    #[serde(rename = "architecture_tradeoff")]
    ArchitectureTradeoff(ArchitectureTradeoff),
}

impl Exercise {
    pub fn id(&self) -> &str {
        match self {
            Exercise::ParsonsOrder(e) => &e.id,
            Exercise::SpotTheBug(e) => &e.id,
            Exercise::OutputBlitz(e) => &e.id,
            Exercise::FillBlank(e) => &e.id,
            Exercise::ArchitectureTradeoff(e) => &e.id,
        }
    }
    pub fn elo(&self) -> u32 {
        match self {
            Exercise::ParsonsOrder(e) => e.elo,
            Exercise::SpotTheBug(e) => e.elo,
            Exercise::OutputBlitz(e) => e.elo,
            Exercise::FillBlank(e) => e.elo,
            Exercise::ArchitectureTradeoff(e) => e.elo,
        }
    }
    pub fn time_limit_sec(&self) -> u32 {
        match self {
            Exercise::ParsonsOrder(e) => e.time_limit_sec,
            Exercise::SpotTheBug(e) => e.time_limit_sec,
            Exercise::OutputBlitz(e) => e.time_limit_sec,
            Exercise::FillBlank(e) => e.time_limit_sec,
            Exercise::ArchitectureTradeoff(e) => e.time_limit_sec,
        }
    }
    pub fn tags(&self) -> &[String] {
        match self {
            Exercise::ParsonsOrder(e) => &e.tags,
            Exercise::SpotTheBug(e) => &e.tags,
            Exercise::OutputBlitz(e) => &e.tags,
            Exercise::FillBlank(e) => &e.tags,
            Exercise::ArchitectureTradeoff(e) => &e.tags,
        }
    }
    pub fn concept_tag(&self) -> Option<&str> {
        match self {
            Exercise::ParsonsOrder(e) => e.concept_tag.as_deref(),
            Exercise::SpotTheBug(e) => e.concept_tag.as_deref(),
            Exercise::OutputBlitz(e) => e.concept_tag.as_deref(),
            Exercise::FillBlank(e) => e.concept_tag.as_deref(),
            Exercise::ArchitectureTradeoff(e) => e.concept_tag.as_deref(),
        }
    }
    pub fn validate(&self) -> Result<(), String> {
        match self {
            Exercise::ParsonsOrder(e) => e.validate(),
            Exercise::SpotTheBug(e) => e.validate(),
            Exercise::OutputBlitz(e) => e.validate(),
            Exercise::FillBlank(e) => e.validate(),
            Exercise::ArchitectureTradeoff(e) => e.validate(),
        }
    }
}

// ---------- Pattern structs ----------

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct ParsonsOrder {
    pub id: String,
    pub prompt: String,
    pub language: String,
    pub lines: Vec<String>,
    #[serde(default)]
    pub distractors: Vec<String>,
    pub time_limit_sec: u32,
    pub elo: u32,
    pub explanation: String,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub concept_tag: Option<String>,
    #[serde(default)]
    pub attribution: Option<Attribution>,
}
impl ParsonsOrder {
    pub fn validate(&self) -> Result<(), String> {
        check_str(&self.id, "id", 128)?;
        check_str(&self.prompt, "prompt", MAX_PROMPT)?;
        check_lang(&self.language)?;
        if self.lines.is_empty() || self.lines.len() > MAX_LINES {
            return Err("lines count invalid".into());
        }
        for l in &self.lines {
            check_str(l, "line", 500)?;
        }
        if self.distractors.len() > MAX_LINES {
            return Err("too many distractors".into());
        }
        for l in &self.distractors {
            check_str(l, "distractor", 500)?;
        }
        check_str(&self.explanation, "explanation", MAX_EXPLANATION)?;
        if self.tags.len() > MAX_ARRAY_ITEMS {
            return Err("too many tags".into());
        }
        if let Some(attr) = &self.attribution {
            attr.validate()?;
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct SpotTheBug {
    pub id: String,
    pub prompt: String,
    pub language: String,
    pub code: String,
    pub buggy_line_numbers: Vec<u32>,
    pub time_limit_sec: u32,
    pub elo: u32,
    pub explanation: String,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub concept_tag: Option<String>,
    #[serde(default)]
    pub attribution: Option<Attribution>,
}
impl SpotTheBug {
    pub fn validate(&self) -> Result<(), String> {
        check_str(&self.id, "id", 128)?;
        check_str(&self.prompt, "prompt", MAX_PROMPT)?;
        check_lang(&self.language)?;
        check_str(&self.code, "code", MAX_CODE)?;
        if self.buggy_line_numbers.is_empty() || self.buggy_line_numbers.len() > MAX_LINES {
            return Err("buggy_line_numbers count invalid".into());
        }
        check_str(&self.explanation, "explanation", MAX_EXPLANATION)?;
        if self.tags.len() > MAX_ARRAY_ITEMS {
            return Err("too many tags".into());
        }
        if let Some(attr) = &self.attribution {
            attr.validate()?;
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct OutputBlitz {
    pub id: String,
    pub prompt: String,
    pub language: String,
    pub code: String,
    pub options: Vec<String>,
    pub correct_index: usize,
    #[serde(default = "default_blitz_time")]
    pub time_limit_sec: u32,
    pub elo: u32,
    pub explanation: String,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub concept_tag: Option<String>,
    #[serde(default)]
    pub attribution: Option<Attribution>,
}
fn default_blitz_time() -> u32 {
    20
}
impl OutputBlitz {
    pub fn validate(&self) -> Result<(), String> {
        check_str(&self.id, "id", 128)?;
        check_str(&self.prompt, "prompt", MAX_PROMPT)?;
        check_lang(&self.language)?;
        if !self.code.is_empty() {
            check_str(&self.code, "code", MAX_CODE)?;
        }
        if self.options.len() < 2 || self.options.len() > 4 {
            return Err("options must have 2-4 entries".into());
        }
        for o in &self.options {
            check_str(o, "option", 500)?;
        }
        if self.correct_index >= self.options.len() {
            return Err("correct_index out of range".into());
        }
        check_str(&self.explanation, "explanation", MAX_EXPLANATION)?;
        if self.tags.len() > MAX_ARRAY_ITEMS {
            return Err("too many tags".into());
        }
        if let Some(attr) = &self.attribution {
            attr.validate()?;
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct FillBlank {
    pub id: String,
    pub prompt: String,
    pub language: String,
    pub template: String,
    pub blanks: Vec<String>,
    #[serde(default)]
    pub decoys: Vec<String>,
    pub time_limit_sec: u32,
    pub elo: u32,
    pub explanation: String,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub concept_tag: Option<String>,
    #[serde(default)]
    pub attribution: Option<Attribution>,
}
impl FillBlank {
    pub fn validate(&self) -> Result<(), String> {
        check_str(&self.id, "id", 128)?;
        check_str(&self.prompt, "prompt", MAX_PROMPT)?;
        check_lang(&self.language)?;
        check_str(&self.template, "template", MAX_CODE)?;
        if self.blanks.is_empty() || self.blanks.len() > MAX_LINES {
            return Err("blanks count invalid".into());
        }
        for b in &self.blanks {
            check_str(b, "blank", 200)?;
        }
        if self.decoys.len() > MAX_ARRAY_ITEMS {
            return Err("too many decoys".into());
        }
        for d in &self.decoys {
            check_str(d, "decoy", 200)?;
        }
        check_str(&self.explanation, "explanation", MAX_EXPLANATION)?;
        if self.tags.len() > MAX_ARRAY_ITEMS {
            return Err("too many tags".into());
        }
        if let Some(attr) = &self.attribution {
            attr.validate()?;
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct TradeoffOption {
    pub label: String,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct ArchitectureTradeoff {
    pub id: String,
    pub scenario: String,
    pub constraints: Vec<String>,
    pub options: Vec<TradeoffOption>,
    pub correct_index: usize,
    pub time_limit_sec: u32,
    pub elo: u32,
    pub explanation: String,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub concept_tag: Option<String>,
    #[serde(default)]
    pub attribution: Option<Attribution>,
}
impl ArchitectureTradeoff {
    pub fn validate(&self) -> Result<(), String> {
        check_str(&self.id, "id", 128)?;
        check_str(&self.scenario, "scenario", MAX_SCENARIO)?;
        if self.constraints.len() < 2 || self.constraints.len() > 3 {
            return Err("constraints must have 2-3 entries".into());
        }
        for c in &self.constraints {
            check_str(c, "constraint", 100)?;
        }
        if self.options.len() < 2 || self.options.len() > MAX_OPTIONS {
            return Err("options count invalid".into());
        }
        for o in &self.options {
            check_str(&o.label, "option label", 100)?;
            check_str(&o.detail, "option detail", 1000)?;
        }
        if self.correct_index >= self.options.len() {
            return Err("correct_index out of range".into());
        }
        check_str(&self.explanation, "explanation", MAX_EXPLANATION)?;
        if self.tags.len() > MAX_ARRAY_ITEMS {
            return Err("too many tags".into());
        }
        if let Some(attr) = &self.attribution {
            attr.validate()?;
        }
        Ok(())
    }
}
#[cfg(test)]
mod tests {
    use super::*;

    const EX: &str = r#"{
        "id":"o1","pattern":"output_blitz","prompt":"Output?","language":"python",
        "code":"print(1)","options":["1","2"],"correct_index":0,"time_limit_sec":20,
        "elo":1000,"explanation":"1"
    }"#;

    #[test]
    fn chapter_requires_lesson() {
        let json = format!(
            r#"{{"meta":{{"id":"c","title":"C","category":"X","difficulty":"Beginner","estimated_minutes":5}},"exercises":[{}]}}"#,
            EX
        );
        assert!(serde_json::from_str::<Chapter>(&json).is_err());
    }

    #[test]
    fn chapter_with_lesson_and_exercise_validates() {
        let json = format!(
            r#"{{"meta":{{"id":"c","title":"C","category":"X","difficulty":"Beginner","estimated_minutes":5}},"lesson":{{"title":"Learn","objective":"Understand","concepts":[{{"title":"T","body":"B"}}]}},"exercises":[{}]}}"#,
            EX
        );
        let ch: Chapter = serde_json::from_str(&json).unwrap();
        assert!(ch.validate().is_ok());
    }

    // ---------- Attribution tests ----------

    const LEGACY_MANIFEST: &str = r#"{
        "repo_id":"demo","name":"Demo","author":"Ada","version":"1.0.0",
        "description":"Legacy pack",
        "chapters":[{"id":"c1","title":"Chapter 1","category":"Basics",
            "difficulty":"Beginner","estimated_minutes":10,"version":"1.0.0",
            "path":"c1.json"}]
    }"#;

    fn chapter_json(meta_extra: &str, exercise_extra: &str) -> String {
        format!(
            r#"{{"meta":{{"id":"c","title":"C","category":"X","difficulty":"Beginner","estimated_minutes":5{}}},"lesson":{{"title":"Learn","objective":"Understand","concepts":[{{"title":"T","body":"B"}}]}},"exercises":[{}]}}"#,
            meta_extra, exercise_extra
        )
    }

    fn exercise_json(extra: &str) -> String {
        format!(
            r#"{{"id":"o1","pattern":"output_blitz","prompt":"Output?","language":"python","code":"print(1)","options":["1","2"],"correct_index":0,"time_limit_sec":20,"elo":1000,"explanation":"1"{}}}"#,
            extra
        )
    }

    #[test]
    fn legacy_manifest_without_attribution_validates() {
        let m: RepoManifest = serde_json::from_str(LEGACY_MANIFEST).unwrap();
        assert!(m.validate().is_ok());
        assert!(m.authors.is_empty());
        assert!(m.license.is_none());
        assert!(m.repository.is_none());
        assert!(m.source_url.is_none());
        assert!(m.adapted_from.is_empty());
    }

    #[test]
    fn legacy_chapter_without_attribution_validates() {
        let ch: Chapter = serde_json::from_str(&chapter_json("", EX)).unwrap();
        assert!(ch.meta.attribution.is_none());
        assert!(ch.validate().is_ok());
    }

    #[test]
    fn manifest_with_full_attribution_validates() {
        let json = r#"{
            "repo_id":"demo","name":"Demo","author":"Ada","version":"1.0.0",
            "description":"Adapted pack",
            "authors":["Ada Lovelace","Grace Hopper"],
            "license":"CC-BY-SA-4.0",
            "repository":"https://github.com/example/demo",
            "source_url":"https://example.com/source",
            "adapted_from":[{"title":"Original","authors":["Someone"],
                "source_url":"https://example.com/original","license":"MIT"}],
            "chapters":[{"id":"c1","title":"Chapter 1","category":"Basics",
                "difficulty":"Beginner","estimated_minutes":10,"version":"1.0.0",
                "path":"c1.json"}]
        }"#;
        let m: RepoManifest = serde_json::from_str(json).unwrap();
        assert_eq!(m.authors.len(), 2);
        assert_eq!(m.adapted_from.len(), 1);
        assert!(m.validate().is_ok());
    }

    #[test]
    fn chapter_and_exercise_attribution_validates() {
        let meta_extra = r#",
            "attribution":{"title":"Chapter source","authors":["Ada"],
                "source_url":"https://example.com/chapter","license":"CC-BY-4.0"}"#;
        let ex = exercise_json(
            r#",
            "attribution":{"title":"Exercise source","authors":["Grace"],
                "source_url":"https://example.com/ex","license":"MIT"}"#,
        );
        let ch: Chapter = serde_json::from_str(&chapter_json(meta_extra, &ex)).unwrap();
        assert!(ch.meta.attribution.is_some());
        assert!(ch.validate().is_ok());

        let ex_json = exercise_json(
            r#",
            "attribution":{"title":"Exercise source","authors":["Grace"],
                "source_url":"https://example.com/ex","license":"MIT"}"#,
        );
        let exercise: Exercise = serde_json::from_str(&ex_json).unwrap();
        assert!(exercise.validate().is_ok());
    }

    #[test]
    fn empty_attribution_object_is_structurally_allowed() {
        let ch: Chapter = serde_json::from_str(&chapter_json(r#","attribution":{}"#, EX)).unwrap();
        assert_eq!(
            ch.meta.attribution,
            Some(Attribution {
                title: None,
                authors: Vec::new(),
                source_url: None,
                license: None,
            })
        );
        assert!(ch.validate().is_ok());
    }

    #[test]
    fn attribution_rejects_non_https_url() {
        let ex = exercise_json(r#","attribution":{"source_url":"http://example.com/x"}"#);
        let exercise: Exercise = serde_json::from_str(&ex).unwrap();
        let err = exercise.validate().unwrap_err();
        assert!(err.contains("https://"), "unexpected error: {}", err);
    }

    #[test]
    fn attribution_rejects_too_many_authors() {
        let authors: Vec<String> = (0..21).map(|i| format!("\"author{}\"", i)).collect();
        let ex = exercise_json(&format!(
            r#","attribution":{{"authors":[{}]}}"#,
            authors.join(",")
        ));
        let exercise: Exercise = serde_json::from_str(&ex).unwrap();
        let err = exercise.validate().unwrap_err();
        assert!(err.contains("exceeds"), "unexpected error: {}", err);
    }

    #[test]
    fn attribution_rejects_unknown_field() {
        let ex = exercise_json(r#","attribution":{"unexpected":"x"}"#);
        let result: Result<Exercise, _> = serde_json::from_str(&ex);
        assert!(result.is_err());
    }

    #[test]
    fn manifest_rejects_bad_attribution_url() {
        let json = r#"{
            "repo_id":"demo","name":"Demo","author":"Ada","version":"1.0.0",
            "description":"Adapted pack",
            "source_url":"http://insecure.example.com",
            "chapters":[{"id":"c1","title":"Chapter 1","category":"Basics",
                "difficulty":"Beginner","estimated_minutes":10,"version":"1.0.0",
                "path":"c1.json"}]
        }"#;
        let m: RepoManifest = serde_json::from_str(json).unwrap();
        assert!(m.validate().is_err());
    }

    #[test]
    fn manifest_rejects_too_many_adapted_from() {
        let entries = vec![r#"{"source_url":"https://example.com/a"}"#; 21].join(",");
        let json = format!(
            r#"{{"repo_id":"demo","name":"Demo","author":"Ada","version":"1.0.0",
            "description":"Adapted pack","adapted_from":[{}],
            "chapters":[{{"id":"c1","title":"Chapter 1","category":"Basics",
                "difficulty":"Beginner","estimated_minutes":10,"version":"1.0.0",
                "path":"c1.json"}}]}}"#,
            entries
        );
        let m: RepoManifest = serde_json::from_str(&json).unwrap();
        assert!(m.validate().is_err());
    }

    #[test]
    fn manifest_rejects_invalid_adapted_from_entry() {
        let json = r#"{
            "repo_id":"demo","name":"Demo","author":"Ada","version":"1.0.0",
            "description":"Adapted pack",
            "adapted_from":[{"source_url":"ftp://example.com/a"}],
            "chapters":[{"id":"c1","title":"Chapter 1","category":"Basics",
                "difficulty":"Beginner","estimated_minutes":10,"version":"1.0.0",
                "path":"c1.json"}]
        }"#;
        let m: RepoManifest = serde_json::from_str(json).unwrap();
        assert!(m.validate().is_err());
    }
}
