'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Heart, Zap, Swords, RotateCcw, BookOpen, ArrowRight, CircleCheck, CircleX,
  Copy, Check, House, Volume2, VolumeX, Eye, EyeOff, Skull, Timer,
  Target, Clock, Trophy, Crosshair, ExternalLink,
} from 'lucide-react';
import ExercisePlayer from '../components/exercises/ExercisePlayer';
import LessonIntro from '../components/LessonIntro';
import SessionBar from './SessionBar';
import { listChapters, listRepos, getChapter, saveCard, getCard, cardKey, logAttempt, getSetting, setSetting, getSessionCheckpoint, saveSessionCheckpoint, clearSessionCheckpoint } from '../lib/db';
import type { SessionCheckpoint } from '../lib/db';
import { buildAdaptiveQueue } from '../lib/sessionQueue';
import { getWasm } from '../lib/wasm';
import { updateStreak, todayStr } from '../lib/streak';
import { refreshHearts, deductHeart } from '../lib/hearts';
import { computeXp } from '../lib/xp';
import { selectDaily } from '../lib/seededWeb';
import { isMuted, setMuted as persistMuted } from '../lib/audio';
import type { ExerciseResult } from '../components/exercises/types';

function parseChapter(json: string) { return JSON.parse(json); }

function fsrsRating(correct: boolean, elapsed: number, limit: number): number {
  if (!correct) return 1;
  if (!limit) return 3;
  const lms = limit * 1000;
  if (elapsed <= lms / 4) return 4;
  if (elapsed <= lms / 2) return 3;
  return 2;
}

function isDue(card: any, nowDays: number): boolean {
  if (!card) return true;
  const fsrs = card.fsrs;
  if (!fsrs || fsrs.state === 0) return true;
  return nowDays >= (fsrs.last_review || 0) + (fsrs.scheduled_days || 0);
}

/* --- Provenance / attribution (optional fields; read via structural casts) --- */
type Attribution = { title?: string; authors?: string[]; source_url?: string; license?: string };
type RepoProv = { authors?: string[]; license?: string; repository?: string; source_url?: string };
type PackProv = { author?: string; license?: string; source_url?: string; repository?: string };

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

const MODE_META: Record<string, { label: string; icon: any; tone: string }> = {
  chapter: { label: 'Chapter', icon: BookOpen, tone: 'text-accent' },
  daily: { label: 'Daily', icon: Swords, tone: 'text-accent' },
  rush: { label: 'Rush', icon: Zap, tone: 'text-gold' },
  review: { label: 'Review', icon: RotateCcw, tone: 'text-azure' },
};

