'use client';
import { motion } from 'motion/react';
import { useState, useRef } from 'react';
import { useCountdown } from '../../lib/useCountdown';
import { useEnterSubmit } from '../../lib/useEnterSubmit';
import { playTap, playCorrect, playWrong, playSubmit } from '../../lib/audio';
import { computeXp } from '../../lib/xp';
import { getWasm } from '../../lib/wasm';
import type { PlayerProps } from './types';

export default function FillBlank({ exercise, blindSyntax, timeLimitSec, onResult, disabled }: PlayerProps) {
  const blanks: string[] = exercise.blanks;
  const decoys: string[] = exercise.decoys || [];
  const bankInit = useRef([...blanks, ...decoys].sort(() => Math.random() - 0.5));
  const [bank, setBank] = useState<string[]>(bankInit.current);
  const [filled, setFilled] = useState<(string | null)[]>(Array(blanks.length).fill(null));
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
    onResult({ exerciseId: exercise.id, isCorrect: false, responseTimeMs: elapsed, userAnswer: filled, xpEarned: 0 });
  };
  const remaining = useCountdown(effectiveLimit, handleTimeout);
// enter-submit wired after submit

  const fillNext = (chip: string) => {
    if (submitted) return;
    const idx = filled.findIndex((x) => x === null);
    if (idx === -1) return;
    playTap();
    const next = [...filled];
    next[idx] = chip;
    setFilled(next);
    setBank((b) => b.filter((x) => x !== chip));
  };
  const unfill = (idx: number) => {
    if (submitted) return;
    const chip = filled[idx];
    if (!chip) return;
    playTap();
    const next = [...filled];
    next[idx] = null;
    setFilled(next);
    setBank((b) => [...b, chip]);
  };

  const submit = async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitted(true);
    playSubmit();
    const elapsed = Date.now() - startRef.current;
    const userBlanks = filled.map((x) => x ?? '');
    let isCorrect = false;
    try {
      const wasm = await getWasm();
      isCorrect = wasm.grade_fill_blank(JSON.stringify(userBlanks), JSON.stringify(blanks));
    } catch {
      isCorrect = JSON.stringify(userBlanks) === JSON.stringify(blanks);
    }
    const xp = computeXp(exercise.elo, isCorrect, { blindSyntax });
    if (isCorrect) playCorrect(); else playWrong();
    onResult({ exerciseId: exercise.id, isCorrect, responseTimeMs: elapsed, userAnswer: userBlanks, xpEarned: xp });
  };

  useEnterSubmit(submit, submitted || !!disabled);

  // render template with placeholders
  const parts = String(exercise.template).split(/(\{\{\d+\}\})/);
  return (
    <div className="flex flex-col gap-4">
      {effectiveLimit && <div className="text-amber-400 font-mono text-sm">Time: {remaining?.toFixed(1)}s</div>}
      <p className="text-slate-200">{exercise.prompt}</p>
      <div className={`rounded-lg border border-slate-700 bg-[#131A26] p-3 font-mono text-sm ${blindSyntax ? 'text-gray-300' : 'text-slate-200'}`}>
        {parts.map((p, i) => {
          const m = p.match(/\{\{(\d+)\}\}/);
          if (m) {
            const idx = parseInt(m[1]);
            const val = filled[idx];
            return (
              <span
                key={i}
                onClick={() => unfill(idx)}
                className="inline-block min-w-[60px] mx-1 px-2 py-0.5 rounded bg-[#0B0F17] border border-emerald-600 text-emerald-300 cursor-pointer"
              >
                {val ?? '___'}
              </span>
            );
          }
          return <span key={i}>{p}</span>;
        })}
      </div>
      <div className="flex flex-wrap gap-2">
        {bank.map((chip, i) => (
          <motion.button
            key={i + chip}
            whileTap={{ scale: 0.97 }}
            onClick={() => fillNext(chip)}
            disabled={submitted || disabled}
            className="rounded bg-[#131A26] border border-slate-600 px-3 py-2 font-mono text-sm text-slate-200 hover:border-emerald-500"
          >
            {chip}
          </motion.button>
        ))}
      </div>
      <motion.button
        whileTap={{ scale: 0.97 }}
        onClick={submit}
        disabled={submitted || disabled || filled.some((x) => x === null)}
        className="self-end rounded bg-emerald-600 px-4 py-2 text-white disabled:opacity-40"
      >
        Submit
      </motion.button>
    </div>
  );
}
