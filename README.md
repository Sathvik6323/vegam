# Vyuha

**Vyuha** is a decentralized, gamified coding and software-engineering trainer. It combines a protected Rust/WASM learning engine, a polished Next.js web app, and community-authored JSON course cartridges.

The goal is simple: make deliberate engineering practice feel as focused and rewarding as a well-designed game—without accounts, subscriptions, lock-in, or executing untrusted course code.

## Highlights

- **Course-first library** — installed courses appear as cover-style cards with progress, difficulty, and review information.
- **Teach → practice** — every chapter begins with a short lesson before the first exercise.
- **Five exercise patterns** — ordering code, spotting bugs, predicting output, filling blanks, and reasoning about architecture trade-offs.
- **Four practice modes** — Chapter, Daily Bug Hunt, Puzzle Rush, and FSRS Review.
- **Adaptive progression** — per-answer Elo, simplified FSRS scheduling, XP, streaks, and regenerating hearts.
- **Adaptive Review and Rush** — warm-up, stretch, and strong-finish queue ordering with concept interleaving.
- **Resume sessions** — local checkpoints let learners continue an interrupted chapter, Daily Hunt, Rush, or Review.
- **Community cartridges** — install or update courses from a public `index.json` URL.
- **Visible provenance** — pack, chapter, and exercise credits can include authors, source links, and licenses, surfaced in the Library, lessons, feedback, and Repos.
- **Local-first data** — installed chapters, progress, attempts, settings, and daily state live in IndexedDB.
- **Portable backups** — export and import your complete Vyuha data as JSON.
- **Four dark themes** — Midnight, Ember, Abyss, and Orchid, persisted across the app.
- **Home from anywhere** — return to the Library during lessons, play, summaries, and error states.
- **Mobile-first and keyboard-friendly** — responsive layouts, visible focus states, reduced-motion support, and Enter/number-key controls.
- **Safe by design** — cartridges are passive JSON validated by the Rust engine; they cannot execute application code.

## Table of contents

