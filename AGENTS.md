# Vyuha — Agent & Contributor Guide

Decentralized, gamified coding/software-engineering trainer. Monorepo: Rust WASM engine + Next.js web + JSON plugin cartridges.

## Directory map
- `/engine` — Rust 2021 core (compiled to WASM via wasm-pack). Headless, no DOM. Owns all grading, FSRS, Elo, seeded PRNG, schema validation.
- `/web` — Next.js 15 App Router + TypeScript frontend. Owns UI, IndexedDB storage, plugin loader, game modes.
- `/plugins` — starter official cartridge repo (`index.json` + chapter JSONs). Also seeded into `/web/public/plugins`.

## Build & test commands
Engine:
```
cd engine
cargo test
cargo fmt --check
wasm-pack build --target web --out-dir ../web/public/wasm
```
Web:
```
cd web
npm install
npm test          # vitest
npm run build     # next build --webpack
npm run lint
```

## Core invariants
1. Rust owns all grading, FSRS scheduling, Elo math, seeded challenge selection, schema validation. Never duplicate this logic in TS; TS may call WASM or fall back.
2. Plugins are passive JSON data only. Every chapter must include a `lesson` block before exercises (teach → practice). Never execute code from a plugin. Never use dangerouslySetInnerHTML on plugin strings.
3. Composite keys for progress: `repo_id:chapter_id:exercise_id`. Always preserve on chapter updates.
4. Offline-first: app must work after a chapter is installed.
5. All remote repo URLs must be https (localhost/relative allowed in dev).

## Naming conventions
- Rust: snake_case modules/functions, PascalCase structs/enums.
- TS: camelCase functions/vars, PascalCase components.
- Exercise IDs: `<chapter>-<nnn>`.

## Forbidden anti-patterns
- Do not add arbitrary code execution from plugins.
- Do not store secrets in IndexedDB.
- Do not bypass the WASM validator when installing/importing cartridges.
- Do not mutate user progress on chapter re-install; merge by composite key.

## Licensing
- /engine: AGPL-3.0
- /web: MIT
- /plugins content: CC-BY-SA 4.0
