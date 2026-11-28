'use client';
import { useEffect, useState, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import ExercisePlayer from '../components/exercises/ExercisePlayer';
import LessonIntro from '../components/LessonIntro';
import { listChapters, getChapter, saveCard, getCard, cardKey, logAttempt, getSetting, setSetting } from '../lib/db';
import { getWasm } from '../lib/wasm';
import { updateStreak, todayStr } from '../lib/streak';
import { refreshHearts, deductHeart } from '../lib/hearts';
import { computeXp } from '../lib/xp';
import { selectDaily } from '../lib/seededWeb';
import { playCorrect, playWrong } from '../lib/audio';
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

export default function Session() {
  const params = useSearchParams();
  const router = useRouter();
  const mode = params.get('mode') || 'chapter';
  const chapterKey = params.get('key') || '';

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

  const startedAt = useRef(Date.now());
  const modifiersRef = useRef(modifiers);
  modifiersRef.current = modifiers;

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
        const allExs: any[] = [];
        for (const ch of allChapters) {
          const parsed = parseChapter(ch.json);
          for (const ex of parsed.exercises) {
            allExs.push({ repo_id: ch.repo_id, chapter_id: ch.chapter_id, exercise: ex, chapter: ch });
          }
        }

        let q: any[] = [];
        let loadedLesson: any = null;
        if (mode === 'chapter') {
          const ch = await getChapter(chapterKey);
          if (!ch) throw new Error('chapter not found');
          const parsed = parseChapter(ch.json);
          q = parsed.exercises.map((ex: any) => ({ repo_id: ch.repo_id, chapter_id: ch.chapter_id, exercise: ex, chapter: ch }));
          loadedLesson = parsed.lesson || null;
        } else if (mode === 'rush') {
          q = [...allExs].sort((a, b) => a.exercise.elo - b.exercise.elo);
        } else if (mode === 'daily') {
          const ids = allExs.map((x) => x.exercise.id);
          const chosenIds = new Set(selectDaily(ids, todayStr(), 5, (x: string) => x));
          q = allExs.filter((x) => chosenIds.has(x.exercise.id));
          // ensure 5
          if (q.length < 5) q = allExs.slice(0, 5);
        } else if (mode === 'review') {
          const mod: any = await import('../lib/db');
          const cards = await mod.getDueCards(Math.floor(Date.now()/86400000));
          const nowDays = Math.floor(Date.now() / 86400000);
          const due = cards.filter((c: any) => isDue(c, nowDays));
          for (const c of due) {
            const ch = allChapters.find((x) => x.repo_id === c.repo_id && x.chapter_id === c.chapter_id);
            if (!ch) continue;
            const parsed = parseChapter(ch.json);
            const ex = parsed.exercises.find((e: any) => e.id === c.exercise_id);
            if (ex) q.push({ repo_id: c.repo_id, chapter_id: c.chapter_id, exercise: ex, chapter: ch });
          }
        }

        if (mode === 'rush' || mode === 'daily') {
          setHearts(modifiers.suddenDeath ? 1 : 5);
          setStrikes(0);
        }
        if (mode === 'chapter') {
          setHearts(modifiers.suddenDeath ? 1 : 5);
        }

        setQueue(q);
        setLesson(loadedLesson);
        setPhase(mode === 'chapter' && loadedLesson ? 'lesson' : 'playing');
        startedAt.current = Date.now();
      } catch (e: any) {
        setError(e.message || 'failed to load');
        setPhase('summary');
      }
    })();
  }, [mode, chapterKey]);

  const current = queue[idx];

  const handleResult = async (r: ExerciseResult) => {
    const ex = current.exercise;
    const repoId = current.repo_id;
    const chapterId = current.chapter_id;
    const elapsed = r.responseTimeMs;

    // log attempt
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

    // Elo update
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

    // Daily grid
    if (mode === 'daily') {
      setDailyGrid((g) => [...g, r.isCorrect ? '🟩' : '🟥']);
    }

    const xp = computeXp(ex.elo, r.isCorrect, modifiersRef.current);

    setResults((prev) => [...prev, { ...r, xpEarned: xp }]);
    setXpTotal((x) => x + xp);
    if (r.isCorrect) setScore((s) => s + 1);

    // hearts/strikes
    if (!r.isCorrect) {
      if (mode === 'chapter') {
        const h = deductHeart({ count: hearts, date: '', lastRegen: 0 });
        setHearts(h.count);
        await setSetting('hearts', { ...h, date: new Date().toISOString().slice(0,10), lastRegen: Date.now() });
        if (h.count <= 0) {
          // end session (failed)
          setPhase('summary');
          return;
        }
        // queue missed exercise at end
        setQueue((q) => [...q, current]);
      } else if (mode === 'rush') {
        setStrikes((s) => {
          const ns = s + 1;
          if (ns >= 3) setPhase('summary');
          return ns;
        });
      }
    }

    // advance
    if (mode === 'rush') {
      // check timer? handled by global timer below; here just advance if not ended
      setStrikes((s) => {
        if (s >= 3) return s;
        setIdx((i) => {
          if (i + 1 >= queue.length) setPhase('summary');
          return i + 1;
        });
        return s;
      });
    } else {
      setIdx((i) => {
        if (i + 1 >= queue.length) setPhase('summary');
        return i + 1;
      });
    }
  };

  // Puzzle Rush global timer
  useEffect(() => {
    if (mode !== 'rush' || phase !== 'playing') return;
    const t = setTimeout(() => setPhase('summary'), 3 * 60 * 1000);
    return () => clearTimeout(t);
  }, [mode, phase]);

  // update streak on completion
  useEffect(() => {
    if (phase !== 'summary') return;
    (async () => {
      const prev = await getSetting<any>('streak');
      const next = updateStreak(prev);
      await setSetting('streak', next);
    })();
  }, [phase]);

  if (phase === 'loading') {
    return <div className="p-8 text-slate-300">{error ? `Error: ${error}` : 'Loading…'}</div>;
  }

  if (phase === 'lesson') {
    return <LessonIntro lesson={lesson} onStart={() => { setPhase('playing'); startedAt.current = Date.now(); }} />;
  }

  if (phase === 'summary') {
    const total = results.length;
    const correct = results.filter((r) => r.isCorrect).length;
    const acc = total ? Math.round((correct / total) * 100) : 0;
    const avgMs = total ? Math.round(results.reduce((a, b) => a + b.responseTimeMs, 0) / total) : 0;
    const shareGrid = mode === 'daily' ? `Vyuha Daily ${todayStr()} ${dailyGrid.join('')} | ${(avgMs/1000).toFixed(1)}s | +${xpTotal} XP` : '';
    return (
      <div className="max-w-2xl mx-auto p-6 text-slate-200">
        <h1 className="text-2xl font-bold mb-4">Session Complete</h1>
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="bg-[#131A26] rounded p-4">XP earned: <span className="text-emerald-400">{xpTotal}</span></div>
          <div className="bg-[#131A26] rounded p-4">Accuracy: <span className="text-emerald-400">{acc}%</span></div>
          <div className="bg-[#131A26] rounded p-4">Avg time: <span className="text-emerald-400">{(avgMs/1000).toFixed(2)}s</span></div>
          <div className="bg-[#131A26] rounded p-4">Score: <span className="text-emerald-400">{score}/{total}</span></div>
        </div>
        {mode === 'daily' && (
          <div className="mb-4">
            <pre className="bg-[#131A26] p-3 rounded text-sm">{shareGrid}</pre>
            <button onClick={() => navigator.clipboard.writeText(shareGrid)} className="mt-2 rounded bg-emerald-600 px-4 py-2 text-white">Copy</button>
          </div>
        )}
        <button onClick={() => router.push('/')} className="rounded bg-slate-700 px-4 py-2 text-white">Home</button>
      </div>
    );
  }

  if (!current) return <div className="p-8 text-slate-300">No exercises.</div>;

  const ex = current.exercise;
  const timeLimit = modifiers.turboClock ? Math.round((ex.time_limit_sec || 0) * 0.6) : (ex.time_limit_sec || null);

  return (
    <div className="max-w-2xl mx-auto p-6">
      <div className="flex items-center justify-between mb-4 text-sm text-slate-300">
        <span>Mode: {mode}</span>
        <span>Hearts: {hearts} {mode === 'rush' ? `| Strikes: ${strikes}/3` : ''}</span>
        <span>Q {idx + 1}/{queue.length}</span>
      </div>
      <div className="bg-[#131A26] rounded-lg p-5 border border-slate-700">
        <ExercisePlayer
          exercise={ex}
          blindSyntax={modifiers.blindSyntax}
          timeLimitSec={timeLimit}
          onResult={handleResult}
        />
      </div>
      <div className="mt-4 flex gap-2 flex-wrap">
        <button onClick={() => setModifiers((m) => ({ ...m, blindSyntax: !m.blindSyntax }))} className={`px-3 py-1 rounded text-xs ${modifiers.blindSyntax ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-200'}`}>Blind Syntax 1.5x</button>
        <button onClick={() => setModifiers((m) => ({ ...m, suddenDeath: !m.suddenDeath }))} className={`px-3 py-1 rounded text-xs ${modifiers.suddenDeath ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-200'}`}>Sudden Death 2.0x</button>
        <button onClick={() => setModifiers((m) => ({ ...m, turboClock: !m.turboClock }))} className={`px-3 py-1 rounded text-xs ${modifiers.turboClock ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-200'}`}>Turbo Clock 1.4x</button>
      </div>
    </div>
  );
}
