'use client';
import { motion } from 'motion/react';
import { useState, useRef } from 'react';
import { useCountdown } from '../../lib/useCountdown';
import { useEnterSubmit } from '../../lib/useEnterSubmit';
import { playTap, playCorrect, playWrong, playSubmit } from '../../lib/audio';
import { computeXp } from '../../lib/xp';
import { getWasm } from '../../lib/wasm';
import type { PlayerProps } from './types';

export default function ArchitectureTradeoff({ exercise, blindSyntax, timeLimitSec, onResult, disabled }: PlayerProps) {
  const [selected, setSelected] = useState<number | null>(null);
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
    onResult({ exerciseId: exercise.id, isCorrect: false, responseTimeMs: elapsed, userAnswer: null, xpEarned: 0 });
  };
  const remaining = useCountdown(effectiveLimit, handleTimeout);
// enter-submit wired after submit

  const choose = (i: number) => {
    if (submitted) return;
    playTap();
    setSelected(i);
  };

  const submit = async () => {
    if (submittedRef.current || selected === null) return;
    submittedRef.current = true;
    setSubmitted(true);
    playSubmit();
    const elapsed = Date.now() - startRef.current;
    let isCorrect = false;
    try {
      const wasm = await getWasm();
      isCorrect = wasm.grade_tradeoff(selected, exercise.correct_index);
    } catch {
      isCorrect = selected === exercise.correct_index;
    }
    const xp = computeXp(exercise.elo, isCorrect, { blindSyntax });
    if (isCorrect) playCorrect(); else playWrong();
    onResult({ exerciseId: exercise.id, isCorrect, responseTimeMs: elapsed, userAnswer: selected, xpEarned: xp });
  };
  useEnterSubmit(submit, submitted || !!disabled);

  return (
    <div className="flex flex-col gap-4">
      {effectiveLimit && <div className="text-amber-400 font-mono text-sm">Time: {remaining?.toFixed(1)}s</div>}
      <p className="text-slate-200">{exercise.scenario}</p>
      <div className="flex flex-wrap gap-2">
        {exercise.constraints.map((c: string, i: number) => (
          <span key={i} className="rounded-full bg-amber-900/40 border border-amber-600 px-3 py-1 text-xs text-amber-300">
            {c}
          </span>
        ))}
      </div>
      <div className="flex flex-col gap-3">
        {exercise.options.map((opt: any, i: number) => {
          const isSel = selected === i;
          const isCorrectOpt = submitted && i === exercise.correct_index;
          const isWrongSel = submitted && isSel && i !== exercise.correct_index;
          return (
            <motion.button
              key={i}
              whileTap={{ scale: 0.97 }}
              onClick={() => choose(i)}
              disabled={submitted || disabled}
              className={`rounded-lg border p-4 text-left transition
                ${isCorrectOpt ? 'border-emerald-500 bg-emerald-900/30' :
                  isWrongSel ? 'border-red-500 bg-red-900/30' :
                  isSel ? 'border-emerald-500 bg-[#131A26]' :
                  'border-slate-600 bg-[#131A26] hover:border-emerald-500'}`}
            >
              <div className="font-semibold text-slate-100">{opt.label}</div>
              <div className="text-sm text-slate-400 mt-1">{opt.detail}</div>
            </motion.button>
          );
        })}
      </div>
      <motion.button
        whileTap={{ scale: 0.97 }}
        onClick={submit}
        disabled={submitted || disabled || selected === null}
        className="self-end rounded bg-emerald-600 px-4 py-2 text-white disabled:opacity-40"
      >
        Submit
      </motion.button>
    </div>
  );
}
