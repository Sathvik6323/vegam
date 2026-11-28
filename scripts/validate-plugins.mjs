// Validate all JSON in /plugins using the Rust WASM validator is ideal;
// here we do a structural sanity check.
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'plugins');
const idx = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
console.log('manifest chapters:', idx.chapters.length);
for (const c of idx.chapters) {
  const p = path.join(dir, c.path.replace('./', ''));
  const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  if (!Array.isArray(j.exercises) || j.exercises.length === 0) throw new Error(c.id + ' has no exercises');
  console.log(c.id, j.exercises.length, 'exercises');
}
console.log('OK');
