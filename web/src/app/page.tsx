'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'motion/react';
import { Search, Swords, Zap, RotateCcw, ArrowRight, Layers, Play, X } from 'lucide-react';
import AppHeader from '../components/AppHeader';
import CourseCover from '../components/CourseCover';
import { seedBundledRepo, listRepos, listChapters, getDueCards, getSessionCheckpoint, clearSessionCheckpoint } from '../lib/db';
import type { RepoRecord, ChapterRecord, CardRecord, SessionCheckpoint } from '../lib/db';

function isDue(card: CardRecord, nowDays: number): boolean {
  const f = card?.fsrs;
  if (!f || f.state === 0) return true;
  return nowDays >= (f.last_review || 0) + (f.scheduled_days || 0);
}

interface ChapterStats { exerciseCount: number; progress: number; due: number; }

/* Provenance fields are optional and may be added to db types separately;
   read them through a structural cast so this works regardless. */
type RepoProv = { authors?: string[]; license?: string };
function authorsText(authors: unknown, fallback?: unknown): string {
  if (Array.isArray(authors)) {
    const a = authors.filter((x) => typeof x === 'string' && x.trim());
    if (a.length) return a.join(', ');
  }
  return typeof fallback === 'string' ? fallback : '';
}

export default function Library() {
  const reduce = useReducedMotion();
  const [repos, setRepos] = useState<RepoRecord[]>([]);
  const [chapters, setChapters] = useState<ChapterRecord[]>([]);
  const [stats, setStats] = useState<Record<string, ChapterStats>>({});
  const [dueCount, setDueCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [checkpoint, setCheckpoint] = useState<SessionCheckpoint | null>(null);

  useEffect(() => {
    (async () => {
      try {
        await seedBundledRepo();
        const [rs, chs] = await Promise.all([listRepos(), listChapters()]);
        setRepos(rs);
        setChapters(chs);
        const nowDays = Math.floor(Date.now() / 86400000);
        const cards = await getDueCards(nowDays);
        const next: Record<string, ChapterStats> = {};
        for (const ch of chs) {
          let exerciseCount = 0;
          try { exerciseCount = (JSON.parse(ch.json).exercises || []).length; } catch {}
          const chCards = cards.filter((c) => c.repo_id === ch.repo_id && c.chapter_id === ch.chapter_id);
          const practiced = chCards.filter((c) => (c.fsrs?.reps || 0) > 0).length;
          const due = chCards.filter((c) => isDue(c, nowDays)).length;
          const progress = exerciseCount ? Math.round((Math.min(practiced, exerciseCount) / exerciseCount) * 100) : 0;
          next[ch.key] = { exerciseCount, progress, due };
        }
        setStats(next);
        setDueCount(cards.filter((c) => isDue(c, nowDays)).length);
        const cp = await getSessionCheckpoint();
        setCheckpoint(cp || null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return chapters;
    return chapters.filter((c) =>
      c.title.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      c.difficulty.toLowerCase().includes(q) ||
      (c.tags || []).some((t) => t.toLowerCase().includes(q))
    );
  }, [chapters, query]);

  const groups = useMemo(() => {
    const byRepo = repos
      .map((r) => ({ repo: r, items: filtered.filter((c) => c.repo_id === r.repo_id) }))
      .filter((g) => g.items.length > 0);
    const seen = new Set(byRepo.flatMap((g) => g.items.map((c) => c.key)));
    const orphans = filtered.filter((c) => !seen.has(c.key));
    if (orphans.length) byRepo.push({ repo: { repo_id: '_other', name: 'Other courses' } as RepoRecord, items: orphans });
    return byRepo;
  }, [repos, filtered]);

  const modes = [
    { href: '/play?mode=daily', icon: Swords, label: 'Daily Hunt', tone: 'text-accent' },
    { href: '/play?mode=rush', icon: Zap, label: 'Puzzle Rush', tone: 'text-gold' },
    { href: '/play?mode=review', icon: RotateCcw, label: 'Review', tone: 'text-azure', badge: dueCount },
  ];

  const discardCheckpoint = async () => {
    try { await clearSessionCheckpoint(); } catch {}
    setCheckpoint(null);
  };
  const resumeModeLabel: Record<string, string> = { chapter: 'chapter', daily: 'Daily Hunt', rush: 'Puzzle Rush', review: 'Review' };
  const resumeHref = checkpoint
    ? `/play?resume=1&mode=${checkpoint.mode}${checkpoint.mode === 'chapter' && checkpoint.chapterKey ? `&key=${encodeURIComponent(checkpoint.chapterKey)}` : ''}`
    : '/';

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {/* Hero */}
        <motion.div initial={{ opacity: 0, y: reduce ? 0 : 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: 'easeOut' }}>
          <p className="eyebrow mb-2">Your library</p>
          <h1 className="display text-2xl font-bold leading-tight text-fg sm:text-4xl">What will you learn today?</h1>
        </motion.div>

        {/* Resume saved session */}
        {checkpoint && (
          <motion.div
            initial={{ opacity: 0, y: reduce ? 0 : 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="panel mt-6 flex flex-wrap items-center gap-3 border-l-4 border-l-accent p-4"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-ink2 text-accent">
              <Play className="h-4 w-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <div className="display text-sm font-semibold text-fg">Resume {resumeModeLabel[checkpoint.mode] || 'session'}</div>
              <div className="text-xs text-faint">Question {checkpoint.idx + 1} of {checkpoint.items.length}</div>
            </div>
            <div className="flex items-center gap-2">
              <Link href={resumeHref} className="btn btn-primary px-4 py-2 text-sm">
                Resume <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <motion.button whileTap={reduce ? undefined : { scale: 0.96 }} onClick={discardCheckpoint} className="btn btn-ghost px-3 py-2 text-sm" aria-label="Discard saved session">
                <X className="h-4 w-4" aria-hidden /> Discard
              </motion.button>
            </div>
          </motion.div>
        )}

        {/* Quick modes */}
        <motion.div initial={{ opacity: 0, y: reduce ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.06, ease: 'easeOut' }} className="mt-6 grid grid-cols-3 gap-2 sm:gap-3">
          {modes.map((m) => {
            const Icon = m.icon;
            return (
              <Link key={m.href} href={m.href} className="panel panel-hover flex items-center gap-2.5 px-3 py-2.5 sm:px-4">
                <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-ink2 ${m.tone}`}>
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="display block truncate text-sm font-semibold text-fg">{m.label}</span>
                  <span className="block text-[0.65rem] text-faint">{m.badge != null ? `${m.badge} due` : 'Jump in'}</span>
                </span>
              </Link>
            );
          })}
        </motion.div>

        {/* Toolbar */}
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" aria-hidden />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search courses…"
              aria-label="Search courses"
              className="w-full rounded-lg border border-line bg-surface/70 py-2.5 pl-9 pr-3 text-sm text-fg placeholder:text-faint focus:border-accent/60"
            />
          </div>
          <Link href="/repos" className="flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-accent">
            <Layers className="h-4 w-4" aria-hidden /> Browse repositories <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>

        {/* Library body */}
        {loading ? (
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-[3/4] rounded-xl bg-surface2" />
                <div className="mt-2 h-3.5 w-4/5 rounded bg-surface2" />
                <div className="mt-1.5 h-3 w-1/2 rounded bg-surface2" />
              </div>
            ))}
          </div>
        ) : chapters.length === 0 ? (
          <div className="panel mt-6 flex flex-col items-center gap-4 p-12 text-center">
            <svg viewBox="0 0 32 32" className="h-14 w-14 text-line2" aria-hidden fill="none">
              <path d="M16 2 30 16 16 30 2 16Z" stroke="currentColor" strokeWidth="1.4" opacity="0.6" />
              <path d="M16 8 24 16 16 24 8 16Z" fill="currentColor" opacity="0.5" />
            </svg>
            <div>
              <p className="display text-lg font-semibold text-fg">Your library is empty</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted">Install a course cartridge to start building your library. Everything runs offline once installed.</p>
            </div>
            <Link href="/repos" className="btn btn-primary px-5 py-2.5 text-sm">Browse repositories <ArrowRight className="h-4 w-4" aria-hidden /></Link>
          </div>
        ) : filtered.length === 0 ? (
          <div className="panel mt-6 p-10 text-center text-sm text-muted">No courses match “{query}”.</div>
        ) : (
          <div className="mt-6 flex flex-col gap-10">
            {groups.map((g) => {
              const prov = g.repo as RepoProv;
              const packAuthor = authorsText(prov.authors, g.repo.author);
              return (
              <section key={g.repo.repo_id}>
                <div className="mb-4 flex items-center justify-between border-b border-line/60 pb-2">
                  <h2 className="display flex items-center gap-2 text-lg font-semibold text-fg">
                    {g.repo.name}
                    <span className="rounded-full border border-line bg-surface/60 px-2 py-0.5 text-xs font-normal text-muted">{g.items.length}</span>
                  </h2>
                  <Link href="/repos" className="text-xs text-faint transition-colors hover:text-accent">Manage</Link>
                </div>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {g.items.map((ch, i) => {
                    const s = stats[ch.key] || { exerciseCount: 0, progress: 0, due: 0 };
                    return (
                      <motion.div
                        key={ch.key}
                        initial={{ opacity: 0, y: reduce ? 0 : 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: Math.min(i * 0.04, 0.3), ease: 'easeOut' }}
                      >
                        <Link href={`/play?mode=chapter&key=${encodeURIComponent(ch.key)}`} className="group block focus-visible:outline-none">
                          <CourseCover
                            seedKey={ch.key}
                            title={ch.title}
                            category={ch.category}
                            difficulty={ch.difficulty}
                            exerciseCount={s.exerciseCount}
                            progress={s.progress}
                            due={s.due}
                            license={prov.license}
                          />
                          <div className="mt-2.5 line-clamp-2 text-sm font-medium leading-snug text-fg transition-colors group-hover:text-accent">{ch.title}</div>
                          <div className="mt-0.5 text-xs text-faint">{ch.category} · ~{ch.estimated_minutes}m</div>
                          {packAuthor && <div className="mt-1 truncate text-[0.65rem] text-faint">{packAuthor}</div>}
                        </Link>
                      </motion.div>
                    );
                  })}
                </div>
              </section>
              );
            })}
          </div>
        )}
      </main>

      <footer className="border-t border-line/60 py-6 text-center text-xs text-faint">
        Offline-first · Your progress stays on this device.
      </footer>
    </div>
  );
}