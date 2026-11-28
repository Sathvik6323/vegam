'use client';
import { motion } from 'motion/react';
import { useState, useRef } from 'react';
import { useCountdown } from '../../lib/useCountdown';
import { useEnterSubmit } from '../../lib/useEnterSubmit';
import { playTap, playCorrect, playWrong, playSubmit } from '../../lib/audio';
import { computeXp } from '../../lib/xp';
import { getWasm } from '../../lib/wasm';
import type { PlayerProps } from './types';

export default function SpotTheBug({ exercise, blindSyntax, timeLimitSec, onResult, disabled }: PlayerProps) {
  const lines: string[] = exercise.code.split('\n');
  const [tapped, setTapped] = useState<Set<number>>(new Set());
  const [submitted, setSubmitted] = useState(false);
  const startRef = useRef(Date.now());
  const submittedRef = useRef(false);

  const limit = timeLimitSec === undefined ? exercise.time_limit_sec : (timeLimitSec ?? 0);
  const effectiveLimit = limit && limit > 0 ? limit : null;

  const handleTimeout = () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitted(true);
    const elapsed = Date.now() - startRef.current;
    playWrong();
    onResult({ exerciseId: exercise.id, isCorrect: false, responseTimeMs: elapsed, userAnswer: [...tapped], xpEarned: 0 });
  };
  const remaining = useCountdown(effectiveLimit, handleTimeout);
// enter-submit wired after submit

  const toggle = (n: number) => {
    if (submitted) return;
    playTap();
    setTapped((prev) => {
      const next = new Set(prev);
      if (next.has(n)) next.delete(n); else next.add(n);
      return next;
    });
  };

  const submit = async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitted(true);
    playSubmit();
    const elapsed = Date.now() - startRef.current;
    const tappedArr = [...tapped];
    let isCorrect = false;
    try {
      const wasm = await getWasm();
      isCorrect = wasm.grade_spot_bug(JSON.stringify(tappedArr), JSON.stringify(exercise.buggy_line_numbers));
    } catch {
      const a = new Set(tappedArr); const b = new Set(exercise.buggy_line_numbers);
      isCorrect = a.size === b.size && [...a].every((x) => b.has(x));
    }
    const xp = computeXp(exercise.elo, isCorrect, { blindSyntax });
    if (isCorrect) playCorrect(); else playWrong();
    onResult({ exerciseId: exercise.id, isCorrect, responseTimeMs: elapsed, userAnswer: tappedArr, xpEarned: xp });
  };
  useEnterSubmit(submit, submitted || !!disabled);

  return (
    <div className="flex flex-col gap-4">
      {effectiveLimit && <div className="text-amber-400 font-mono text-sm">Time: {remaining?.toFixed(1)}s</div>}
      <p className="text-slate-200">{exercise.prompt}</p>
      <div className={`rounded-lg border border-slate-700 bg-[#131A26] p-3 font-mono text-sm ${blindSyntax ? 'text-gray-300' : 'text-slate-200'}`}>
        {lines.map((line, i) => {
          const n = i + 1;
          const isTapped = tapped.has(n);
          return (
            <motion.div
              key={i}
              whileTap={{ scale: 0.97 }}
              onClick={() => toggle(n)}
              className={`flex gap-3 px-2 py-1 cursor-pointer rounded ${isTapped ? 'bg-crimson-900/40 outline outline-1 outline-red-500' : 'hover:bg-slate-800'}`}
            >
              <span className="text-slate-500 select-none w-6 text-right">{n}</span>
              <span className="whitespace-pre">{line}</span>
            </motion.div>
          );
        })}
      </div>
      <motion.button
        whileTap={{ scale: 0.97 }}
        onClick={submit}
        disabled={submitted || disabled || tapped.size === 0}
        className="self-end rounded bg-emerald-600 px-4 py-2 text-white disabled:opacity-40"
      >
        Submit
      </motion.button>
    </div>
  );
}
