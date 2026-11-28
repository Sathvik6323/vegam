# Contributing to Vyuha

## Setup
See AGENTS.md for build/test commands. Run `cargo test` and `npm test` before PR.

## Code style
- Rust: `cargo fmt`, `cargo clippy` (no warnings).
- TS: ESLint + strict TS. No `any` in new code without comment.

## PR checklist
- [ ] Tests pass (`cargo test`, `npm test`)
- [ ] Build passes (`wasm-pack build`, `npm run build`)
- [ ] New exercises validate against schema
- [ ] No `dangerouslySetInnerHTML` / `eval` on plugin data

## Adding plugins
See PLUGIN_AUTHORING.md.
