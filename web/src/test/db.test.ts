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
