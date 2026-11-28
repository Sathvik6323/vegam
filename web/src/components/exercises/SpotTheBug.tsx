'use client';
import { motion, useReducedMotion } from 'motion/react';
import { useState, useRef } from 'react';
import { Timer as TimerIcon, ArrowRight } from 'lucide-react';
import { useCountdown } from '../../lib/useCountdown';
import { useEnterSubmit } from '../../lib/useEnterSubmit';
import { playTap, playCorrect, playWrong, playSubmit } from '../../lib/audio';
import { computeXp } from '../../lib/xp';
import { getWasm } from '../../lib/wasm';
import type { PlayerProps } from './types';

export default function SpotTheBug({ exercise, blindSyntax, timeLimitSec, onResult, disabled }: PlayerProps) {
  const reduce = useReducedMotion();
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

  const pct = remaining != null && effectiveLimit ? Math.max(0, (remaining / effectiveLimit) * 100) : 100;
  const low = remaining != null && effectiveLimit ? remaining <= effectiveLimit * 0.25 : false;

  return (
    <div className="flex flex-col gap-4">
      <div className="eyebrow">Spot the bug</div>

      {effectiveLimit && (
        <div className="flex items-center gap-3">
          <span className={`flex items-center gap-1.5 font-mono text-sm ${low ? 'text-coral' : 'text-gold'}`}>
            <TimerIcon className="h-3.5 w-3.5" aria-hidden /> {remaining?.toFixed(1)}s
          </span>
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface2" aria-hidden>
            <motion.div className={`h-full rounded-full ${low ? 'bg-coral' : 'bg-gold'}`} animate={{ width: `${pct}%` }} transition={{ duration: 0.1, ease: 'linear' }} />
          </div>
        </div>
      )}

      <p className="leading-relaxed text-fg">{exercise.prompt}</p>
      <p className="-mt-2 text-xs text-faint">Select every line that contains a bug.</p>

      <div className={`code overflow-auto p-2 text-sm ${blindSyntax ? 'text-gray-300' : 'text-fg'}`}>
        {lines.map((line, i) => {
          const n = i + 1;
          const isTapped = tapped.has(n);
          return (
            <motion.div
              key={i}
              role="button"
              tabIndex={submitted ? -1 : 0}
              aria-pressed={isTapped}
              aria-label={`Line ${n}${isTapped ? ', selected' : ''}`}
              whileTap={reduce ? undefined : { scale: 0.99 }}
              onClick={() => toggle(n)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); toggle(n); }
              }}
              className={`flex cursor-pointer gap-3 rounded-md px-2 py-1 transition-colors ${isTapped ? 'bg-coral/12 outline outline-1 outline-coral/60' : 'hover:bg-surface2/70'}`}
            >
              <span className={`w-6 select-none text-right ${isTapped ? 'text-coral' : 'text-faint'}`}>{n}</span>
              <span className="whitespace-pre">{line}</span>
            </motion.div>
          );
        })}
      </div>

      <motion.button
        whileTap={reduce ? undefined : { scale: 0.97 }}
        onClick={submit}
        disabled={submitted || disabled || tapped.size === 0}
        className="btn btn-primary self-end px-5 py-2.5 text-sm"
      >
        Submit <ArrowRight className="h-4 w-4" aria-hidden />
      </motion.button>
    </div>
  );
}