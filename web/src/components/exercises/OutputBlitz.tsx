'use client';
import { motion } from 'motion/react';
import { useState, useRef, useEffect } from 'react';
import { useCountdown } from '../../lib/useCountdown';
import { playTap, playCorrect, playWrong } from '../../lib/audio';
import { computeXp } from '../../lib/xp';
import { getWasm } from '../../lib/wasm';
import type { PlayerProps } from './types';

export default function OutputBlitz({ exercise, blindSyntax, timeLimitSec, onResult, disabled }: PlayerProps) {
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

  // keyboard
  // eslint-disable-next-line react-hooks/exhaustive-deps
  // (handled via effect below)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-slate-200">{exercise.prompt}</p>
        <div className="text-amber-400 font-mono text-sm">Time: {remaining?.toFixed(1)}s</div>
      </div>
      {exercise.code && (
        <pre className={`rounded-lg border border-slate-700 bg-[#131A26] p-3 font-mono text-sm overflow-auto ${blindSyntax ? 'text-gray-300' : 'text-slate-200'}`}>
          {exercise.code}
        </pre>
      )}
      <div className="grid grid-cols-2 gap-3">
        {exercise.options.map((opt: string, i: number) => {
          const isSel = selected === i;
          const isCorrectOpt = submitted && i === exercise.correct_index;
          const isWrongSel = submitted && isSel && i !== exercise.correct_index;
          return (
            <motion.button
              key={i}
              whileTap={{ scale: 0.97 }}
              onClick={() => { playTap(); choose(i); }}
              disabled={submitted || disabled}
              className={`rounded-lg border px-4 py-3 text-left font-mono text-sm transition
                ${isCorrectOpt ? 'border-emerald-500 bg-emerald-900/30 text-emerald-300' :
                  isWrongSel ? 'border-red-500 bg-red-900/30 text-red-300' :
                  'border-slate-600 bg-[#131A26] text-slate-200 hover:border-emerald-500'}`}
            >
              <span className="text-slate-500 mr-2">{i + 1}.</span>{opt}
            </motion.button>
          );
        })}
      </div>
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