- [What Vyuha is](#what-vyuha-is)
- [How the learner experience works](#how-the-learner-experience-works)
- [Practice modes](#practice-modes)
- [Exercise patterns](#exercise-patterns)
- [Progression systems](#progression-systems)
- [Courses and cartridges](#courses-and-cartridges)
- [Offline behavior and backups](#offline-behavior-and-backups)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Run Vyuha locally](#run-vyuha-locally)
- [Testing and validation](#testing-and-validation)
- [Create your own course](#create-your-own-course)
- [Security model](#security-model)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [Licensing](#licensing)
- [FAQ](#faq)

## What Vyuha is

Vyuha is a learning application, not a code execution sandbox or hosted IDE. Its purpose is to help learners build durable software-engineering judgment through short, focused loops:

1. **Learn** a concept through a concise lesson.
2. **Apply** it in a concrete coding or architecture exercise.
3. **Receive** immediate grading and an explanation.
4. **Retain** it through spaced repetition.
5. **Return** through daily challenges, reviews, and higher difficulty.

The app is fully local from the learner’s perspective: there are no user accounts, no server-side profile, and no paywall. A course is downloaded only when it is installed or updated; after that, its chapter content is cached in the browser.

Vyuha does not currently include a full installable PWA manifest or service worker. “Offline-first” here means installed course data and progress are cached locally and remain usable without refetching the course.

## How the learner experience works

### Library

The home screen is a **Library**, not a settings dashboard. Each installed chapter appears as a cover-style card grouped by its source pack. Cards expose the information needed to choose what to study today:

- chapter title and category;
- difficulty and estimated duration;
- progress and review status;
- the source course pack.

The **Repos** page is separate. It handles course installation, updates, removal, and backups.

### Lesson flow

A chapter starts with its required `lesson` block. The lesson contains an objective and 1–10 focused concepts, each with an optional example. After reviewing the lesson, the learner starts practice.

Rush, Daily Hunt, and Review skip the lesson phase and go straight to exercises.

### Session controls

Every lesson and play surface includes a persistent **Home** control and the theme switcher. Sessions also include:

- progress and mode information;
- hearts or timer state where applicable;
- syntax-hiding and sound controls;
- answer feedback with XP and explanations;
- automatic local checkpoints and a **Resume session** card in the Library;
- mode-specific next actions in the final summary.

## Practice modes

| Mode | Behavior |
|---|---|
| **Chapter** | Sequential practice for one chapter, preceded by its lesson. Hearts apply, and missed exercises return later in the queue. |
| **Daily Bug Hunt** | Five exercises selected deterministically from the current date. No hearts. |
| **Puzzle Rush** | Three-minute global timer with an adaptive warm-up/stretch/strong-finish queue. The session ends when time expires or three mistakes are made. |
| **Review** | Due FSRS exercises ordered adaptively for confidence, challenge, and a strong finish. Intended for long-term retention. |

Optional modifiers can hide syntax, reduce available hearts, or make countdowns stricter. They are stored locally with the rest of the learner’s settings.

## Exercise patterns

Every exercise is graded by the Rust/WASM engine.

### `parsons_order`

Reconstruct the correct sequence of code lines from a shuffled set, with optional distractors.

Best for: control flow, API-call order, refactoring sequences, and procedure design.

### `spot_the_bug`

Select every defective line in a short code snippet.

Best for: debugging, type errors, invalid operations, security mistakes, and misleading code.

### `output_blitz`

Predict the output, behavior, compile result, or best short answer from a snippet.

Best for: language semantics, coercion, runtime behavior, and fast recognition.

### `fill_blank`

Complete a keyword, operator, expression, or small fragment using `{{0}}`-style placeholders.

Best for: syntax recall, SQL, API usage, and precise language details.

### `architecture_tradeoff`

Choose the approach that best satisfies explicit system constraints.

Best for: scalability, databases, caching, consistency, reliability, and engineering judgment.

## Progression systems

### Elo

Vyuha maintains one local learner rating, initially **1200**. Each answer compares the learner’s rating with the exercise’s `elo` value.

- Expected score uses the standard 400-point Elo curve.
- `K = 32`.
- Ratings are clamped between **100 and 3000**.
- Difficulty affects both matching and XP.

### XP

XP is awarded only for correct answers:

```text
XP = round(10 × clamp(exercise_elo / 1000, 0.8, 2.0) × modifier_multiplier)
```

Modifier multipliers stack:

- Blind Syntax: `×1.5`
- Sudden Death: `×2.0`
- Turbo Clock: `×1.4`

### Hearts

Heart-based practice starts with five hearts. Hearts:

- reset to five on a new day;
- regenerate one every 10 minutes;
- cap at five;
- are reduced by incorrect answers in Chapter mode.

Daily Bug Hunt does not consume hearts. Puzzle Rush uses its own three-strike rule.

### FSRS review

Vyuha uses a simplified FSRS-compatible schedule. Correctness and response speed map to ratings:

1. **Again**
2. **Hard**
3. **Good**
4. **Easy**

Each exercise’s schedule is stored under a composite key:

```text
repo_id:chapter_id:exercise_id
```

That preserves progress when a course pack is updated.

### Streaks and summaries

Completing a session updates the local daily streak. Summaries show score, accuracy, XP, and review information so learners can decide whether to continue, switch modes, or return later.

## Courses and cartridges

A **course pack** is a static folder containing:

- `index.json` — the pack manifest;
- one JSON file per chapter — lessons and exercises;
- optional supporting documentation.

A chapter must contain:

- `meta` — identity, category, difficulty, duration, tags, and optional chapter attribution;
- `lesson` — objective and teaching concepts;
- `exercises` — 1–100 validated exercises, each with optional item-level attribution.

Packs may include `authors`, `license`, `repository`, `source_url`, and `adapted_from`. These credits are shown in the Library, lesson header, exercise feedback, and Repos screen. Existing packs without provenance remain valid.

Vyuha ships with four packs:

| Pack | Local manifest | Chapters |
|---|---|---|
| **Vyuha Core Engineering Packs** | `/plugins/index.json` | System Design Trade-Offs, SQL Query Traps, Rust Ownership Blitz |
| **30 Days of Python** | `/plugins/python-30-days-index.json` | Python Fundamentals |
| **Path to Senior Engineer Handbook** | `/plugins/path-to-senior-engineer-index.json` | Senior System Design, Debugging & Code Review, Leadership & Communication |
| **FAANG & Product Company Interview Prep** | `/plugins/faang-product-interview-prep-index.json` | 8-week intermediate plan: coding patterns, SQL/data modeling, system design, and interview judgment |

### Install a pack

1. Open **Repos**.
2. Paste the public URL of the pack’s `index.json`.
3. Choose **Add by URL**.
4. Return to the **Library** and select a chapter.

For a local dev server, example URLs are:

```text
http://localhost:3000/plugins/index.json
http://localhost:3000/plugins/python-30-days-index.json
http://localhost:3000/plugins/path-to-senior-engineer-index.json
http://localhost:3000/plugins/faang-product-interview-prep-index.json
```

Public remote packs must use HTTPS. HTTP is allowed for relative URLs, localhost, same-origin development, and private LAN addresses.

### Update or remove a pack

- **Update** refetches the manifest and chapters while preserving progress keyed by repository, chapter, and exercise IDs.
- **Remove** deletes that pack’s cached chapters, cards, and attempts.

## Offline behavior and backups

### Local data

Vyuha uses IndexedDB with these stores:

- `repos` — installed pack metadata;
- `chapters` — cached chapter JSON;
- `cards` — FSRS progress;
- `attempts` — answer history;
- `settings` — Elo, hearts, streak, modifiers, theme, and other preferences;
- `daily` — daily challenge state.

Clearing browser site data clears this local state. Export a backup before doing so or before moving devices.

### Backup and restore

Open **Repos → Backup**:

- **Export** downloads `vyuha-backup.json`.
- **Import** restores repositories, chapters, cards, attempts, settings, and daily state.

Chapter JSON in a backup is revalidated before it is written.

## Architecture

Vyuha is split into three clear layers.

### 1. Rust/WASM engine

`/engine` is the authoritative learning core. It owns:

- cartridge schema validation;
- grading for all five exercise patterns;
- FSRS rating and scheduling;
- Elo calculations;
- seeded daily selection;
- security bounds and allowed languages.

The engine is compiled to WebAssembly and exposed to the browser through `wasm-bindgen`.

### 2. Next.js web app

`/web` owns:

- the course Library and Repos screens;
- lesson and exercise rendering;
- IndexedDB persistence;
- safe cartridge fetching;
- session state, modes, hearts, XP, audio, themes, and summaries;
- responsive and accessible presentation.

The web stack uses Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, Motion, IndexedDB (`idb`), Shiki, and Lucide icons.

### 3. JSON course packs

`/plugins` contains the bundled course content. `/web/public/plugins` contains the same files for local browser serving.

Cartridges are data only. They are never evaluated as JavaScript, imported as code, or rendered as arbitrary HTML.

### Data flow

1. The user installs a manifest URL.
2. The web layer fetches the manifest with size, timeout, and URL checks.
3. Rust validates the manifest.
4. Each chapter is fetched, validated, and cached in IndexedDB.
5. During play, cached JSON is rendered by the appropriate exercise player.
6. Submissions are graded by Rust.
7. Elo, FSRS state, attempts, XP, streaks, and summaries are updated locally.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the concise technical reference.

## Project structure

```text
vegam/
├── engine/                  Rust/WASM learning engine
│   ├── src/
│   │   ├── schema.rs        Manifest, chapter, lesson, and exercise validation
│   │   ├── grading.rs       Exercise grading
│   │   ├── fsrs.rs          Review rating and scheduling
│   │   ├── elo.rs           Per-answer rating updates
│   │   ├── seeded.rs        Deterministic daily selection
│   │   └── wasm.rs          wasm-bindgen exports
│   └── Cargo.toml
├── web/                     Next.js web application
│   ├── public/plugins/      Locally served bundled packs
│   ├── src/
│   │   ├── app/             Library, Repos, and Play routes
│   │   ├── components/      UI, lesson player, exercise players, themes
│   │   ├── lib/             IndexedDB, WASM loader, hearts, XP, audio, seeded selection
│   │   ├── test/            Vitest and React Testing Library tests
│   │   └── wasm/            Generated WASM package
│   └── package.json
├── plugins/                 Source JSON for bundled packs
├── scripts/                 Plugin validation utilities
├── COURSE_AUTHOR_PROMPT.md  Reusable prompt for agent-assisted course creation
├── PLUGIN_AUTHORING.md      Cartridge schema reference
├── ARCHITECTURE.md          Architecture and data-flow notes
├── CONTRIBUTING.md          Contributor checklist
└── AGENTS.md                Repository invariants and build commands
```

## Run Vyuha locally

### Prerequisites

- Windows, macOS, or Linux development machine;
- Rust stable toolchain;
- `wasm-pack`;
- Node.js 20 or newer;
- npm.

The commands below are written for PowerShell.

### Build the engine

```powershell
Set-Location engine
cargo fmt --check
cargo test
wasm-pack build --target web --out-dir ../web/public/wasm
Set-Location ..
```

### Run the web app

```powershell
Set-Location web
npm ci
npm test
npm run build
npm run dev
```

Open:

```text
http://localhost:3000
```

To test from a phone on the same network, use the PC’s LAN IPv4 address instead of `localhost`. Keep both devices on the same network and allow Node.js through the Windows firewall if prompted.

## Testing and validation

### Engine tests

```powershell
Set-Location engine
cargo fmt --check
cargo test
```

### Web tests and production build

```powershell
Set-Location web
npm test
npm run build
```

The web test suite uses Vitest, React Testing Library, jsdom, and `fake-indexeddb`.

### Bundled pack validation

From the repository root:

```powershell
node scripts/validate-plugins.mjs
```

The command discovers every bundled manifest and reports structural errors plus pedagogical quality warnings. Use `--strict` when you want warnings to fail CI or local checks:

```powershell
node scripts/validate-plugins.mjs .\path\to\cartridge --strict
```

For schema-level validation, install a pack through Vyuha; installation uses the same Rust WASM validator as runtime imports.

### Before opening a pull request

- run `cargo test` and `cargo fmt --check`;
- rebuild WASM after engine changes;
- run `npm test` and `npm run build`;
- validate any changed course JSON;
- never render plugin strings with `dangerouslySetInnerHTML`;
- preserve composite progress keys.

## Create your own course

You do not need to modify the Vyuha application to author a course.

### Recommended: use the author prompt

Give another coding agent [COURSE_AUTHOR_PROMPT.md](COURSE_AUTHOR_PROMPT.md), replacing the bracketed course brief. It includes:

- a two-pass workflow: syllabus/misconception blueprint first, cartridge synthesis second;
- focused chapter guidance with concept-to-exercise mapping, gradual scaffolding, and isomorphic exercise variants;
- the exact manifest and chapter schemas;
- all five exercise formats;
- allowed languages;
- validation limits;
- diagnostic explanation and plausible-distractor rules;
- attribution, source-license, and remixing rules;
- CLI quality-linting instructions;
- static hosting instructions.

### Manual authoring

Use [PLUGIN_AUTHORING.md](PLUGIN_AUTHORING.md) for a compact reference, then host the generated folder on GitHub Pages, Cloudflare Pages, Netlify, Vercel static hosting, or another static server.

Important rules:

- every chapter needs a lesson before exercises;
- every exercise needs a clear explanation;
- preserve original authors and licenses when adapting or remixing a pack;
- source links must use HTTPS and are displayed as credits, never fetched automatically;
- unknown JSON fields are rejected;
- correct answer indexes must be valid;
- plugin content is text and data, never executable behavior.

## Security model

Vyuha treats third-party course content as untrusted input.

- Remote manifests must use HTTPS, except explicit local/private development cases.
- Fetches have a 10-second timeout and a 2 MB payload cap.
- Manifests and chapters are validated by Rust before storage.
- Text and code lengths, item counts, languages, and answer indexes are bounded.
- Prototype-pollution keys are removed from imported objects.
- Plugin strings are rendered as text, never injected as HTML.
- Production CSP restricts scripts to same-origin sources plus the inline bootstrap required by Next.js; plugin strings remain escaped and cannot execute.
- Course packs cannot add secrets, network side effects, or application code.

The Rust/WASM core is the trust boundary for learning logic. The web layer may provide a fallback for scheduling math, but validation remains mandatory during install and import.

## Deployment

### Application

Build and run the production Next.js server:

```powershell
Set-Location web
npm ci
npm run build
npm start
```

Vyuha can be deployed to a Node-capable host or a Next.js-compatible platform such as Vercel.

### Course packs

Course packs are static JSON and can be hosted separately. Ensure:

- files are publicly reachable;
- JSON is served with an appropriate content type;
- CORS allows browser fetches;
- the manifest uses relative chapter paths;
- the public manifest URL uses HTTPS.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) before changing code.

Good first contributions include:

- new lessons and exercises;
- clearer explanations;
- schema and validation tests;
- player accessibility improvements;
- responsive layout fixes;
- documentation and deployment guides.

Keep engine logic in Rust. Keep plugin execution impossible. Preserve learner progress during updates.

## Licensing

Vyuha uses a split license model:

- **`/engine`** — AGPL-3.0;
- **`/web`** — MIT;
- **bundled `/plugins` content** — CC-BY-SA 4.0.

See the license files in each component for the full terms.

## FAQ

### Does Vyuha need an account?

No. There is no sign-up, login, subscription, or server-side profile.

### Where is my progress stored?

In the current browser’s IndexedDB database. Use **Repos → Backup → Export** to move it or protect it from browser-data deletion.

### Can course packs run code?

No. Packs contain JSON text and examples only. The app never evaluates a pack as code.

### Can I study offline?

After the app and course content have been loaded, installed chapters and progress are available locally. Vyuha does not yet provide a service worker for caching the application shell itself.

### How do I move to another device?

Export a backup, open Vyuha on the other device, and import the JSON from **Repos → Backup**.

### Why did an updated course keep my old lesson?

Update or reinstall the pack so the new chapter JSON replaces the cached copy. Progress is preserved through stable composite IDs.

### Can I create courses with an AI agent?

Yes. Use [COURSE_AUTHOR_PROMPT.md](COURSE_AUTHOR_PROMPT.md), host the resulting static folder, and install its `index.json` URL.

---

**Vyuha: learn deliberately, practice visibly, retain what matters.**