export default function Session() {
  const reduce = useReducedMotion();
  const params = useSearchParams();
  const router = useRouter();
  const mode = params.get('mode') || 'chapter';
  const chapterKey = params.get('key') || '';
  const resume = params.get('resume') === '1';

  const [queue, setQueue] = useState<any[]>([]);
  const [idx, setIdx] = useState(0);
  const [hearts, setHearts] = useState(5);
  const [strikes, setStrikes] = useState(0);
  const [score, setScore] = useState(0);
  const [xpTotal, setXpTotal] = useState(0);
  const [results, setResults] = useState<ExerciseResult[]>([]);
  const [phase, setPhase] = useState<'loading' | 'lesson' | 'playing' | 'summary'>('loading');
  const [lesson, setLesson] = useState<any>(null);
  const [modifiers, setModifiers] = useState({ blindSyntax: false, suddenDeath: false, turboClock: false });
  const [dailyGrid, setDailyGrid] = useState<string[]>([]);
  const [elo, setElo] = useState(1200);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ isCorrect: boolean; xp: number; explanation: string } | null>(null);
  const [muted, setMutedState] = useState(false);
  const [copied, setCopied] = useState(false);
  const [chapterAttribution, setChapterAttribution] = useState<Attribution | null>(null);
  const [packProv, setPackProv] = useState<PackProv | null>(null);

  const startedAt = useRef(Date.now());
  const modifiersRef = useRef(modifiers);
  modifiersRef.current = modifiers;
  const pendingAdvanceRef = useRef<null | (() => void)>(null);

  useEffect(() => { setMutedState(isMuted()); }, []);

  useEffect(() => {
    (async () => {
      try {
        const e = await getSetting<number>('elo');
        if (e) setElo(e);
        const h = await getSetting<any>('hearts');
        const refreshed = refreshHearts(h);
        await setSetting('hearts', refreshed);
        setHearts(refreshed.count);

        const mods = await getSetting<any>('modifiers');
        if (mods) setModifiers(mods);

        const allChapters = await listChapters();
        const allRepos = await listRepos();
        const allExs: any[] = [];
        for (const ch of allChapters) {
          const parsed = parseChapter(ch.json);
          for (const ex of parsed.exercises) {
            allExs.push({ repo_id: ch.repo_id, chapter_id: ch.chapter_id, exercise: ex, chapter: ch });
          }
        }

        // Rebuild a queue from compact checkpoint refs; null if any ref is gone.
        const reconstruct = (items: { repo_id: string; chapter_id: string; exercise_id: string }[]) => {
          const out: any[] = [];
          for (const it of items) {
            const found = allExs.find((x) => x.repo_id === it.repo_id && x.chapter_id === it.chapter_id && x.exercise.id === it.exercise_id);
            if (!found) return null;
            out.push(found);
          }
          return out;
        };

        if (resume) {
          const cp = await getSessionCheckpoint();
          const rq = cp && cp.mode === mode ? reconstruct(cp.items) : null;
          if (cp && rq && cp.idx < rq.length) {
            setQueue(rq);
            setIdx(cp.idx);
            setResults(cp.results || []);
            setHearts(cp.hearts);
            setStrikes(cp.strikes);
            setScore(cp.score);
            setXpTotal(cp.xpTotal);
            setDailyGrid(cp.dailyGrid || []);
            startedAt.current = cp.startedAt || Date.now();
            setLesson(null);
            setPhase('playing'); // resume skips the lesson
            return;
          }
          try { await clearSessionCheckpoint(); } catch {} // missing/corrupt → normal load
        }

        let q: any[] = [];
        let loadedLesson: any = null;
        if (mode === 'chapter') {
          const ch = await getChapter(chapterKey);
          if (!ch) throw new Error('chapter not found');
          const parsed = parseChapter(ch.json);
          q = parsed.exercises.map((ex: any) => ({ repo_id: ch.repo_id, chapter_id: ch.chapter_id, exercise: ex, chapter: ch }));
          loadedLesson = parsed.lesson || null;
          setChapterAttribution((parsed.meta?.attribution as Attribution) || null);
          const repo = allRepos.find((r) => r.repo_id === ch.repo_id);
          if (repo) {
            const rp = repo as RepoProv;
            setPackProv({ author: authorsText(rp.authors, repo.author), license: rp.license, source_url: rp.source_url, repository: rp.repository });
          }
        } else if (mode === 'rush') {
          const count = Math.min(20, allExs.length);
          const order = await buildAdaptiveQueue(allExs.map((x) => ({ elo: x.exercise.elo, concept_tag: x.exercise.concept_tag })), e || elo, count);
          q = order.map((i) => allExs[i]).filter(Boolean);
        } else if (mode === 'daily') {
          const ids = allExs.map((x) => x.exercise.id);
          const chosenIds = new Set(selectDaily(ids, todayStr(), 5, (x: string) => x));
          q = allExs.filter((x) => chosenIds.has(x.exercise.id));
          if (q.length < 5) q = allExs.slice(0, 5);
        } else if (mode === 'review') {
          const mod: any = await import('../lib/db');
          const cards = await mod.getDueCards(Math.floor(Date.now() / 86400000));
          const nowDays = Math.floor(Date.now() / 86400000);
          const due = cards.filter((c: any) => isDue(c, nowDays));
          for (const c of due) {
            const ch = allChapters.find((x) => x.repo_id === c.repo_id && x.chapter_id === c.chapter_id);
            if (!ch) continue;
            const parsed = parseChapter(ch.json);
            const ex = parsed.exercises.find((e: any) => e.id === c.exercise_id);
            if (ex) q.push({ repo_id: c.repo_id, chapter_id: c.chapter_id, exercise: ex, chapter: ch });
          }
          const order = await buildAdaptiveQueue(q.map((x) => ({ elo: x.exercise.elo, concept_tag: x.exercise.concept_tag })), e || elo, q.length);
          q = order.map((i) => q[i]).filter(Boolean);
        }

        if (mode === 'rush' || mode === 'daily') {
          setHearts(modifiers.suddenDeath ? 1 : 5);
          setStrikes(0);
        }
        if (mode === 'chapter') {
          setHearts(modifiers.suddenDeath ? 1 : 5);
        }

        try { await clearSessionCheckpoint(); } catch {} // fresh session supersedes any old checkpoint (before autosave kicks in)
        setQueue(q);
        setLesson(loadedLesson);
        setPhase(mode === 'chapter' && loadedLesson ? 'lesson' : 'playing');
        startedAt.current = Date.now();
      } catch (e: any) {
        setError(e.message || 'failed to load');
        setPhase('summary');
      }
    })();
  }, [mode, chapterKey, resume]);

  const current = queue[idx];

  const handleResult = async (r: ExerciseResult) => {
    const ex = current.exercise;
    const repoId = current.repo_id;
    const chapterId = current.chapter_id;
    const elapsed = r.responseTimeMs;
    const qLen = queue.length;

    await logAttempt({
      key: `${repoId}:${chapterId}:${ex.id}`,
      repo_id: repoId,
      chapter_id: chapterId,
      exercise_id: ex.id,
      correct: r.isCorrect,
      elapsed_ms: elapsed,
      rating: 0,
      timestamp: Date.now(),
    });

    // Elo update (Rust owns the math; TS fallback only)
    let newElo = elo;
    try {
      const wasm = await getWasm();
      newElo = wasm.elo_update(elo, ex.elo, r.isCorrect, 32);
    } catch {
      const expected = 1 / (1 + Math.pow(10, (ex.elo - elo) / 400));
      newElo = elo + 32 * ((r.isCorrect ? 1 : 0) - expected);
    }
    setElo(newElo);
    await setSetting('elo', newElo);

    // FSRS card update
    const key = cardKey(repoId, chapterId, ex.id);
    const existing = await getCard(key);
    const nowDays = Math.floor(Date.now() / 86400000);
    const rating = fsrsRating(r.isCorrect, elapsed, ex.time_limit_sec || 0);
    try {
      const wasm = await getWasm();
      const cardJson = existing ? JSON.stringify(existing.fsrs) : JSON.stringify({});
      const newCard = JSON.parse(wasm.fsrs_review(cardJson, rating, nowDays));
      await saveCard(key, repoId, chapterId, ex.id, newCard);
    } catch {
      await saveCard(key, repoId, chapterId, ex.id, { state: r.isCorrect ? 2 : 1, stability: r.isCorrect ? 2 : 1, difficulty: 5, scheduled_days: r.isCorrect ? 2 : 1, last_review: nowDays, reps: 1, lapses: r.isCorrect ? 0 : 1, elapsed_days: 0 });
    }

    if (mode === 'daily') {
      setDailyGrid((g) => [...g, r.isCorrect ? '🟩' : '🟥']);
    }

    const xp = computeXp(ex.elo, r.isCorrect, modifiersRef.current);
    setResults((prev) => [...prev, { ...r, xpEarned: xp }]);
    setXpTotal((x) => x + xp);
    if (r.isCorrect) setScore((s) => s + 1);

    // Decide what happens next, but hold it until the learner continues.
    const advance = () => setIdx((i) => {
      if (i + 1 >= qLen) setPhase('summary');
      return i + 1;
    });

    let failed = false;
    if (!r.isCorrect) {
      if (mode === 'chapter') {
        const h = deductHeart({ count: hearts, date: '', lastRegen: 0 });
        setHearts(h.count);
        await setSetting('hearts', { ...h, date: new Date().toISOString().slice(0, 10), lastRegen: Date.now() });
        if (h.count <= 0) {
          failed = true;
        } else {
          setQueue((q) => [...q, current]); // retry missed exercise at the end
        }
      } else if (mode === 'rush') {
        const ns = strikes + 1;
        setStrikes(ns);
        if (ns >= 3) failed = true;
      }
    }

    pendingAdvanceRef.current = failed ? () => setPhase('summary') : advance;
    setFeedback({ isCorrect: r.isCorrect, xp, explanation: ex.explanation || '' });
  };

  const continueNext = useCallback(() => {
    const fn = pendingAdvanceRef.current;
    pendingAdvanceRef.current = null;
    setFeedback(null);
    if (fn) fn();
  }, []);

  // Enter advances the feedback card (ignore key-repeat so holding Enter can't cascade).
  useEffect(() => {
    if (!feedback) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); continueNext(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [feedback, continueNext]);

  // Puzzle Rush global timer
  useEffect(() => {
    if (mode !== 'rush' || phase !== 'playing') return;
    const t = setTimeout(() => setPhase('summary'), 3 * 60 * 1000);
    return () => clearTimeout(t);
  }, [mode, phase]);

  // Update streak on completion, and retire the checkpoint once a session ends.
  useEffect(() => {
    if (phase !== 'summary') return;
    clearSessionCheckpoint().catch(() => {});
    (async () => {
      const prev = await getSetting<any>('streak');
      const next = updateStreak(prev);
      await setSetting('streak', next);
    })();
  }, [phase]);

  // Autosave a resumable checkpoint while actively playing (not mid-feedback).
  useEffect(() => {
    if (phase !== 'playing' || queue.length === 0 || feedback) return;
    const cp: Omit<SessionCheckpoint, 'updatedAt'> = {
      mode: mode as SessionCheckpoint['mode'],
      chapterKey: mode === 'chapter' ? chapterKey : undefined,
      items: queue.map((x) => ({ repo_id: x.repo_id, chapter_id: x.chapter_id, exercise_id: x.exercise.id })),
      idx,
      results,
      hearts,
      strikes,
      score,
      xpTotal,
      dailyGrid,
      startedAt: startedAt.current,
    };
    saveSessionCheckpoint(cp).catch(() => {});
  }, [phase, queue, idx, feedback, results, hearts, strikes, score, xpTotal, dailyGrid, mode, chapterKey]);

  const toggleMute = () => {
    const next = !muted;
    persistMuted(next);
    setMutedState(next);
  };

  /* ---------------------------------------------------------------- loading */
  if (phase === 'loading') {
    return (
      <SessionBar>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-16 text-muted">
          <motion.span
            className="h-8 w-8 rotate-45 border-2 border-accent/70"
            animate={reduce ? { opacity: [0.4, 1, 0.4] } : { rotate: [45, 225, 405], opacity: [0.5, 1, 0.5] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            aria-hidden
          />
          <p className="text-sm">{error ? `Error: ${error}` : 'Loading session…'}</p>
        </div>
      </SessionBar>
    );
  }

  /* ----------------------------------------------------------------- lesson */
  if (phase === 'lesson') {
    return <SessionBar><LessonIntro lesson={lesson} attribution={chapterAttribution} pack={packProv} onStart={() => { setPhase('playing'); startedAt.current = Date.now(); }} /></SessionBar>;
  }

  /* ---------------------------------------------------------------- summary */
  if (phase === 'summary') {
    const total = results.length;
    const correct = results.filter((r) => r.isCorrect).length;
    const acc = total ? Math.round((correct / total) * 100) : 0;
    const avgMs = total ? Math.round(results.reduce((a, b) => a + b.responseTimeMs, 0) / total) : 0;
    const shareGrid = mode === 'daily' ? `Vyuha Daily ${todayStr()} ${dailyGrid.join('')} | ${(avgMs / 1000).toFixed(1)}s | +${xpTotal} XP` : '';
    const heading = error ? 'Session unavailable' : (mode === 'chapter' && hearts <= 0) ? 'Out of hearts' : (mode === 'rush' && strikes >= 3) ? 'Struck out' : 'Session complete';
    const C = 2 * Math.PI * 34;

    const stats = [
      { label: 'XP earned', value: `+${xpTotal}`, icon: Zap, tone: 'text-gold' },
      { label: 'Accuracy', value: `${acc}%`, icon: Target, tone: 'text-accent' },
      { label: 'Avg time', value: `${(avgMs / 1000).toFixed(2)}s`, icon: Clock, tone: 'text-azure' },
      { label: 'Score', value: `${score}/${total}`, icon: Trophy, tone: 'text-fg' },
    ];

    const copyShare = async () => {
      try { await navigator.clipboard.writeText(shareGrid); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch {}
    };

    const nextActions: Record<string, { href: string; label: string; icon: any; primary?: boolean }[]> = {
      chapter: [
        { href: '/', label: 'Choose next chapter', icon: BookOpen, primary: true },
        { href: '/play?mode=daily', label: 'Daily Hunt', icon: Swords },
      ],
      review: [
        { href: '/play?mode=review', label: 'Review again', icon: RotateCcw, primary: true },
        { href: '/', label: 'Library', icon: House },
      ],
      rush: [
        { href: '/play?mode=rush', label: 'Try Rush again', icon: Zap, primary: true },
        { href: '/play?mode=daily', label: 'Daily Hunt', icon: Swords },
      ],
      daily: [
        { href: '/play?mode=review', label: 'Review', icon: RotateCcw, primary: true },
        { href: '/', label: 'Library', icon: House },
      ],
    };
    const actions = nextActions[mode] || [{ href: '/', label: 'Library', icon: House, primary: true }];

    return (
      <SessionBar>
      <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
        <motion.div initial={{ opacity: 0, y: reduce ? 0 : 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
          <p className="eyebrow mb-2">{MODE_META[mode]?.label || 'Session'} results</p>
          <h1 className="display text-3xl font-bold text-fg">{heading}</h1>

          {error ? (
            <div className="panel mt-6 flex items-start gap-3 border-l-4 border-l-coral p-5 text-sm text-coral" role="alert">
              <CircleX className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <span>{error}</span>
            </div>
          ) : (
            <>
              <div className="mt-8 flex flex-col items-center gap-6 sm:flex-row sm:items-center">
                {/* Accuracy ring — pure geometry */}
                <div className="relative h-28 w-28 shrink-0">
                  <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
                    <circle cx="40" cy="40" r="34" fill="none" stroke="var(--color-line)" strokeWidth="6" />
                    <motion.circle
                      cx="40" cy="40" r="34" fill="none" stroke="var(--color-accent)" strokeWidth="6" strokeLinecap="round"
                      strokeDasharray={C}
                      initial={{ strokeDashoffset: C }}
                      animate={{ strokeDashoffset: C * (1 - acc / 100) }}
                      transition={{ duration: 0.9, ease: 'easeOut', delay: 0.2 }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="display text-2xl font-bold text-fg">{acc}%</span>
                    <span className="text-[0.65rem] uppercase tracking-widest text-faint">accuracy</span>
                  </div>
                </div>

                <div className="grid w-full grid-cols-2 gap-3">
                  {stats.map((s, i) => (
                    <motion.div
                      key={s.label}
                      initial={{ opacity: 0, y: reduce ? 0 : 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: 0.15 + i * 0.07 }}
                      className="panel p-4"
                    >
                      <div className={`flex items-center gap-1.5 text-xs text-faint`}>
                        <s.icon className={`h-3.5 w-3.5 ${s.tone}`} aria-hidden /> {s.label}
                      </div>
                      <div className={`display mt-1 text-xl font-bold ${s.tone}`}>{s.value}</div>
                    </motion.div>
                  ))}
                </div>
              </div>

              {mode === 'daily' && dailyGrid.length > 0 && (
                <div className="panel mt-6 p-5">
                  <div className="eyebrow mb-3">Today&apos;s grid</div>
                  <div className="flex gap-1.5">
                    {dailyGrid.map((g, i) => (
                      <motion.span
                        key={i}
                        initial={{ scale: reduce ? 1 : 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 22, delay: 0.3 + i * 0.08 }}
                        className={`h-6 w-6 rounded-[5px] ${g === '🟩' ? 'bg-accent2' : 'bg-coral'}`}
                        aria-label={g === '🟩' ? 'correct' : 'incorrect'}
                      />
                    ))}
                  </div>
                  <pre className="code mt-4 overflow-auto p-3 text-xs text-muted">{shareGrid}</pre>
                  <motion.button whileTap={reduce ? undefined : { scale: 0.97 }} onClick={copyShare} className="btn btn-primary mt-3 px-4 py-2 text-sm">
                    {copied ? <Check className="h-4 w-4" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
                    {copied ? 'Copied' : 'Copy'}
                  </motion.button>
                </div>
              )}
            </>
          )}

          <div className="mt-8 flex flex-wrap gap-2">
            {actions.map((a) => {
              const ActionIcon = a.icon;
              return (
                <motion.div key={a.label} whileTap={reduce ? undefined : { scale: 0.97 }}>
                  <Link href={a.href} className={`btn px-5 py-2.5 text-sm ${a.primary ? 'btn-primary' : 'btn-ghost'}`}>
                    <ActionIcon className="h-4 w-4" aria-hidden /> {a.label}
                  </Link>
                </motion.div>
              );
            })}
            <motion.div whileTap={reduce ? undefined : { scale: 0.97 }}>
              <Link href="/" className="btn btn-ghost px-5 py-2.5 text-sm">
                <House className="h-4 w-4" aria-hidden /> Home
              </Link>
            </motion.div>
          </div>
        </motion.div>
      </div>
      </SessionBar>
    );
  }

  /* ----------------------------------------------------------------- playing */
  if (!current) {
    return (
      <SessionBar>
        <div className="mx-auto max-w-2xl px-4 py-16 text-center text-muted">
          <p>No exercises available.</p>
          <button onClick={() => router.push('/')} className="btn btn-ghost mt-4 px-4 py-2 text-sm">Home</button>
        </div>
      </SessionBar>
    );
  }

  const ex = current.exercise;
  const exAttribution = (ex?.attribution || null) as Attribution | null;
  const exAuthor = exAttribution ? authorsText(exAttribution.authors) : '';
  const exSrc = exAttribution ? httpsUrl(exAttribution.source_url) : null;
  const showExCredit = !!(exAttribution && (exAttribution.title || exAuthor || exSrc || exAttribution.license));
  const timeLimit = modifiers.turboClock ? Math.round((ex.time_limit_sec || 0) * 0.6) : (ex.time_limit_sec || null);
  const meta = MODE_META[mode] || MODE_META.chapter;
  const ModeIcon = meta.icon;
  const progress = queue.length ? Math.round((idx / queue.length) * 100) : 0;

  const modButtons = [
    { key: 'blindSyntax' as const, label: 'Blind Syntax 1.5x', icon: modifiers.blindSyntax ? EyeOff : Eye },
    { key: 'suddenDeath' as const, label: 'Sudden Death 2.0x', icon: Skull },
    { key: 'turboClock' as const, label: 'Turbo Clock 1.4x', icon: Timer },
  ];

  return (
    <SessionBar>
      <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6">
        {/* Status bar */}
        <div className="flex items-center justify-between gap-3">
          <span className={`flex items-center gap-1.5 rounded-full border border-line bg-surface/60 px-3 py-1 text-xs font-medium ${meta.tone}`}>
            <ModeIcon className="h-3.5 w-3.5" aria-hidden /> {meta.label}
          </span>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1" aria-label={`Hearts: ${hearts} of 5`} role="img">
              {Array.from({ length: 5 }).map((_, i) => (
                <motion.span key={i} animate={{ scale: i < hearts ? 1 : 0.75, opacity: i < hearts ? 1 : 0.22 }} transition={{ type: 'spring', stiffness: 400, damping: 20 }}>
                  <Heart className={`h-4 w-4 ${i < hearts ? 'text-coral' : 'text-faint'}`} fill={i < hearts ? 'currentColor' : 'none'} aria-hidden />
                </motion.span>
              ))}
            </div>
            {mode === 'rush' && (
              <div className="flex items-center gap-1" aria-label={`Strikes: ${strikes} of 3`} role="img">
                {Array.from({ length: 3 }).map((_, i) => (
                  <span key={i} className={`h-2 w-2 rotate-45 ${i < strikes ? 'bg-coral' : 'bg-line2'}`} aria-hidden />
                ))}
              </div>
            )}
            <button onClick={toggleMute} className="btn btn-ghost h-8 w-8 rounded-full! p-0" aria-label={muted ? 'Unmute sound' : 'Mute sound'}>
              {muted ? <VolumeX className="h-4 w-4" aria-hidden /> : <Volume2 className="h-4 w-4" aria-hidden />}
            </button>
          </div>
        </div>

        {/* Progress */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs text-faint">
            <span className="flex items-center gap-1.5"><Crosshair className="h-3.5 w-3.5" aria-hidden /> Question {idx + 1} of {queue.length}</span>
            <span>{progress}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface2">
            <motion.div className="h-full rounded-full bg-gradient-to-r from-accent2 to-accent" animate={{ width: `${progress}%` }} transition={{ duration: 0.4, ease: 'easeOut' }} />
          </div>
        </div>

        {/* Active exercise */}
        <div className="panel hud mt-5 p-5 sm:p-6">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${idx}-${ex.id}`}
              initial={{ opacity: 0, y: reduce ? 0 : 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduce ? 0 : -12 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <ExercisePlayer
                exercise={ex}
                blindSyntax={modifiers.blindSyntax}
                timeLimitSec={timeLimit}
                onResult={handleResult}
              />
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Feedback / result state */}
        <AnimatePresence>
          {feedback && (
            <motion.div
              initial={{ opacity: 0, y: reduce ? 0 : 12, scale: reduce ? 1 : 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: reduce ? 0 : 8 }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              role="status"
              aria-live="polite"
              className={`panel mt-4 border-l-4 p-4 ${feedback.isCorrect ? 'border-l-accent' : 'border-l-coral'}`}
            >
              <div className="flex items-start gap-3">
                {feedback.isCorrect
                  ? <CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden />
                  : <CircleX className="mt-0.5 h-5 w-5 shrink-0 text-coral" aria-hidden />}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="display font-semibold text-fg">{feedback.isCorrect ? 'Correct' : 'Not quite'}</span>
                    {feedback.xp > 0 && <span className="rounded-full bg-gold/15 px-2 py-0.5 text-xs font-semibold text-gold">+{feedback.xp} XP</span>}
                  </div>
                  {feedback.explanation && <p className="mt-1 text-sm leading-relaxed text-muted">{feedback.explanation}</p>}
                  {showExCredit && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[0.7rem] text-faint">
                      {exAttribution!.title && <span className="text-muted">{exAttribution!.title}</span>}
                      {exAuthor && <span>by {exAuthor}</span>}
                      {exAttribution!.license && (
                        <span className="rounded border border-line bg-ink2 px-1.5 py-0.5 text-[0.6rem] uppercase tracking-wide text-muted">{exAttribution!.license}</span>
                      )}
                      {exSrc && (
                        <a href={exSrc} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-azure underline-offset-2 hover:underline">
                          {hostOf(exSrc)}<ExternalLink className="h-3 w-3" aria-hidden />
                        </a>
                      )}
                    </div>
                  )}
                </div>
                <motion.button whileTap={reduce ? undefined : { scale: 0.96 }} onClick={continueNext} className="btn btn-primary shrink-0 px-4 py-2 text-sm">
                  Continue <ArrowRight className="h-4 w-4" aria-hidden />
                </motion.button>
              </div>
              <p className="mt-2 pl-8 text-xs text-faint">Press Enter to continue</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Modifiers */}
        <div className="mt-5 flex flex-wrap gap-2">
          {modButtons.map((m) => {
            const active = modifiers[m.key];
            const Icon = m.icon;
            return (
              <motion.button
                key={m.key}
                whileTap={reduce ? undefined : { scale: 0.96 }}
                onClick={() => setModifiers((prev) => ({ ...prev, [m.key]: !prev[m.key] }))}
                aria-pressed={active}
                className={`btn px-3 py-1.5 text-xs ${active ? 'btn-primary' : 'btn-ghost'}`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden /> {m.label}
              </motion.button>
            );
          })}
        </div>
      </div>
    </SessionBar>
  );
}