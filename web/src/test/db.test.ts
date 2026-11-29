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
  resetDbForTests, saveSessionCheckpoint, getSessionCheckpoint, clearSessionCheckpoint,
  getSetting, setSetting,
  type SessionCheckpoint,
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

describe('attribution persistence', () => {
  function mockFiles(files: Record<string, string>) {
    global.fetch = vi.fn(async (url: any) => {
      const u = String(url);
      const path = u.startsWith('http') ? new URL(u).pathname : u;
      const text = files[path];
      if (text == null) throw new Error('not found ' + path);
      return { ok: true, text: async () => text } as any;
    }) as any;
  }

  it('preserves full manifest and chapter attribution', async () => {
    const manifest = {
      repo_id: 'vyuha-attrib-test',
      name: 'Attribution Pack',
      author: 'Vyuha Tests',
      version: '2.0.0',
      description: 'Pack with attribution metadata',
      license: 'CC-BY-SA-4.0',
      repository: 'https://example.com/attrib-repo',
      source_url: 'https://example.com/attrib-source',
      authors: ['Ada Lovelace', 'Alan Turing'],
      adapted_from: [
        {
          title: 'Original Course',
          authors: ['Grace Hopper'],
          source_url: 'https://example.com/original',
          license: 'MIT',
        },
      ],
      chapters: [
        {
          id: 'attrib-chapter',
          title: 'Attribution Chapter',
          category: 'Testing',
          difficulty: 'Beginner',
          estimated_minutes: 1,
          version: '2.0.0',
          path: './chapter.json',
          tags: ['attribution'],
        },
      ],
    };
    const chapter = {
      meta: {
        id: 'attrib-chapter',
        title: 'Attribution Chapter',
        category: 'Testing',
        difficulty: 'Beginner',
        estimated_minutes: 1,
        tags: ['attribution'],
        attribution: {
          title: 'Source Chapter',
          authors: ['Grace Hopper'],
          source_url: 'https://example.com/chapter',
          license: 'MIT',
        },
      },
      lesson: { title: 'Attribution', objective: 'Track sources', concepts: [] },
      exercises: [],
    };
    mockFiles({
      '/attrib/index.json': JSON.stringify(manifest),
      '/attrib/chapter.json': JSON.stringify(chapter),
    });

    await installRepo('/attrib/index.json');

    const repo = (await listRepos()).find((r) => r.repo_id === 'vyuha-attrib-test');
    expect(repo).toBeTruthy();
    expect(repo!.authors).toEqual(['Ada Lovelace', 'Alan Turing']);
    expect(repo!.license).toBe('CC-BY-SA-4.0');
    expect(repo!.repository).toBe('https://example.com/attrib-repo');
    expect(repo!.source_url).toBe('https://example.com/attrib-source');
    expect(repo!.adapted_from).toEqual([
      {
        title: 'Original Course',
        authors: ['Grace Hopper'],
        source_url: 'https://example.com/original',
        license: 'MIT',
      },
    ]);

    const chapters = await listChapters('vyuha-attrib-test');
    expect(chapters.length).toBe(1);
    expect(chapters[0].attribution).toEqual({
      title: 'Source Chapter',
      authors: ['Grace Hopper'],
      source_url: 'https://example.com/chapter',
      license: 'MIT',
    });

    // Backup/import must preserve attribution automatically (no store changes needed).
    const backup = await exportBackupJson();
    await importBackupJson(backup);
    const repoAfter = (await listRepos()).find((r) => r.repo_id === 'vyuha-attrib-test');
    expect(repoAfter!.license).toBe('CC-BY-SA-4.0');
    expect(repoAfter!.adapted_from).toEqual(repo!.adapted_from);
    const chaptersAfter = await listChapters('vyuha-attrib-test');
    expect(chaptersAfter[0].attribution).toEqual(chapters[0].attribution);
  });

  it('keeps legacy records valid when attribution fields are absent', async () => {
    const manifest = {
      repo_id: 'vyuha-legacy-test',
      name: 'Legacy Pack',
      author: 'Vyuha Tests',
      version: '1.0.0',
      description: 'Legacy pack without attribution',
      chapters: [
        {
          id: 'legacy-chapter',
          title: 'Legacy Chapter',
          category: 'Testing',
          difficulty: 'Beginner',
          estimated_minutes: 1,
          version: '1.0.0',
          path: './chapter.json',
          tags: [],
        },
      ],
    };
    const chapter = {
      meta: {
        id: 'legacy-chapter',
        title: 'Legacy Chapter',
        category: 'Testing',
        difficulty: 'Beginner',
        estimated_minutes: 1,
      },
      lesson: { title: 'Legacy', objective: 'Stay valid', concepts: [] },
      exercises: [],
    };
    mockFiles({
      '/legacy/index.json': JSON.stringify(manifest),
      '/legacy/chapter.json': JSON.stringify(chapter),
    });

    await installRepo('/legacy/index.json');

    const repo = (await listRepos()).find((r) => r.repo_id === 'vyuha-legacy-test');
    expect(repo).toBeTruthy();
    expect(repo!.authors).toBeUndefined();
    expect(repo!.license).toBeUndefined();
    expect(repo!.repository).toBeUndefined();
    expect(repo!.source_url).toBeUndefined();
    expect(repo!.adapted_from).toBeUndefined();

    const chapters = await listChapters('vyuha-legacy-test');
    expect(chapters.length).toBe(1);
    expect(chapters[0].attribution).toBeUndefined();
    expect('attribution' in chapters[0]).toBe(false);

    // Legacy records survive a backup/import round-trip unchanged.
    const backup = await exportBackupJson();
    await importBackupJson(backup);
    const repoAfter = (await listRepos()).find((r) => r.repo_id === 'vyuha-legacy-test');
    expect(repoAfter!.repo_id).toBe('vyuha-legacy-test');
    expect(repoAfter!.license).toBeUndefined();
    const chaptersAfter = await listChapters('vyuha-legacy-test');
    expect(chaptersAfter[0].chapter_id).toBe('legacy-chapter');
    expect('attribution' in chaptersAfter[0]).toBe(false);
  });
});

