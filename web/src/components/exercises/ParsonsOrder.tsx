'use client';
import { motion, Reorder } from 'motion/react';
import { useState, useRef } from 'react';
import { useCountdown } from '../../lib/useCountdown';
import { useEnterSubmit } from '../../lib/useEnterSubmit';
import { playTap, playCorrect, playWrong, playSubmit } from '../../lib/audio';
import { computeXp } from '../../lib/xp';
import { getWasm } from '../../lib/wasm';
import type { PlayerProps } from './types';

export default function ParsonsOrder({ exercise, blindSyntax, timeLimitSec, onResult, disabled }: PlayerProps) {
  const correct: string[] = exercise.lines;
  const distractors: string[] = exercise.distractors || [];
  const all = useRef<string[]>([...correct, ...distractors].sort(() => Math.random() - 0.5));
  const [bank, setBank] = useState<string[]>(all.current);
  const [answer, setAnswer] = useState<string[]>([]);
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
    const isCorrect = false;
    const xp = 0;
    playWrong();
    onResult({ exerciseId: exercise.id, isCorrect, responseTimeMs: elapsed, userAnswer: answer, xpEarned: xp });
  };

  const remaining = useCountdown(effectiveLimit, handleTimeout);
// enter-submit wired after submit

  const addToAnswer = (line: string) => {
    if (submitted) return;
    playTap();
    setBank((b) => b.filter((x) => x !== line));
    setAnswer((a) => [...a, line]);
  };
  const removeFromAnswer = (line: string) => {
    if (submitted) return;
    playTap();
    setAnswer((a) => a.filter((x) => x !== line));
    setBank((b) => [...b, line]);
  };

  const submit = async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitted(true);
    playSubmit();
    const elapsed = Date.now() - startRef.current;
    let isCorrect = false;
    try {
      const wasm = await getWasm();
      isCorrect = wasm.grade_parsons_json(JSON.stringify(answer), JSON.stringify(correct));
    } catch {
      isCorrect = JSON.stringify(answer) === JSON.stringify(correct);
    }
    const xp = computeXp(exercise.elo, isCorrect, { blindSyntax });
    if (isCorrect) playCorrect(); else playWrong();
    onResult({ exerciseId: exercise.id, isCorrect, responseTimeMs: elapsed, userAnswer: answer, xpEarned: xp });
  };
  useEnterSubmit(submit, submitted || !!disabled);

  return (
    <div className="flex flex-col gap-4">
      {effectiveLimit && (
        <div className="text-amber-400 font-mono text-sm">Time: {remaining?.toFixed(1)}s</div>
      )}
      <p className="text-slate-200">{exercise.prompt}</p>
      <div className={`rounded-lg border border-slate-700 bg-[#131A26] p-3 min-h-[80px] ${blindSyntax ? 'text-gray-300' : 'text-emerald-300'} font-mono text-sm`}>
        <Reorder.Group axis="y" values={answer} onReorder={setAnswer} className="flex flex-col gap-2">
          {answer.map((line) => (
            <Reorder.Item key={line} value={line}>
              <motion.div
                whileTap={{ scale: 0.97 }}
                onClick={() => removeFromAnswer(line)}
                className="cursor-pointer rounded bg-[#0B0F17] px-3 py-2 border border-slate-600 hover:border-emerald-500"
              >
                {line}
              </motion.div>
            </Reorder.Item>
          ))}
        </Reorder.Group>
        {answer.length === 0 && <span className="text-slate-500">Tap lines below to build the order…</span>}
      </div>
      <div className="flex flex-wrap gap-2">
        {bank.map((line) => (
          <motion.button
            key={line}
            whileTap={{ scale: 0.97 }}
            onClick={() => addToAnswer(line)}
            disabled={submitted || disabled}
            className="rounded bg-[#131A26] border border-slate-600 px-3 py-2 font-mono text-sm text-slate-200 hover:border-emerald-500"
          >
            {line}
          </motion.button>
        ))}
      </div>
      <motion.button
        whileTap={{ scale: 0.97 }}
        onClick={submit}
        disabled={submitted || disabled || answer.length === 0}
        className="self-end rounded bg-emerald-600 px-4 py-2 text-white disabled:opacity-40"
      >
        Submit
      </motion.button>
    </div>
  );
}
