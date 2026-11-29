import { openDB, type IDBPDatabase } from 'idb';
import { getWasm } from './wasm';

const DB_NAME = 'vyuha';
const DB_VERSION = 1;

export interface Attribution {
  title?: string;
  authors?: string[];
  source_url?: string;
  license?: string;
}

export interface RepoRecord {
  repo_id: string;
  name: string;
  author: string;
  version: string;
  description: string;
  manifestUrl: string;
  installedAt: number;
  updatedAt: number;
  // Optional attribution metadata (absent on legacy records)
  authors?: string[];
  license?: string;
  repository?: string;
  source_url?: string;
  adapted_from?: Attribution[];
}

export interface ChapterRecord {
  key: string; // repo_id:chapter_id
  repo_id: string;
  chapter_id: string;
  title: string;
  category: string;
  difficulty: string;
  estimated_minutes: number;
  version: string;
  tags: string[];
  json: string; // cached chapter JSON
  installedAt: number;
  updatedAt: number;
  // Optional attribution metadata parsed from chapter meta (absent on legacy records)
  attribution?: Attribution;
}

export interface CardRecord {
  key: string; // repo_id:chapter_id:exercise_id
  repo_id: string;
  chapter_id: string;
  exercise_id: string;
  fsrs: any;
  updatedAt: number;
}

export interface AttemptRecord {
  id?: number;
  key: string;
  repo_id: string;
  chapter_id: string;
  exercise_id: string;
  correct: boolean;
  elapsed_ms: number;
  rating: number;
  timestamp: number;
}

export interface SettingsRecord {
  key: string;
  value: any;
}

export function resetDbForTests() {
  dbPromise = null;
}
const MAX_PAYLOAD = 2 * 1024 * 1024;

function assertSafeUrl(url: string) {
  if (url.startsWith('/')) return;
  let parsed: URL;
  try { parsed = new URL(url); } catch { throw new Error('invalid repository URL'); }
  const host = parsed.hostname;
  const sameOrigin = typeof window !== 'undefined' && host === window.location.hostname;
  const isPrivate = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
  if (parsed.protocol === 'https:') return;
  if (parsed.protocol === 'http:' && (host === 'localhost' || host === '127.0.0.1' || sameOrigin || isPrivate)) return;
  throw new Error('remote repo URLs must use https:// (HTTP allowed for localhost/private LAN dev)');
}

async function safeFetch(url: string): Promise<string> {
  assertSafeUrl(url);
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`fetch failed: ${res.status}`);
    const cl = res.headers ? res.headers.get('content-length') : null;
    if (cl && parseInt(cl) > MAX_PAYLOAD) throw new Error('payload too large');
    const text = await res.text();
    if (text.length > MAX_PAYLOAD) throw new Error('payload too large');
    return text;
  } finally {
    clearTimeout(t);
  }
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function sanitize(obj: any): any {
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitize);
  const out: any = {};
  for (const k of Object.keys(obj)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    out[k] = sanitize(obj[k]);
  }
  return out;
}

function pickStrings(val: any): string[] | undefined {
  if (!Array.isArray(val)) return undefined;
  const out = val.filter((v): v is string => typeof v === 'string');
  return out.length > 0 ? out : undefined;
}

export function normalizeAttribution(raw: any): Attribution | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Attribution = {};
  if (typeof raw.title === 'string' && raw.title) out.title = raw.title;
  const authors = pickStrings(raw.authors);
  if (authors) out.authors = authors;
  if (typeof raw.source_url === 'string' && raw.source_url) out.source_url = raw.source_url;
  if (typeof raw.license === 'string' && raw.license) out.license = raw.license;
  return Object.keys(out).length > 0 ? out : undefined;
}

export function normalizeAttributionList(raw: any): Attribution[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const list = raw
    .map((a) => normalizeAttribution(a))
    .filter((a): a is Attribution => !!a);
  return list.length > 0 ? list : undefined;
}

