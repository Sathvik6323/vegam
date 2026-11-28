import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const dir = join(__dirname, '..', 'plugins');
const idx = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8'));
console.log('manifest chapters:', idx.chapters.length);
for (const c of idx.chapters) {
  const p = join(dir, c.path.replace('./', ''));
  const j = JSON.parse(readFileSync(p, 'utf8'));
  if (!Array.isArray(j.exercises) || j.exercises.length === 0) throw new Error(c.id + ' has no exercises');
  console.log(c.id, j.exercises.length, 'exercises');
}
console.log('OK');
