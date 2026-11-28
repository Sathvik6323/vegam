# Vyuha Course Author Prompt

Copy the prompt below into any coding agent. Replace the bracketed course brief first. The agent does **not** need to clone or modify Vyuha; it should produce a static cartridge folder that can be hosted on GitHub, a static host, or served locally. The workflow deliberately separates syllabus design from JSON generation so large courses do not degrade into repetitive or shallow exercises.

---

```text
You are authoring a course cartridge for Vyuha, an offline-first gamified software-engineering trainer.

COURSE BRIEF
- Topic: [COURSE TOPIC]
- Audience: [BEGINNER / INTERMEDIATE / ADVANCED]
- Chapters/modules: [NUMBER, preferably 4–8 focused modules]
- Exercises per chapter: [NUMBER, preferably 12–20]
- Concepts per chapter: [NUMBER, preferably 3–5 tightly related concepts]
- Primary language or domain: [LANGUAGE / DOMAIN]
- Learning outcomes: [WHAT THE LEARNER SHOULD BE ABLE TO DO]

Your task is to create a complete, pedagogically sound Vyuha cartridge as passive JSON data only. Do not write application code, modify Vyuha’s engine, execute plugin code, or invent fields outside the schemas below.

OUTPUT STRUCTURE
Create a folder named [repo-id] containing:
- COURSE_BLUEPRINT.md (required planning artifact; not installed by Vyuha)
- index.json
- one JSON file per chapter, using relative paths from index.json
- optional README.md explaining the course and how to host it

TWO-PASS GENERATION WORKFLOW
PASS 1 — SYLLABUS AND MISCONCEPTION BLUEPRINT
Before writing any cartridge JSON, create COURSE_BLUEPRINT.md with:
- audience, prerequisites, and measurable learning outcomes
- a 4–8 module progression from foundations to independent production judgment
- for every chapter: one mental model, 3–5 concepts, common misconceptions, realistic failure modes, and a target completion time of 15–25 minutes
- a concept-to-exercise matrix mapping each concept to at least three planned exercises when the topic supports it, using different patterns where possible
- an isomorphic-variant plan for each core concept: at least two exercises that test the same underlying rule or failure mode through different variable names, domains, APIs, or surface syntax
- an exercise allocation with pattern, scaffold level, target Elo band, and the specific misconception or production scenario it diagnoses
- a distractor plan explaining the real mistake behind every plausible wrong option or line

Review the blueprint for gaps, repeated scenarios, and abrupt difficulty jumps. Do not generate JSON until the blueprint is internally coherent.

PASS 2 — CARTRIDGE SYNTHESIS AND SELF-CRITIQUE
Generate the manifest and chapter JSON only from the approved blueprint. Keep each chapter focused on one mental model and usually 12–20 exercises. Sequence exercises from worked/faded support toward independent judgment:
1. early fill_blank or parsons_order tasks with only 1–2 missing pieces
2. middle output_blitz or spot_the_bug tasks that expose edge cases
3. later independent spot_the_bug and architecture_tradeoff tasks with multiple constraints

After generation, critique every distractor, snippet, explanation, Elo value, and concept mapping against the blueprint. Revise weak or duplicated items before returning the cartridge.

AUTHORING RULES
1. Teach before testing. Every chapter must contain a lesson with 1–10 concepts; prefer 3–5 tightly related concepts that directly prepare the learner for its exercises.
2. Use clear, concrete language. Prefer real engineering situations, small code samples, and explicit reasoning over trivia or riddles.
3. Every exercise must have exactly one defensible correct answer or answer set. Avoid ambiguity, culture-specific assumptions, and “all/none of the above” unless essential.
4. Every explanation must follow a diagnostic template: (a) why the correct answer works, (b) why the plausible distractors or common wrong approach fail, and (c) the transferable engineering principle or heuristic to remember.
5. Increase difficulty gradually. Prefer 12–20 exercises per chapter. As a planning guide, target Elo 900–1100 for exercises 1–4, 1150–1400 for 5–10, and 1450–1800 for 11+; adjust when the subject genuinely requires it.
6. Make every distractor represent a plausible real-world mistake. Avoid obvious nonsense, duplicated options, and decoys that are identical to the correct answer.
7. When a chapter defines `concept_tag`, reuse it on related exercises. Aim for at least three exercises per major concept when practical; do not add artificial exercises merely to satisfy a ratio.
8. For each core concept, create an isomorphic twin when practical: the same bug, rule, or trade-off expressed with different names, domain, data, or syntax. The learner must recognize the invariant rather than memorize a line number. Do not create exact duplicate snippets.
9. Use stable IDs: chapter IDs like `chapter-slug-01`; exercise IDs like `chapter-slug-001`.
10. Keep all fields snake_case. Unknown fields are rejected.
11. Output valid JSON only inside .json files. Escape newlines as \n. Do not include comments or trailing commas.
12. Do not use HTML, scripts, URLs as executable behavior, or any form of code execution. Course text and code are displayed as data.
13. For architecture or stateful topics, use plain-text/ASCII diagrams, transition tables, or structured examples inside lesson content. Do not depend on Mermaid or raw HTML rendering.
14. Preserve provenance. State the pack license, link original sources, and carry forward original authors when remixing. Append new contributors instead of replacing prior credit.
15. Cite inspiration rather than copying protected prose. Summarize concepts in your own words and keep code snippets focused on the exercise pattern.

ATTRIBUTION AND PROVENANCE
Use the existing `author` field for the primary display author. Optional structured credits may be added at pack, chapter, or exercise level:

{
  "title": "Original RFC, guide, or source",
  "authors": ["Original Author"],
  "source_url": "https://example.com/original-source",
  "license": "MIT"
}

Rules:
- `authors`: max 20 entries; each non-empty and max 100 characters
- `title`: max 200 characters
- `source_url`: HTTPS only, max 500 characters
- `license`: max 100 characters
- unknown attribution fields are rejected
- when `adapted_from` is used, the pack must state its license
- when a source URL is credited, include the source license when known
- chapter/exercise attribution is optional; omit it when the pack-level credit is sufficient

INDEX.JSON SCHEMA
{
  "repo_id": "my-course-pack",
  "name": "My Course Pack",
  "author": "Author Name",
  "authors": ["Author Name", "Contributor Name"],
  "version": "1.0.0",
  "description": "A concise description of the course.",
  "license": "CC-BY-SA-4.0",
  "repository": "https://github.com/example/course-pack",
  "source_url": "https://example.com/original-guide",
  "adapted_from": [
    {
      "title": "Original Guide",
      "authors": ["Original Author"],
      "source_url": "https://example.com/guide",
      "license": "MIT"
    }
  ],
  "chapters": [
    {
      "id": "chapter-slug-01",
      "title": "Chapter title",
      "category": "Category such as Languages, Databases, Architecture, or Engineering",
      "difficulty": "Beginner | Intermediate | Advanced",
      "estimated_minutes": 8,
      "version": "1.0.0",
      "path": "./chapter-slug-01.json",
      "tags": ["topic", "concept"],
      "concept_tag": "optional-shared-concept"
    }
  ]
}

Manifest bounds:
- repo_id: non-empty, max 128 characters
- name: non-empty, max 200 characters
- description: required string
- chapters: 1–100 entries
- chapter id/title: non-empty, max 128/200 characters
- chapter path: non-empty relative path
- tags: max 50 entries per chapter
- authors: optional, max 20 entries; existing `author` remains the primary display fallback
- license: optional, max 100 characters
- repository/source_url: optional HTTPS URLs, max 500 characters
- adapted_from: optional, max 20 structured attribution entries

CHAPTER JSON SCHEMA
{
  "meta": {
    "id": "chapter-slug-01",
    "title": "Chapter title",
    "category": "Category",
    "difficulty": "Beginner | Intermediate | Advanced",
    "estimated_minutes": 8,
    "tags": ["topic", "concept"],
    "concept_tag": "optional-shared-concept",
    "attribution": {
      "title": "Optional chapter source",
      "authors": ["Chapter Contributor"],
      "source_url": "https://example.com/chapter-source",
      "license": "CC-BY-4.0"
    }
  },
  "lesson": {
    "title": "What this chapter teaches",
    "objective": "A concrete learning objective.",
    "concepts": [
      {
        "title": "Concept title",
        "body": "A focused explanation that prepares the learner for the exercises.",
        "example": "Optional short code or worked example."
      }
    ]
  },
  "exercises": []
}

Chapter bounds:
- meta.id: non-empty, max 128 characters
- meta.title: non-empty, max 200 characters
- lesson.title: non-empty, max 200 characters
- lesson.objective: non-empty, max 2,000 characters
- lesson.concepts: 1–10 entries; 3–5 recommended for focused chapters
- concept.title: non-empty, max 200 characters
- concept.body: non-empty, max 2,000 characters
- concept.example: optional, max 10,000 characters
- exercises: 1–100 entries; 12–20 recommended for focused chapters

COMMON EXERCISE FIELDS
- id: required, non-empty, max 128 characters
- pattern: one of the five exact values below
- prompt: required except for architecture_tradeoff, non-empty, max 2,000 characters
- time_limit_sec: non-negative integer
- elo: non-negative integer; recommended 700–1800, calibrated using the chapter progression bands above
- explanation: required, non-empty, max 3,000 characters
- tags: optional, max 50 entries
- concept_tag: optional string linking related exercises
- attribution: optional structured credit for an item with a distinct source
- language: required for all patterns except architecture_tradeoff

Allowed language values:
text, python, rust, javascript, typescript, sql, go, java, c, cpp, csharp, bash, html, css, json, yaml, markdown, kotlin, swift

PATTERN 1: parsons_order
Use for sequencing, control flow, API call order, or reconstructing code.
{
  "id": "chapter-slug-001",
  "pattern": "parsons_order",
  "prompt": "Put the lines in the correct order.",
  "language": "python",
  "lines": ["first correct line", "second correct line"],
  "distractors": ["plausible wrong line"],
  "time_limit_sec": 30,
  "elo": 1100,
  "explanation": "Explain why this order is correct.",
  "tags": ["control-flow"]
}
Rules:
- lines: 1–30 correct lines, each non-empty and max 500 characters
- distractors: optional, max 30 entries, each max 500 characters
- lines are shown shuffled; the learner must reconstruct the exact correct sequence

PATTERN 2: spot_the_bug
Use for identifying defective lines in a short snippet.
{
  "id": "chapter-slug-002",
  "pattern": "spot_the_bug",
  "prompt": "Select every line that contains a bug.",
  "language": "python",
  "code": "line one\nline two\nline three",
  "buggy_line_numbers": [2],
  "time_limit_sec": 25,
  "elo": 1150,
  "explanation": "Explain the bug and the fix.",
  "tags": ["debugging"]
}
Rules:
- code: non-empty, max 10,000 characters
- buggy_line_numbers: 1–30 entries, 1-based line numbers
- every listed line must genuinely contain a defect; unlisted lines should be correct

PATTERN 3: output_blitz
Use for predicting output, behavior, errors, or the best short result.
{
  "id": "chapter-slug-003",
  "pattern": "output_blitz",
  "prompt": "What is the result?",
  "language": "javascript",
  "code": "console.log(1 + '2')",
  "options": ["3", "12", "undefined", "compile error"],
  "correct_index": 1,
  "time_limit_sec": 20,
  "elo": 1000,
  "explanation": "Explain the result.",
  "tags": ["coercion"]
}
Rules:
- code: required field, may be an empty string, max 10,000 characters when non-empty
- options: 2–4 entries, each non-empty and max 500 characters
- correct_index: zero-based and within options

PATTERN 4: fill_blank
Use for completing a keyword, operator, expression, or small code fragment.
{
  "id": "chapter-slug-004",
  "pattern": "fill_blank",
  "prompt": "Complete the query.",
  "language": "sql",
  "template": "SELECT {{0}} FROM users WHERE active = true;",
  "blanks": ["*"],
  "decoys": ["id", "COUNT(*)"],
  "time_limit_sec": 20,
  "elo": 900,
  "explanation": "Explain why this fragment is correct.",
  "tags": ["sql"]
}
Rules:
- template: non-empty, max 10,000 characters
- placeholders must be {{0}}, {{1}}, and so on
- blanks: 1–30 correct answers, each non-empty and max 200 characters
- decoys: optional, max 50 entries, each max 200 characters
- the order of blanks must correspond to placeholder order

PATTERN 5: architecture_tradeoff
Use for choosing the best engineering approach under explicit constraints.
{
  "id": "chapter-slug-005",
  "pattern": "architecture_tradeoff",
  "scenario": "Describe the system and the decision to make.",
  "constraints": ["Constraint one", "Constraint two"],
  "options": [
    {"label": "Approach A", "detail": "Consequences of approach A."},
    {"label": "Approach B", "detail": "Consequences of approach B."}
  ],
  "correct_index": 1,
  "time_limit_sec": 35,
  "elo": 1250,
  "explanation": "Explain why the selected approach best satisfies the constraints.",
  "tags": ["architecture"]
}
Rules:
- scenario: non-empty, max 2,000 characters
- constraints: 2–3 entries, each non-empty and max 100 characters
- options: 2–8 entries
- option.label: non-empty, max 100 characters
- option.detail: non-empty, max 1,000 characters
- correct_index: zero-based and within options
- do not include prompt or language for this pattern

FINAL QUALITY CHECK
Before returning the cartridge:
1. Parse every .json file and fix syntax errors.
2. Verify every chapter path in index.json exists and meta.id matches the chapter file.
3. Verify every chapter has a lesson and exercises.
4. Verify every exercise uses exactly one supported pattern and only its allowed fields.
5. Verify every correct_index is in range.
6. Verify every buggy_line_numbers value is within the code’s line count.
7. Verify fill_blank placeholder indexes match blanks.
8. Verify all text/code lengths and collection counts are within the bounds above.
9. Read the lesson and exercises together: the lesson must teach everything required to answer.
10. Check the concept-to-exercise matrix: each major concept should be practised at least three times across different patterns when practical.
11. Check that each core concept has an isomorphic twin when practical, while avoiding exact duplicate snippets.
12. Check that explanations follow the diagnostic template and that every distractor represents a plausible mistake.
13. Check for duplicate prompts, snippets, templates, scenarios, and answer options.
14. Verify provenance: pack license is present when adapting sources, original credits are preserved, source URLs are HTTPS, and attributed sources include their license when known.
15. If the Vyuha repository is available, run `node scripts/validate-plugins.mjs ./path-to-cartridge --strict` from the repository root and fix every error and warning. Otherwise perform the same checks manually.
16. Return the folder tree, blueprint summary, linter result, learning outcomes, attribution summary, and exact hosting instructions for index.json.

If any course brief detail is missing, ask for it before generating content. Otherwise proceed without further questions.
```

## Quality linting

From the Vyuha repository root:

```powershell
node scripts/validate-plugins.mjs
node scripts/validate-plugins.mjs .\path\to\cartridge --strict
```

The linter checks every `index.json` and `*-index.json` in the target folder. Normal mode reports structural errors and pedagogical warnings; `--strict` also fails on warnings. Warning rules such as chapter length, Elo bands, explanation depth, and concept coverage are quality heuristics—not replacements for the Rust/WASM schema validator.

## Publishing

1. Host the generated folder on GitHub Pages, Cloudflare Pages, Netlify, Vercel static hosting, or any static web server.
2. Ensure the server returns JSON files with `Content-Type: application/json` and permits browser fetches.
3. Use the public HTTPS URL of `index.json` in Vyuha’s **Repos → Add by URL** field.
4. For local development, Vyuha also accepts `http://localhost` and same-origin/private-LAN URLs.

See [PLUGIN_AUTHORING.md](PLUGIN_AUTHORING.md) for the shorter schema reference.