describe('session checkpoints', () => {
  const item = {
    repo_id: 'vyuha-official-core',
    chapter_id: 'system-design-fundamentals',
    exercise_id: 'ex1',
  };

  function baseCheckpoint(): Omit<SessionCheckpoint, 'updatedAt'> {
    return {
      mode: 'chapter',
      chapterKey: 'vyuha-official-core:system-design-fundamentals',
      items: [item, { ...item, exercise_id: 'ex2' }],
      idx: 1,
      results: [{ exercise_id: 'ex1', correct: true }],
      hearts: 2,
      strikes: 1,
      score: 120,
      xpTotal: 45,
      dailyGrid: [],
      startedAt: 1_700_000_000_000,
    };
  }

  async function clearSettings() {
    const db = await openDb();
    const tx = db.transaction(['settings'], 'readwrite');
    await tx.objectStore('settings').clear();
    await tx.done;
  }

  beforeEach(async () => {
    await clearSettings();
  });

  it('saves, reads and clears a checkpoint', async () => {
    expect(await getSessionCheckpoint()).toBeUndefined();

    const cp = baseCheckpoint();
    await saveSessionCheckpoint(cp);

    const loaded = await getSessionCheckpoint();
    expect(loaded).toBeTruthy();
    expect(loaded!.mode).toBe('chapter');
    expect(loaded!.chapterKey).toBe(cp.chapterKey);
    expect(loaded!.items).toEqual(cp.items);
    expect(loaded!.idx).toBe(1);
    expect(loaded!.results).toEqual(cp.results);
    expect(loaded!.hearts).toBe(2);
    expect(loaded!.strikes).toBe(1);
    expect(loaded!.score).toBe(120);
    expect(loaded!.xpTotal).toBe(45);
    expect(loaded!.dailyGrid).toEqual([]);
    expect(loaded!.startedAt).toBe(cp.startedAt);

    await clearSessionCheckpoint();
    expect(await getSessionCheckpoint()).toBeUndefined();
    expect(await getSetting('session_checkpoint')).toBeUndefined();
  });

  it('stores the checkpoint in the settings store under session_checkpoint', async () => {
    await saveSessionCheckpoint(baseCheckpoint());
    const raw = await getSetting<any>('session_checkpoint');
    expect(raw).toBeTruthy();
    expect(raw.mode).toBe('chapter');
    expect(raw.items.length).toBe(2);
  });

  it('sets updatedAt on save and refreshes it on later saves', async () => {
    const spy = vi.spyOn(Date, 'now').mockReturnValue(1_800_000_000_000);
    try {
      await saveSessionCheckpoint(baseCheckpoint());
      const first = await getSessionCheckpoint();
      expect(first!.updatedAt).toBe(1_800_000_000_000);

      spy.mockReturnValue(1_800_000_000_750);
      await saveSessionCheckpoint({ ...baseCheckpoint(), idx: 2 });
      const second = await getSessionCheckpoint();
      expect(second!.updatedAt).toBe(1_800_000_000_750);
      expect(second!.updatedAt).toBeGreaterThan(first!.updatedAt);
      expect(second!.idx).toBe(2);
    } finally {
      spy.mockRestore();
    }
  });

  it('accepts idx == items.length (finished snapshot) and an omitted chapterKey', async () => {
    await saveSessionCheckpoint({ ...baseCheckpoint(), chapterKey: undefined, idx: 2, mode: 'rush' });
    const loaded = await getSessionCheckpoint();
    expect(loaded).toBeTruthy();
    expect(loaded!.mode).toBe('rush');
    expect(loaded!.chapterKey).toBeUndefined();
    expect(loaded!.idx).toBe(2);
  });

  it('rejects corrupt, partial and legacy checkpoint values', async () => {
    const base = baseCheckpoint();
    const corrupt: any[] = [
      null,
      'not-an-object',
      { ...base, mode: 'bogus' },
      { ...base, items: [] },
      { ...base, items: [{ repo_id: 'a' }] },
      { ...base, items: 'nope' },
      { ...base, idx: 1.5 },
      { ...base, idx: -1 },
      { ...base, idx: 3 },
      { ...base, idx: '1' },
      { ...base, hearts: 'two' },
      { ...base, strikes: null },
      { ...base, score: NaN },
      { ...base, xpTotal: undefined },
      { ...base, startedAt: undefined },
      { ...base, updatedAt: undefined },
      { ...base, results: 'nope' },
      { ...base, dailyGrid: [1, 2] },
      { mode: 'chapter' }, // legacy/partial record
    ];
    for (const value of corrupt) {
      await setSetting('session_checkpoint', value);
      expect(await getSessionCheckpoint(), `should reject ${JSON.stringify(value)}`).toBeUndefined();
    }
    // Saving a valid checkpoint after corruption recovers normally.
    await saveSessionCheckpoint(base);
    expect(await getSessionCheckpoint()).toBeTruthy();
  });

  it('preserves the checkpoint across backup export/import', async () => {
    const cp = baseCheckpoint();
    await saveSessionCheckpoint(cp);
    const saved = await getSessionCheckpoint();

    const backup = await exportBackupJson();
    await clearSettings();
    expect(await getSessionCheckpoint()).toBeUndefined();

    await importBackupJson(backup);
    const restored = await getSessionCheckpoint();
    expect(restored).toBeTruthy();
    expect(restored).toEqual(saved);
  });
});
