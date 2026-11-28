# Vyuha

Decentralized, gamified coding & software-engineering trainer. A "Mihon for coding": a protected core engine plus community JSON cartridges.

## Mihon-style cartridge model
- `/engine` (Rust → WASM): deterministic grading, FSRS, Elo, seeded PRNG, schema validation.
- `/web` (Next.js): UI, IndexedDB storage, plugin loader, game modes.
- `/plugins`: starter official cartridge repo (`index.json` + chapter JSONs). Third-party chapters are passive JSON data, validated by the Rust WASM validator — no arbitrary code execution.

## Quick start
Engine:
```
cd engine
cargo test
wasm-pack build --target web --out-dir ../web/src/wasm
```
Web:
```
cd web
npm install
npm test
npm run build
npm run dev
```

## Create a course
- Course authors: copy the reusable agent prompt from [COURSE_AUTHOR_PROMPT.md](COURSE_AUTHOR_PROMPT.md).
- Format reference: [PLUGIN_AUTHORING.md](PLUGIN_AUTHORING.md).
- Host the cartridge as static JSON and paste its public `index.json` URL into **Repos → Add by URL**.

## Licensing
- `/engine`: AGPL-3.0
- `/web`: MIT
- `/plugins`: CC-BY-SA 4.0
