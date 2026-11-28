import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

vi.mock('../lib/wasm', () => ({
  getWasm: async () => ({
    validate_manifest: () => {},
    validate_chapter: () => {},
  }),
  isBrowser: () => true,
}));

import {
  openDb, seedBundledRepo, installRepo, listRepos, listChapters,
  getChapter, saveCard, getCard, cardKey, exportBackupJson, importBackupJson,
  resetDbForTests,
} from '../lib/db';

const PLUGINS = resolve(process.cwd(), '..', 'plugins');

function mockFetch() {
  const files: Record<string, string> = {
    '/plugins/index.json': readFileSync(resolve(PLUGINS, 'index.json'), 'utf8'),
  };
  for (const f of ['system-design-fundamentals.json','sql-query-traps.json','rust-ownership-blitz.json']) {
    files[`/plugins/${f}`] = readFileSync(resolve(PLUGINS, f), 'utf8');
  }
  global.fetch = vi.fn(async (url: any) => {
    const u = String(url);
    const path = u.startsWith('http') ? new URL(u).pathname : u;
    const text = files[path];
    if (text == null) throw new Error('not found ' + path);
    return { ok: true, text: async () => text } as any;
  }) as any;
}

describe('db seeding', () => {
  beforeEach(async () => {
    // reset db
    indexedDB.deleteDatabase('vyuha');
    mockFetch();
  });

  it('seeds once (idempotent)', async () => {
    await seedBundledRepo();
    const repos1 = await listRepos();
    expect(repos1.length).toBe(1);
    await seedBundledRepo();
    const repos2 = await listRepos();
    expect(repos2.length).toBe(1);
  });

  it('preserves card progress on chapter update', async () => {
    await seedBundledRepo();
    const chs = await listChapters('vyuha-official-core');
    const ch = chs[0];
    const key = cardKey('vyuha-official-core', ch.chapter_id, 'ex1');
    await saveCard(key, 'vyuha-official-core', ch.chapter_id, 'ex1', { stability: 5, state: 2 });
    // re-install repo (update) should not wipe card
    await installRepo('/plugins/index.json');
    const card = await getCard(key);
    expect(card).toBeTruthy();
    expect(card!.fsrs.stability).toBe(5);
  });

  it('backup round-trip', async () => {
    await seedBundledRepo();
    const json = await exportBackupJson();
    // clear all stores
    const db = await openDb();
    const tx = db.transaction(['repos','chapters','cards','attempts','settings','daily'], 'readwrite');
    for (const s of ['repos','chapters','cards','attempts','settings','daily']) {
      await tx.objectStore(s).clear();
    }
    await tx.done;
    await importBackupJson(json);
    const repos = await listRepos();
    expect(repos.length).toBe(1);
  });
});