export function openDb(): Promise<IDBPDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('repos')) {
        db.createObjectStore('repos', { keyPath: 'repo_id' });
      }
      if (!db.objectStoreNames.contains('chapters')) {
        const s = db.createObjectStore('chapters', { keyPath: 'key' });
        s.createIndex('by_repo', 'repo_id');
      }
      if (!db.objectStoreNames.contains('cards')) {
        const s = db.createObjectStore('cards', { keyPath: 'key' });
        s.createIndex('by_repo', 'repo_id');
      }
      if (!db.objectStoreNames.contains('attempts')) {
        const s = db.createObjectStore('attempts', { keyPath: 'id', autoIncrement: true });
        s.createIndex('by_key', 'key');
        s.createIndex('by_repo', 'repo_id');
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('daily')) {
        db.createObjectStore('daily', { keyPath: 'date' });
      }
    },
  });
  return dbPromise;
}

// ---------- Seeding ----------

export async function seedBundledRepo(): Promise<void> {
  const db = await openDb();
  const wasm = await getWasm();
  const manifestUrl = '/plugins/index.json';
  // idempotent: skip if already installed with same version
  const existing = await db.get('repos', 'vyuha-official-core');
  let manifestText: string;
  try {
    manifestText = await safeFetch(manifestUrl);
  } catch {
    return;
  }
  let manifest: any;
  try {
    wasm.validate_manifest(manifestText);
    manifest = JSON.parse(manifestText);
  } catch {
    return;
  }
  // If existing and version same, still ensure chapters present (idempotent install)
  if (existing && existing.version === manifest.version) {
    // ensure all chapters cached
    for (const ch of manifest.chapters) {
      const key = `${manifest.repo_id}:${ch.id}`;
      const have = await db.get('chapters', key);
      if (!have) {
        await installChapter(db, wasm, manifest.repo_id, ch, manifestUrl);
      }
    }
    return;
  }
  await installRepoFromManifest(db, wasm, manifest, manifestUrl, existing ? true : false);
}

async function installChapter(db: IDBPDatabase, wasm: any, repoId: string, ch: any, manifestUrl: string) {
  const base = manifestUrl.startsWith('http') ? manifestUrl : `${window.location.origin}${manifestUrl.startsWith('/') ? '' : '/'}${manifestUrl}`;
  const url = new URL(ch.path, base).toString();
  const text = await safeFetch(url);
  wasm.validate_chapter(text);
  let attribution: Attribution | undefined;
  try {
    const parsed = sanitize(JSON.parse(text));
    attribution = normalizeAttribution(parsed?.meta?.attribution);
  } catch {
    attribution = undefined;
  }
  const now = Date.now();
  const rec: ChapterRecord = {
    key: `${repoId}:${ch.id}`,
    repo_id: repoId,
    chapter_id: ch.id,
    title: ch.title,
    category: ch.category,
    difficulty: ch.difficulty,
    estimated_minutes: ch.estimated_minutes,
    version: ch.version,
    tags: ch.tags || [],
    json: text,
    installedAt: now,
    updatedAt: now,
  };
  if (attribution) rec.attribution = attribution;
  await db.put('chapters', rec);
}

async function installRepoFromManifest(db: IDBPDatabase, wasm: any, manifest: any, manifestUrl: string, isUpdate: boolean) {
  const now = Date.now();
  const repoRec: RepoRecord = {
    repo_id: manifest.repo_id,
    name: manifest.name,
    author: manifest.author,
    version: manifest.version,
    description: manifest.description,
    manifestUrl,
    installedAt: isUpdate ? (await db.get('repos', manifest.repo_id))?.installedAt ?? now : now,
    updatedAt: now,
  };
  // Optional attribution metadata: only persist when present so legacy packs stay unchanged.
  const authors = pickStrings(manifest.authors);
  if (authors) repoRec.authors = authors;
  if (typeof manifest.license === 'string' && manifest.license) repoRec.license = manifest.license;
  if (typeof manifest.repository === 'string' && manifest.repository) repoRec.repository = manifest.repository;
  if (typeof manifest.source_url === 'string' && manifest.source_url) repoRec.source_url = manifest.source_url;
  const adaptedFrom = normalizeAttributionList(manifest.adapted_from);
  if (adaptedFrom) repoRec.adapted_from = adaptedFrom;
  await db.put('repos', repoRec);
  for (const ch of manifest.chapters) {
    await installChapter(db, wasm, manifest.repo_id, ch, manifestUrl);
  }
}

// ---------- Repo management ----------

