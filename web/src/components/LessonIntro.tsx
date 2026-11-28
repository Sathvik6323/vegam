'use client';
import { motion } from 'motion/react';

export default function LessonIntro({ lesson, onStart }: { lesson: any; onStart: () => void }) {
  if (!lesson) return null;
  return (
    <div className="max-w-2xl mx-auto p-6">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <div className="text-xs uppercase tracking-widest text-emerald-400 mb-2">Learn</div>
        <h1 className="text-2xl font-bold text-slate-100">{lesson.title}</h1>
        <p className="mt-2 text-slate-300">{lesson.objective}</p>
        <div className="mt-6 flex flex-col gap-4">
          {lesson.concepts.map((c: any, i: number) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.06 }}
              className="rounded-xl border border-slate-700 bg-[#131A26] p-5"
            >
              <div className="text-xs text-emerald-400 mb-1">Concept {i + 1}</div>
              <h2 className="font-semibold text-slate-100">{c.title}</h2>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">{c.body}</p>
              {c.example && (
                <pre className="mt-3 overflow-auto rounded-lg bg-[#0B0F17] p-3 font-mono text-xs text-emerald-300">{c.example}</pre>
              )}
            </motion.div>
          ))}
        </div>
        <button onClick={onStart} className="mt-6 w-full rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-700 transition-colors">
          Start practice
        </button>
      </motion.div>
    </div>
  );
}
