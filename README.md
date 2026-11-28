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

## Licensing
- `/engine`: AGPL-3.0
- `/web`: MIT
- `/plugins`: CC-BY-SA 4.0
