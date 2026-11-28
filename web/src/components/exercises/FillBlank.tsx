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

export default function FillBlank({ exercise, blindSyntax, timeLimitSec, onResult, disabled }: PlayerProps) {
  const reduce = useReducedMotion();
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

  const pct = remaining != null && effectiveLimit ? Math.max(0, (remaining / effectiveLimit) * 100) : 100;
  const low = remaining != null && effectiveLimit ? remaining <= effectiveLimit * 0.25 : false;
  const parts = String(exercise.template).split(/(\{\{\d+\}\})/);

  return (
    <div className="flex flex-col gap-4">
      <div className="eyebrow">Fill the blanks</div>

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

      <div className={`code overflow-auto p-3 text-sm leading-loose ${blindSyntax ? 'text-gray-300' : 'text-fg'}`}>
        {parts.map((p, i) => {
          const m = p.match(/\{\{(\d+)\}\}/);
          if (m) {
            const idx = parseInt(m[1]);
            const val = filled[idx];
            return (
              <span
                key={i}
                role={val ? 'button' : undefined}
                tabIndex={val && !submitted ? 0 : -1}
                aria-label={`Blank ${idx + 1}: ${val ?? 'empty'}`}
                onClick={() => unfill(idx)}
                onKeyDown={(e) => {
                  if (val && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); unfill(idx); }
                }}
                className={`mx-1 inline-block min-w-[64px] rounded-md border px-2 py-0.5 text-center align-middle transition-colors ${val ? 'cursor-pointer border-accent/70 bg-accent/10 text-accent hover:border-coral/60 hover:text-coral' : 'border-dashed border-line2 text-faint'}`}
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
            layout
            initial={{ opacity: 0, scale: reduce ? 1 : 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            whileTap={reduce ? undefined : { scale: 0.96 }}
            onClick={() => fillNext(chip)}
            disabled={submitted || disabled}
            className="chip px-3 py-2 text-sm"
          >
            {chip}
          </motion.button>
        ))}
      </div>

      <motion.button
        whileTap={reduce ? undefined : { scale: 0.97 }}
        onClick={submit}
        disabled={submitted || disabled || filled.some((x) => x === null)}
        className="btn btn-primary self-end px-5 py-2.5 text-sm"
      >
        Submit <ArrowRight className="h-4 w-4" aria-hidden />
      </motion.button>
    </div>
  );
}