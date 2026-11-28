'use client';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, BookOpen } from 'lucide-react';

export default function LessonIntro({ lesson, onStart }: { lesson: any; onStart: () => void }) {
  const reduce = useReducedMotion();
  if (!lesson) return null;
  const concepts: any[] = lesson.concepts || [];

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
      <motion.div
        initial={{ opacity: 0, y: reduce ? 0 : 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="flex items-center gap-2 text-accent">
          <BookOpen className="h-4 w-4" aria-hidden />
          <span className="eyebrow text-accent!">Learn first</span>
        </div>
        <h1 className="display mt-3 text-2xl font-bold leading-tight text-fg sm:text-3xl">{lesson.title}</h1>
        <p className="mt-3 leading-relaxed text-muted">{lesson.objective}</p>

        <div className="mt-5 flex items-center gap-2 text-xs text-faint">
          <span className="rounded-full border border-line bg-surface/60 px-2.5 py-1">
            {concepts.length} concept{concepts.length === 1 ? '' : 's'}
          </span>
          <span>Read through, then put it into practice.</span>
        </div>

        {/* Concept rail — a geometric formation line connecting each idea. */}
        <div className="relative mt-8 flex flex-col gap-4 pl-6">
          <span className="absolute left-[7px] top-2 bottom-2 w-px bg-gradient-to-b from-accent/60 via-line2 to-transparent" aria-hidden />
          {concepts.map((c: any, i: number) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: reduce ? 0 : -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: 0.1 + i * 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="relative"
            >
              <span className="absolute -left-6 top-5 flex h-3.5 w-3.5 items-center justify-center" aria-hidden>
                <span className="h-2.5 w-2.5 rotate-45 border border-accent/70 bg-ink" />
              </span>
              <div className="panel panel-hover p-5">
                <div className="eyebrow mb-1.5">Concept {i + 1}</div>
                <h2 className="display font-semibold text-fg">{c.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{c.body}</p>
                {c.example && (
                  <pre className="code mt-3 overflow-auto p-3 text-xs leading-relaxed text-accent">{c.example}</pre>
                )}
              </div>
            </motion.div>
          ))}
        </div>

        <motion.button
          initial={{ opacity: 0, y: reduce ? 0 : 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.15 + concepts.length * 0.08 }}
          whileTap={reduce ? undefined : { scale: 0.98 }}
          onClick={onStart}
          className="btn btn-primary mt-8 w-full px-5 py-3.5 text-base"
        >
          Start practice <ArrowRight className="h-4.5 w-4.5" aria-hidden />
        </motion.button>
      </motion.div>
    </div>
  );
}