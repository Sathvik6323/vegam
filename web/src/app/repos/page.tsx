'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Download, Upload, RefreshCw, Trash, Plus, Check, ArrowRight, Boxes, BookOpen, ExternalLink } from 'lucide-react';
import AppHeader from '../../components/AppHeader';
import {
  seedBundledRepo, listRepos, installRepo, updateRepo, deleteRepo, exportBackupJson, importBackupJson,
} from '../../lib/db';
import type { RepoRecord } from '../../lib/db';

const BUNDLED = [
  '/plugins/index.json',
  '/plugins/python-30-days-index.json',
  '/plugins/path-to-senior-engineer-index.json',
  '/plugins/faang-product-interview-prep-index.json',
];

interface CatalogEntry { url: string; meta: any | null; }

/* --- Provenance / attribution (optional fields; read via structural casts) --- */
type Attribution = { title?: string; authors?: string[]; source_url?: string; license?: string };
type RepoProv = { authors?: string[]; license?: string; repository?: string; source_url?: string; adapted_from?: Attribution[] };

function httpsUrl(u: unknown): string | null {
  if (typeof u !== 'string') return null;
  try { return new URL(u).protocol === 'https:' ? u : null; } catch { return null; }
}
function hostOf(u: string): string { try { return new URL(u).hostname; } catch { return u; } }
function authorsText(authors: unknown, fallback?: unknown): string {
  if (Array.isArray(authors)) {
    const a = authors.filter((x) => typeof x === 'string' && x.trim());
    if (a.length) return a.join(', ');
  }
  return typeof fallback === 'string' ? fallback : '';
}

function LicenseBadge({ license }: { license: string }) {
  return <span className="rounded border border-line bg-ink2 px-1.5 py-0.5 text-[0.6rem] font-medium uppercase tracking-wide text-muted">{license}</span>;
}
function ExtLink({ url, label }: { url: string; label?: string }) {
  const host = hostOf(url);
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`${label || 'Source'}: ${host}`}
      className="inline-flex items-center gap-1 text-azure underline-offset-2 hover:underline">
      {label ? `${label} · ` : ''}{host}<ExternalLink className="h-3 w-3" aria-hidden />
    </a>
  );
}
function AttributionLine({ a }: { a: Attribution }) {
  const author = authorsText(a.authors);
  const src = httpsUrl(a.source_url);
  if (!a.title && !author && !a.license && !src) return null;
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
      {a.title && <span className="text-muted">{a.title}</span>}
      {author && <span>by {author}</span>}
      {a.license && <LicenseBadge license={a.license} />}
      {src && <ExtLink url={src} />}
    </span>
  );
}
function Provenance({ prov, legacyAuthor }: { prov: RepoProv; legacyAuthor?: string }) {
  const author = authorsText(prov.authors, legacyAuthor);
  const repoUrl = httpsUrl(prov.repository);
  const srcUrl = httpsUrl(prov.source_url);
  const adapted = Array.isArray(prov.adapted_from) ? prov.adapted_from.filter((a) => a && typeof a === 'object') : [];
  if (!author && !prov.license && !repoUrl && !srcUrl && adapted.length === 0) return null;
  return (
    <div className="mt-2 flex flex-col gap-1.5 text-xs text-faint">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {author && <span className="text-muted">{author}</span>}
        {prov.license && <LicenseBadge license={prov.license} />}
        {repoUrl && <ExtLink url={repoUrl} label="Repository" />}
        {srcUrl && <ExtLink url={srcUrl} label="Source" />}
      </div>
      {adapted.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-[0.6rem] uppercase tracking-wide">Adapted from</span>
          {adapted.map((a, i) => <AttributionLine key={i} a={a} />)}
        </div>
      )}
    </div>
  );
}

