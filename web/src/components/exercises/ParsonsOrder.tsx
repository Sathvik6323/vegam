'use client';
import { motion, Reorder, useReducedMotion } from 'motion/react';
import { useState, useRef } from 'react';
import { Timer as TimerIcon, ArrowRight, X, GripVertical } from 'lucide-react';
import { useCountdown } from '../../lib/useCountdown';
import { useEnterSubmit } from '../../lib/useEnterSubmit';
import { playTap, playCorrect, playWrong, playSubmit } from '../../lib/audio';
import { computeXp } from '../../lib/xp';
import { getWasm } from '../../lib/wasm';
import type { PlayerProps } from './types';

export default function ParsonsOrder({ exercise, blindSyntax, timeLimitSec, onResult, disabled }: PlayerProps) {
  const reduce = useReducedMotion();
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
    playWrong();
    onResult({ exerciseId: exercise.id, isCorrect: false, responseTimeMs: elapsed, userAnswer: answer, xpEarned: 0 });
  };
  const remaining = useCountdown(effectiveLimit, handleTimeout);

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

  const pct = remaining != null && effectiveLimit ? Math.max(0, (remaining / effectiveLimit) * 100) : 100;
  const low = remaining != null && effectiveLimit ? remaining <= effectiveLimit * 0.25 : false;

  return (
    <div className="flex flex-col gap-4">
      <div className="eyebrow">Order the lines</div>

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

      {/* Answer build area */}
      <div className={`code min-h-[84px] p-2.5 text-sm ${blindSyntax ? 'text-gray-300' : 'text-accent'}`}>
        <Reorder.Group axis="y" values={answer} onReorder={setAnswer} className="flex flex-col gap-2">
          {answer.map((line, i) => (
            <Reorder.Item key={line} value={line} className="list-none">
              <motion.div
                layout
                role="button"
                tabIndex={submitted ? -1 : 0}
                aria-label={`Remove line: ${line}`}
                whileTap={reduce ? undefined : { scale: 0.98 }}
                onClick={() => removeFromAnswer(line)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); removeFromAnswer(line); }
                }}
                className="group flex cursor-pointer items-center gap-2 rounded-md border border-line bg-ink2/80 px-2.5 py-2 transition-colors hover:border-coral/50"
              >
                <GripVertical className="h-3.5 w-3.5 shrink-0 text-faint" aria-hidden />
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface2 text-[0.65rem] font-semibold text-muted">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">{line}</span>
                <X className="h-3.5 w-3.5 shrink-0 text-faint opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
              </motion.div>
            </Reorder.Item>
          ))}
        </Reorder.Group>
        {answer.length === 0 && <span className="px-1 text-faint">Tap lines below to build the order…</span>}
      </div>

      {/* Line bank */}
      <div className="flex flex-wrap gap-2">
        {bank.map((line) => (
          <motion.button
            key={line}
            layout
            initial={{ opacity: 0, scale: reduce ? 1 : 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            whileTap={reduce ? undefined : { scale: 0.96 }}
            onClick={() => addToAnswer(line)}
            disabled={submitted || disabled}
            className="chip px-3 py-2 text-sm"
          >
            {line}
          </motion.button>
        ))}
      </div>

      <motion.button
        whileTap={reduce ? undefined : { scale: 0.97 }}
        onClick={submit}
        disabled={submitted || disabled || answer.length === 0}
        className="btn btn-primary self-end px-5 py-2.5 text-sm"
      >
        Submit <ArrowRight className="h-4 w-4" aria-hidden />
      </motion.button>
    </div>
  );
}