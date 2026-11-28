'use client';
import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Palette, Check } from 'lucide-react';
import { THEMES, applyTheme, loadTheme, saveTheme, type ThemeId } from '../lib/themes';

export default function ThemeSwitcher() {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState<ThemeId>('midnight');
  const ref = useRef<HTMLDivElement>(null);

  // Reconcile with IndexedDB (source of truth) on mount.
  useEffect(() => {
    let alive = true;
    loadTheme().then((t) => { if (alive) { setCurrent(t); applyTheme(t); } });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const choose = async (id: ThemeId) => { setCurrent(id); setOpen(false); await saveTheme(id); };
  const active = THEMES.find((t) => t.id === current) || THEMES[0];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label="Change background theme"
        className="btn btn-ghost h-8 gap-1.5 rounded-full! px-2.5 py-0 text-xs"
      >
        <Palette className="h-4 w-4" aria-hidden />
        <span className="h-3 w-3 rounded-full border border-white/20" style={{ background: active.accent }} aria-hidden />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: reduce ? 0 : -6, scale: reduce ? 1 : 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: reduce ? 0 : -4 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            role="radiogroup"
            aria-label="Background theme"
            className="panel absolute right-0 top-full z-50 mt-2 w-48 p-1.5"
          >
            {THEMES.map((t) => (
              <button
                key={t.id}
                role="radio"
                aria-checked={current === t.id}
                onClick={() => choose(t.id)}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${current === t.id ? 'bg-accent/12 text-fg' : 'text-muted hover:bg-surface2/70 hover:text-fg'}`}
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/15" style={{ background: t.bg }} aria-hidden>
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.accent }} />
                </span>
                <span className="flex-1">{t.label}</span>
                {current === t.id && <Check className="h-4 w-4 text-accent" aria-hidden />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}