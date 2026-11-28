'use client';
import { motion, useReducedMotion } from 'motion/react';
import { useState, useRef, useEffect } from 'react';
import { Timer as TimerIcon, Check, X } from 'lucide-react';
import { useCountdown } from '../../lib/useCountdown';
import { playTap, playCorrect, playWrong } from '../../lib/audio';
import { computeXp } from '../../lib/xp';
import { getWasm } from '../../lib/wasm';
import type { PlayerProps } from './types';

export default function OutputBlitz({ exercise, blindSyntax, timeLimitSec, onResult, disabled }: PlayerProps) {
  const reduce = useReducedMotion();
  const [selected, setSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const startRef = useRef(Date.now());
  const submittedRef = useRef(false);

  const limit = timeLimitSec === undefined ? (exercise.time_limit_sec || 20) : (timeLimitSec ?? 0);
  const effectiveLimit = limit && limit > 0 ? limit : 20;

  const handleTimeout = () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitted(true);
    const elapsed = Date.now() - startRef.current;
    playWrong();
    onResult({ exerciseId: exercise.id, isCorrect: false, responseTimeMs: elapsed, userAnswer: null, xpEarned: 0 });
  };
  const remaining = useCountdown(effectiveLimit, handleTimeout);

  const choose = async (idx: number) => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSelected(idx);
    setSubmitted(true);
    const elapsed = Date.now() - startRef.current;
    let isCorrect = false;
    try {
      const wasm = await getWasm();
      isCorrect = wasm.grade_output_blitz(idx, exercise.correct_index);
    } catch {
      isCorrect = idx === exercise.correct_index;
    }
    const xp = computeXp(exercise.elo, isCorrect, { blindSyntax });
    if (isCorrect) playCorrect(); else playWrong();
    onResult({ exerciseId: exercise.id, isCorrect, responseTimeMs: elapsed, userAnswer: idx, xpEarned: xp });
  };

  const pct = remaining != null ? Math.max(0, (remaining / effectiveLimit) * 100) : 100;
  const low = remaining != null && remaining <= effectiveLimit * 0.25;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="eyebrow">Output blitz</div>
        <span className={`flex items-center gap-1.5 font-mono text-sm ${low ? 'text-coral' : 'text-gold'}`}>
          <TimerIcon className="h-3.5 w-3.5" aria-hidden /> {remaining?.toFixed(1)}s
        </span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-surface2" aria-hidden>
        <motion.div className={`h-full rounded-full ${low ? 'bg-coral' : 'bg-gold'}`} animate={{ width: `${pct}%` }} transition={{ duration: 0.1, ease: 'linear' }} />
      </div>

      <p className="leading-relaxed text-fg">{exercise.prompt}</p>

      {exercise.code && (
        <pre className={`code overflow-auto p-3 text-sm ${blindSyntax ? 'text-gray-300' : 'text-fg'}`}>{exercise.code}</pre>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {exercise.options.map((opt: string, i: number) => {
          const isSel = selected === i;
          const isCorrectOpt = submitted && i === exercise.correct_index;
          const isWrongSel = submitted && isSel && i !== exercise.correct_index;
          return (
            <motion.button
              key={i}
              whileTap={reduce ? undefined : { scale: 0.97 }}
              onClick={() => { playTap(); choose(i); }}
              disabled={submitted || disabled}
              className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-left font-mono text-sm transition-colors
                ${isCorrectOpt ? 'border-accent bg-accent/12 text-accent' :
                  isWrongSel ? 'border-coral bg-coral/12 text-coral' :
                  'border-line bg-surface/70 text-fg hover:border-accent/60'}`}
            >
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold ${isCorrectOpt ? 'bg-accent/20 text-accent' : isWrongSel ? 'bg-coral/20 text-coral' : 'bg-surface2 text-muted'}`}>
                {isCorrectOpt ? <Check className="h-3.5 w-3.5" aria-hidden /> : isWrongSel ? <X className="h-3.5 w-3.5" aria-hidden /> : i + 1}
              </span>
              <span className="min-w-0 flex-1">{opt}</span>
            </motion.button>
          );
        })}
      </div>

      <p className="text-xs text-faint">Tip: press 1–4 to answer without tapping.</p>
      <KbdEffect options={exercise.options.length} onChoose={choose} disabled={submitted || !!disabled} />
    </div>
  );
}

function KbdEffect({ options, onChoose, disabled }: { options: number; onChoose: (i: number) => void; disabled: boolean }) {
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  const onChooseRef = useRef(onChoose);
  onChooseRef.current = onChoose;
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (disabledRef.current) return;
      const key = e.key;
      if (key >= '1' && key <= '4') {
        const idx = parseInt(key) - 1;
        if (idx < options) { e.preventDefault(); onChooseRef.current(idx); }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [options]);
  return null;
}