export async function installRepo(manifestUrl: string): Promise<string> {
  const db = await openDb();
  const wasm = await getWasm();
  const text = await safeFetch(manifestUrl);
  wasm.validate_manifest(text);
  const manifest = sanitize(JSON.parse(text));
  // check existing version
  const existing = await db.get('repos', manifest.repo_id);
  await installRepoFromManifest(db, wasm, manifest, manifestUrl, !!existing);
  return manifest.repo_id;
}

export async function updateRepo(repoId: string): Promise<void> {
  const db = await openDb();
  const repo = await db.get('repos', repoId);
  if (!repo) throw new Error('repo not installed');
  await installRepo(repo.manifestUrl);
}

export async function deleteRepo(repoId: string): Promise<void> {
  const db = await openDb();
  await db.delete('repos', repoId);
  // delete chapters + cards + attempts for repo
  const chapters = await db.getAllFromIndex('chapters', 'by_repo', repoId);
  for (const c of chapters) await db.delete('chapters', c.key);
  const cards = await db.getAllFromIndex('cards', 'by_repo', repoId);
  for (const c of cards) await db.delete('cards', c.key);
  const attempts = await db.getAllFromIndex('attempts', 'by_repo', repoId);
  for (const a of attempts) if (a.id != null) await db.delete('attempts', a.id);
}

export async function listRepos(): Promise<RepoRecord[]> {
  const db = await openDb();
  return db.getAll('repos');
}

export async function listChapters(repoId?: string): Promise<ChapterRecord[]> {
  const db = await openDb();
  if (repoId) return db.getAllFromIndex('chapters', 'by_repo', repoId);
  return db.getAll('chapters');
}

export async function getChapter(key: string): Promise<ChapterRecord | undefined> {
  const db = await openDb();
  return db.get('chapters', key);
}

// ---------- Cards (FSRS) composite key ----------

export function cardKey(repoId: string, chapterId: string, exerciseId: string): string {
  return `${repoId}:${chapterId}:${exerciseId}`;
}

export async function getCard(key: string): Promise<CardRecord | undefined> {
  const db = await openDb();
  return db.get('cards', key);
}

export async function saveCard(key: string, repoId: string, chapterId: string, exerciseId: string, fsrs: any): Promise<void> {
  const db = await openDb();
  const rec: CardRecord = { key, repo_id: repoId, chapter_id: chapterId, exercise_id: exerciseId, fsrs, updatedAt: Date.now() };
  await db.put('cards', rec);
}

export async function getDueCards(nowDays: number): Promise<CardRecord[]> {
  const db = await openDb();
  const all = await db.getAll('cards');
  // due logic handled by caller via fsrs.is_due; return all for filtering
  return all;
}

// ---------- Attempts ----------

export async function logAttempt(rec: Omit<AttemptRecord, 'id'>): Promise<void> {
  const db = await openDb();
  await db.add('attempts', rec as AttemptRecord);
}

// ---------- Settings ----------

export async function getSetting<T = any>(key: string): Promise<T | undefined> {
  const db = await openDb();
  const r = await db.get('settings', key);
  return r?.value;
}

export async function setSetting(key: string, value: any): Promise<void> {
  const db = await openDb();
  await db.put('settings', { key, value });
}

// ---------- Session checkpoints ----------
// Resumable in-progress session state. Persisted in the existing `settings`
// store (no IndexedDB version bump); removed once the session completes.
// This is local-only state: it never leaves the device except through the
// regular backup export, which already serializes `settings`.

export interface SessionCheckpointItem {
  repo_id: string;
  chapter_id: string;
  exercise_id: string;
}

export interface SessionCheckpoint {
  mode: 'chapter'|'daily'|'rush'|'review';
  chapterKey?: string;
  items: SessionCheckpointItem[];
  idx: number;
  results: any[];
  hearts: number;
  strikes: number;
  score: number;
  xpTotal: number;
  dailyGrid: string[];
  startedAt: number;
  updatedAt: number;
}

const SESSION_CHECKPOINT_KEY = 'session_checkpoint';
const CHECKPOINT_MODES: ReadonlyArray<SessionCheckpoint['mode']> = ['chapter', 'daily', 'rush', 'review'];

function isNum(v: any): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isCheckpointItem(v: any): v is SessionCheckpointItem {
  return !!v && typeof v === 'object' && !Array.isArray(v)
    && typeof v.repo_id === 'string'
    && typeof v.chapter_id === 'string'
    && typeof v.exercise_id === 'string';
}

