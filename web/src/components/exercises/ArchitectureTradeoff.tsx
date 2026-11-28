'use client';
import { motion, useReducedMotion } from 'motion/react';
import { useState, useRef } from 'react';
import { Timer as TimerIcon, ArrowRight, Check } from 'lucide-react';
import { useCountdown } from '../../lib/useCountdown';
import { useEnterSubmit } from '../../lib/useEnterSubmit';
import { playTap, playCorrect, playWrong, playSubmit } from '../../lib/audio';
import { computeXp } from '../../lib/xp';
import { getWasm } from '../../lib/wasm';
import type { PlayerProps } from './types';

export default function ArchitectureTradeoff({ exercise, blindSyntax, timeLimitSec, onResult, disabled }: PlayerProps) {
  const reduce = useReducedMotion();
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

  const pct = remaining != null && effectiveLimit ? Math.max(0, (remaining / effectiveLimit) * 100) : 100;
  const low = remaining != null && effectiveLimit ? remaining <= effectiveLimit * 0.25 : false;

  return (
    <div className="flex flex-col gap-4">
      <div className="eyebrow">Architecture trade-off</div>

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

      <p className="leading-relaxed text-fg">{exercise.scenario}</p>

      <div className="flex flex-wrap gap-2">
        {exercise.constraints.map((c: string, i: number) => (
          <span key={i} className="rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-xs text-gold">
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
              whileTap={reduce ? undefined : { scale: 0.98 }}
              onClick={() => choose(i)}
              disabled={submitted || disabled}
              aria-pressed={isSel}
              className={`flex items-start gap-3 rounded-lg border p-4 text-left transition-colors
                ${isCorrectOpt ? 'border-accent bg-accent/12' :
                  isWrongSel ? 'border-coral bg-coral/12' :
                  isSel ? 'border-accent/70 bg-surface2/80' :
                  'border-line bg-surface/70 hover:border-accent/50'}`}
            >
              <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${isCorrectOpt ? 'border-accent bg-accent text-ink' : isWrongSel ? 'border-coral bg-coral text-ink' : isSel ? 'border-accent text-accent' : 'border-line2 text-transparent'}`}>
                <Check className="h-3 w-3" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="display block font-semibold text-fg">{opt.label}</span>
                <span className="mt-1 block text-sm leading-relaxed text-muted">{opt.detail}</span>
              </span>
            </motion.button>
          );
        })}
      </div>

      <motion.button
        whileTap={reduce ? undefined : { scale: 0.97 }}
        onClick={submit}
        disabled={submitted || disabled || selected === null}
        className="btn btn-primary self-end px-5 py-2.5 text-sm"
      >
        Submit <ArrowRight className="h-4 w-4" aria-hidden />
      </motion.button>
    </div>
  );
}