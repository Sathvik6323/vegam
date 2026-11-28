# Plugin Authoring

A cartridge repo is a static folder with `index.json` + chapter JSON files.

## index.json
```json
{
  "repo_id": "my-pack",
  "name": "My Pack",
  "author": "you",
  "authors": ["you", "contributor"],
  "version": "1.0.0",
  "description": "...",
  "license": "CC-BY-SA-4.0",
  "repository": "https://github.com/you/pack",
  "source_url": "https://example.com/original-source",
  "adapted_from": [
    { "title": "Original source", "authors": ["Original Author"], "source_url": "https://example.com/source", "license": "MIT" }
  ],
  "chapters": [
    { "id": "ch1", "title": "Ch1", "category": "X", "difficulty": "Beginner", "estimated_minutes": 5, "version": "1.0.0", "path": "./ch1.json", "tags": ["t"] }
  ]
}
```

## Chapter structure (lesson first)
Every chapter MUST teach concepts before asking questions. The Rust validator rejects chapters missing `lesson`.
```json
{
  "meta": { "id":"ch1", "title":"Chapter 1", "category":"X", "difficulty":"Beginner", "estimated_minutes":5, "tags":[], "attribution": { "title":"Original source", "authors":["Author"], "source_url":"https://example.com/source", "license":"MIT" } },
  "lesson": {
    "title":"Key ideas",
    "objective":"What the learner should understand",
    "concepts": [
      { "title":"Concept", "body":"Short explanation", "example":"Optional code or example" }
    ]
  },
  "exercises": []
}
```
Use 1–10 concepts per lesson. Keep bodies clear, concrete, and under 2,000 characters.

## Exercise patterns (5)

### parsons_order
```json
{ "id":"p1","pattern":"parsons_order","prompt":"...","language":"python","lines":["a","b"],"distractors":["x"],"time_limit_sec":30,"elo":1100,"explanation":"...","tags":["t"] }
```

### spot_the_bug
```json
{ "id":"s1","pattern":"spot_the_bug","prompt":"...","language":"python","code":"def f():\n  pass","buggy_line_numbers":[1],"time_limit_sec":25,"elo":1150,"explanation":"...","tags":[] }
```

### output_blitz
```json
{ "id":"o1","pattern":"output_blitz","prompt":"...","language":"python","code":"print(1)","options":["1","2","3","4"],"correct_index":0,"time_limit_sec":20,"elo":1000,"explanation":"...","tags":[] }
```

### fill_blank
```json
{ "id":"f1","pattern":"fill_blank","prompt":"...","language":"sql","template":"SELECT {{0}} FROM t;","blanks":["*"],"decoys":["id"],"time_limit_sec":20,"elo":900,"explanation":"...","tags":[] }
```

### architecture_tradeoff
```json
{ "id":"a1","pattern":"architecture_tradeoff","scenario":"...","constraints":["100k rps","<10ms"],"options":[{"label":"Redis","detail":"fast"}],"correct_index":0,"time_limit_sec":30,"elo":1200,"explanation":"...","tags":[] }
```

## Attribution

Pack-level provenance is optional for legacy compatibility but recommended for every published cartridge:

```json
{
  "title": "Original guide or RFC",
  "authors": ["Original Author"],
  "source_url": "https://example.com/source",
  "license": "MIT"
}
```

Add this object as `meta.attribution` on a chapter or `attribution` on an exercise only when that item needs distinct credit. Use `adapted_from` on the manifest for multiple upstream sources. Preserve original authors and licenses when remixing, append new contributors, and paraphrase protected prose instead of copying it.

For large courses, start with the two-pass blueprint workflow in [COURSE_AUTHOR_PROMPT.md](COURSE_AUTHOR_PROMPT.md), then run the quality linter from the repository root:

```powershell
node scripts/validate-plugins.mjs .\path\to\cartridge --strict
```

Host on GitHub (raw URLs) or any static host. Users paste the `index.json` URL into Vyuha.