/**
 * Minimal shape validation for a stored checkpoint. Returns undefined for
 * corrupt, legacy or partially-written values so callers can safely resume
 * only from a checkpoint they can actually replay.
 */
export function normalizeSessionCheckpoint(raw: any): SessionCheckpoint | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  if (!CHECKPOINT_MODES.includes(raw.mode)) return undefined;

  const items = raw.items;
  if (!Array.isArray(items) || items.length === 0) return undefined;
  if (!items.every(isCheckpointItem)) return undefined;

  // idx indexes into items; items.length is accepted for a finished-but-not-yet
  // -cleared snapshot.
  if (!Number.isInteger(raw.idx) || raw.idx < 0 || raw.idx > items.length) return undefined;

  if (!Array.isArray(raw.results)) return undefined;
  if (!Array.isArray(raw.dailyGrid)) return undefined;
  if (!raw.dailyGrid.every((g: any) => typeof g === 'string')) return undefined;

  if (!isNum(raw.hearts) || !isNum(raw.strikes) || !isNum(raw.score) || !isNum(raw.xpTotal)) return undefined;
  if (!isNum(raw.startedAt) || !isNum(raw.updatedAt)) return undefined;

  const cp: SessionCheckpoint = {
    mode: raw.mode,
    items: items.map((i: SessionCheckpointItem) => ({
      repo_id: i.repo_id,
      chapter_id: i.chapter_id,
      exercise_id: i.exercise_id,
    })),
    idx: raw.idx,
    results: raw.results,
    hearts: raw.hearts,
    strikes: raw.strikes,
    score: raw.score,
    xpTotal: raw.xpTotal,
    dailyGrid: raw.dailyGrid.slice(),
    startedAt: raw.startedAt,
    updatedAt: raw.updatedAt,
  };
  if (typeof raw.chapterKey === 'string') cp.chapterKey = raw.chapterKey;
  return cp;
}

export async function saveSessionCheckpoint(cp: Omit<SessionCheckpoint, 'updatedAt'>): Promise<void> {
  const rec: SessionCheckpoint = { ...cp, updatedAt: Date.now() };
  await setSetting(SESSION_CHECKPOINT_KEY, rec);
}

export async function getSessionCheckpoint(): Promise<SessionCheckpoint | undefined> {
  const raw = await getSetting(SESSION_CHECKPOINT_KEY);
  return normalizeSessionCheckpoint(raw);
}

export async function clearSessionCheckpoint(): Promise<void> {
  const db = await openDb();
  await db.delete('settings', SESSION_CHECKPOINT_KEY);
}

// ---------- Backup (Decision 6A) ----------

export async function exportBackupJson(): Promise<string> {
  const db = await openDb();
  const data = {
    version: 1,
    exportedAt: Date.now(),
    repos: await db.getAll('repos'),
    chapters: await db.getAll('chapters'),
    cards: await db.getAll('cards'),
    attempts: await db.getAll('attempts'),
    settings: await db.getAll('settings'),
    daily: await db.getAll('daily'),
  };
  return JSON.stringify(data);
}

export async function importBackupJson(json: string): Promise<void> {
  const wasm = await getWasm();
  const data = sanitize(JSON.parse(json));
  if (!data || typeof data !== 'object') throw new Error('invalid backup');
  const db = await openDb();
  // validate chapters if present
  if (Array.isArray(data.chapters)) {
    for (const c of data.chapters) {
      if (c?.json) wasm.validate_chapter(c.json);
    }
  }
  if (Array.isArray(data.repos)) {
    // validate manifests not stored; skip
  }
  // write all
  const tx = db.transaction(['repos','chapters','cards','attempts','settings','daily'], 'readwrite');
  if (Array.isArray(data.repos)) for (const r of data.repos) await tx.objectStore('repos').put(r);
  if (Array.isArray(data.chapters)) for (const c of data.chapters) await tx.objectStore('chapters').put(c);
  if (Array.isArray(data.cards)) for (const c of data.cards) await tx.objectStore('cards').put(c);
  if (Array.isArray(data.attempts)) for (const a of data.attempts) await tx.objectStore('attempts').put(a);
  if (Array.isArray(data.settings)) for (const s of data.settings) await tx.objectStore('settings').put(s);
  if (Array.isArray(data.daily)) for (const d of data.daily) await tx.objectStore('daily').put(d);
  await tx.done;
}