export default function ReposPage() {
  const reduce = useReducedMotion();
  const [repos, setRepos] = useState<RepoRecord[]>([]);
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [repoUrl, setRepoUrl] = useState('');
  const [msg, setMsg] = useState('');
  const [busyUrl, setBusyUrl] = useState<string | null>(null);

  const refresh = async () => { setRepos(await listRepos()); };

  useEffect(() => {
    seedBundledRepo().then(refresh).catch(() => refresh());
    (async () => {
      const entries = await Promise.all(BUNDLED.map(async (url) => {
        try {
          const res = await fetch(url);
          if (!res.ok) throw new Error('fetch failed');
          return { url, meta: await res.json() };
        } catch { return { url, meta: null }; }
      }));
      setCatalog(entries);
    })();
  }, []);

  const install = async (url: string) => {
    if (!url) return;
    setBusyUrl(url);
    setMsg('Installing…');
    try {
      await installRepo(url);
      setMsg('Installed successfully');
      setRepoUrl('');
      await refresh();
    } catch (e: any) {
      setMsg('Error: ' + (e?.message || e));
    } finally {
      setBusyUrl(null);
    }
  };

  const handleExport = async () => {
    const json = await exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'vyuha-backup.json'; a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    try {
      await importBackupJson(text);
      setMsg('Restored');
      await refresh();
    } catch (err: any) { setMsg(err.message || 'restore failed'); }
  };

  const isError = msg.startsWith('Error') || msg.toLowerCase().includes('fail');

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <motion.div initial={{ opacity: 0, y: reduce ? 0 : 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: 'easeOut' }}>
          <p className="eyebrow mb-2">Repos &amp; browse</p>
          <h1 className="display text-2xl font-bold leading-tight text-fg sm:text-4xl">Grow your library.</h1>
          <p className="mt-3 max-w-prose text-sm leading-relaxed text-muted">
            Install course cartridges from the bundled catalog or any HTTPS repository.
            Cartridges are passive data — validated before they touch your device.
          </p>
        </motion.div>

        <AnimatePresence>
          {msg && (
            <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} role="status" aria-live="polite"
              className={`panel mt-6 px-4 py-3 text-sm ${isError ? 'text-coral' : 'text-accent'}`}>
              {msg}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bundled catalog */}
        <section className="mt-10">
          <h2 className="display mb-4 flex items-center gap-2 text-xl font-semibold text-fg">
            <Boxes className="h-5 w-5 text-accent" aria-hidden /> Bundled catalog
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {catalog.map((entry, i) => {
              const m = entry.meta;
              const installed = m && repos.some((r) => r.repo_id === m.repo_id);
              const busy = busyUrl === entry.url;
              return (
                <motion.div key={entry.url} initial={{ opacity: 0, y: reduce ? 0 : 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: i * 0.06, ease: 'easeOut' }} className="panel panel-hover flex flex-col p-5">
                  {m ? (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <div className="display font-semibold leading-snug text-fg">{m.name}</div>
                        {installed && <span className="flex shrink-0 items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[0.65rem] font-semibold text-accent"><Check className="h-3 w-3" aria-hidden /> Installed</span>}
                      </div>
                      <div className="mt-1 text-xs text-faint">v{m.version} · {m.chapters?.length ?? 0} chapters</div>
                      <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">{m.description}</p>
                      <Provenance prov={m as RepoProv} legacyAuthor={m.author} />
                      <motion.button
                        whileTap={reduce ? undefined : { scale: 0.97 }}
                        disabled={busy}
                        onClick={() => install(entry.url)}
                        className={`btn mt-4 px-4 py-2 text-sm ${installed ? 'btn-ghost' : 'btn-primary'}`}
                      >
                        {busy ? 'Installing…' : installed ? <><RefreshCw className="h-4 w-4" aria-hidden /> Update</> : <><Plus className="h-4 w-4" aria-hidden /> Install</>}
                      </motion.button>
                    </>
                  ) : (
                    <div className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center text-sm text-faint">
                      <span>Catalog unavailable offline.</span>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* Add by URL */}
        <section className="mt-12">
          <h2 className="display mb-4 flex items-center gap-2 text-xl font-semibold text-fg">
            <Plus className="h-5 w-5 text-azure" aria-hidden /> Add by URL
          </h2>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://example.com/index.json"
              aria-label="Repository URL"
              inputMode="url"
              className="flex-1 rounded-lg border border-line bg-surface/70 px-3.5 py-2.5 text-sm text-fg placeholder:text-faint focus:border-accent/60"
            />
            <motion.button whileTap={reduce ? undefined : { scale: 0.97 }} disabled={busyUrl === repoUrl || !repoUrl} onClick={() => install(repoUrl)} className="btn btn-primary px-4 py-2.5 text-sm">
              <Plus className="h-4 w-4" aria-hidden /> Install
            </motion.button>
          </div>
          <p className="mt-2 text-xs text-faint">Remote repositories must use HTTPS. Localhost is allowed for development.</p>
        </section>

        {/* Installed repos */}
        <section className="mt-12">
          <h2 className="display mb-4 flex items-center gap-2 text-xl font-semibold text-fg">
            <BookOpen className="h-5 w-5 text-gold" aria-hidden /> Installed repositories
            <span className="rounded-full border border-line bg-surface/60 px-2.5 py-0.5 text-xs font-normal text-muted">{repos.length}</span>
          </h2>
          {repos.length === 0 ? (
            <div className="panel p-8 text-center text-sm text-muted">Nothing installed yet. Pick a cartridge above.</div>
          ) : (
            <div className="flex flex-col gap-2">
              <AnimatePresence initial={false}>
                {repos.map((r) => (
                  <motion.div key={r.repo_id} layout initial={{ opacity: 0, y: reduce ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="panel flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-fg">{r.name}</div>
                      <div className="truncate text-xs text-faint">{r.repo_id} · v{r.version}</div>
                      <Provenance prov={r as RepoProv} legacyAuthor={r.author} />
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <motion.button whileTap={reduce ? undefined : { scale: 0.95 }} onClick={async () => { await updateRepo(r.repo_id); await refresh(); }} className="btn btn-ghost px-3 py-1.5 text-xs">
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Update
                      </motion.button>
                      <motion.button whileTap={reduce ? undefined : { scale: 0.95 }} onClick={async () => { await deleteRepo(r.repo_id); await refresh(); }} className="btn btn-danger px-3 py-1.5 text-xs">
                        <Trash className="h-3.5 w-3.5" aria-hidden /> Delete
                      </motion.button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </section>

        {/* Backup */}
        <section className="mt-12">
          <h2 className="display mb-4 text-xl font-semibold text-fg">Backup</h2>
          <div className="flex flex-wrap gap-3">
            <motion.button whileTap={reduce ? undefined : { scale: 0.97 }} onClick={handleExport} className="btn btn-ghost px-4 py-2.5 text-sm">
              <Download className="h-4 w-4" aria-hidden /> Export JSON
            </motion.button>
            <label className="btn btn-ghost px-4 py-2.5 text-sm">
              <Upload className="h-4 w-4" aria-hidden /> Import JSON
              <input type="file" accept="application/json" className="hidden" onChange={handleImport} />
            </label>
          </div>
        </section>

        <div className="mt-12">
          <Link href="/" className="flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-accent">
            <ArrowRight className="h-4 w-4 rotate-180" aria-hidden /> Back to library
          </Link>
        </div>
      </main>

      <footer className="border-t border-line/60 py-6 text-center text-xs text-faint">
        Offline-first · Your progress stays on this device.
      </footer>
    </div>
  );
}