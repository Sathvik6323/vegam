# Vyuha Course Author Prompt

Copy the prompt below into any coding agent. Replace the bracketed course brief first. The agent does **not** need to clone or modify Vyuha; it should produce a static cartridge folder that can be hosted on GitHub, a static host, or served locally.

---

```text
You are authoring a course cartridge for Vyuha, an offline-first gamified software-engineering trainer.

COURSE BRIEF
- Topic: [COURSE TOPIC]
- Audience: [BEGINNER / INTERMEDIATE / ADVANCED]
- Chapters: [NUMBER OF CHAPTERS]
- Exercises per chapter: [NUMBER, preferably 8–12]
- Primary language or domain: [LANGUAGE / DOMAIN]
- Learning outcomes: [WHAT THE LEARNER SHOULD BE ABLE TO DO]

Your task is to create a complete, pedagogically sound Vyuha cartridge as passive JSON data only. Do not write application code, modify Vyuha’s engine, execute plugin code, or invent fields outside the schemas below.

OUTPUT STRUCTURE
Create a folder named [repo-id] containing:
- index.json
- one JSON file per chapter, using relative paths from index.json
- optional README.md explaining the course and how to host it

AUTHORING RULES
1. Teach before testing. Every chapter must contain a lesson with 1–10 concepts that directly prepare the learner for its exercises.
2. Use clear, concrete language. Prefer real engineering situations, small code samples, and explicit reasoning over trivia or riddles.
3. Every exercise must have exactly one defensible correct answer or answer set. Avoid ambiguity, culture-specific assumptions, and “all/none of the above” unless essential.
4. Explanations must teach the underlying concept, not merely state the answer.
5. Increase difficulty gradually. Use realistic Elo values roughly in the 700–1600 range and time limits that match the task complexity.
6. Use stable IDs: chapter IDs like `chapter-slug-01`; exercise IDs like `chapter-slug-001`.
7. Keep all fields snake_case. Unknown fields are rejected.
8. Output valid JSON only inside .json files. Escape newlines as \n. Do not include comments or trailing commas.
9. Do not use HTML, scripts, URLs as executable behavior, or any form of code execution. Course text and code are displayed as data.

INDEX.JSON SCHEMA
{
  "repo_id": "my-course-pack",
  "name": "My Course Pack",
  "author": "Author Name",
  "version": "1.0.0",
  "description": "A concise description of the course.",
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

CHAPTER JSON SCHEMA
{
  "meta": {
    "id": "chapter-slug-01",
    "title": "Chapter title",
    "category": "Category",
    "difficulty": "Beginner | Intermediate | Advanced",
    "estimated_minutes": 8,
    "tags": ["topic", "concept"],
    "concept_tag": "optional-shared-concept"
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
- lesson.concepts: 1–10 entries
- concept.title: non-empty, max 200 characters
- concept.body: non-empty, max 2,000 characters
- concept.example: optional, max 10,000 characters
- exercises: 1–100 entries

COMMON EXERCISE FIELDS
- id: required, non-empty, max 128 characters
- pattern: one of the five exact values below
- prompt: required except for architecture_tradeoff, non-empty, max 2,000 characters
- time_limit_sec: non-negative integer
- elo: non-negative integer; recommended 700–1600
- explanation: required, non-empty, max 3,000 characters
- tags: optional, max 50 entries
- concept_tag: optional string linking related exercises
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
10. Check that explanations are correct, concise, and educational.
11. Return the folder tree, a short summary of learning outcomes, and exact hosting instructions for index.json.

If any course brief detail is missing, ask for it before generating content. Otherwise proceed without further questions.
```

## Publishing

1. Host the generated folder on GitHub Pages, Cloudflare Pages, Netlify, Vercel static hosting, or any static web server.
2. Ensure the server returns JSON files with `Content-Type: application/json` and permits browser fetches.
3. Use the public HTTPS URL of `index.json` in Vyuha’s **Repos → Add by URL** field.
4. For local development, Vyuha also accepts `http://localhost` and same-origin/private-LAN URLs.

See [PLUGIN_AUTHORING.md](PLUGIN_AUTHORING.md) for the shorter schema reference.
