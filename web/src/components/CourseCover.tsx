'use client';
import { useId, useMemo } from 'react';

/* Deterministic PRNG so a course always renders the same cover. */
function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(a: number) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Category → palette. Pure geometry, no external imagery (CSP-safe). */
function paletteFor(category: string): [string, string, string] {
  const c = (category || '').toLowerCase();
  if (c.includes('python')) return ['#34d399', '#0d9488', '#a7f3d0'];
  if (c.includes('rust') || c.includes('language')) return ['#fb923c', '#fb7185', '#fed7aa'];
  if (c.includes('sql') || c.includes('database')) return ['#38bdf8', '#6366f1', '#bae6fd'];
  if (c.includes('architect') || c.includes('system design')) return ['#fbbf24', '#f97316', '#fde68a'];
  if (c.includes('debug') || c.includes('engineering')) return ['#a78bfa', '#38bdf8', '#ddd6fe'];
  if (c.includes('leadership') || c.includes('communication')) return ['#f472b6', '#fbbf24', '#fbcfe8'];
  return ['#34d399', '#38bdf8', '#a7f3d0'];
}

export interface CourseCoverProps {
  seedKey: string;
  title: string;
  category: string;
  difficulty: string;
  exerciseCount: number;
  progress: number; // 0..100
  due: number;
  license?: string;
}

export default function CourseCover({ seedKey, title, category, difficulty, exerciseCount, progress, due, license }: CourseCoverProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [c0, c1, c2] = paletteFor(category);
  const monogram = (title.trim()[0] || 'V').toUpperCase();

  const art = useMemo(() => {
    const rng = mulberry32(hashSeed(seedKey));
    const rot = Math.floor(rng() * 30) - 15;
    const shapes: any[] = [];
    const n = 7;
    for (let i = 0; i < n; i++) {
      const type = Math.floor(rng() * 4);
      const x = 24 + rng() * 252;
      const y = 34 + rng() * 300;
      const s = 8 + rng() * 30;
      const color = [c0, c1, c2][Math.floor(rng() * 3)];
      const opacity = 0.1 + rng() * 0.3;
      const rotS = Math.floor(rng() * 90);
      shapes.push({ type, x, y, s, color, opacity, rotS, i });
    }
    return { rot, shapes };
  }, [seedKey, c0, c1, c2]);

  const bgId = `bg-${uid}`;
  const glowId = `glow-${uid}`;

  return (
    <div className="relative aspect-[3/4] overflow-hidden rounded-xl border border-line bg-ink2 transition-all duration-200 group-hover:-translate-y-1 group-hover:border-accent/40 group-hover:shadow-[0_18px_40px_-20px_rgba(0,0,0,0.9)]">
      <svg
        viewBox="0 0 300 400"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full transition-transform duration-300 group-hover:scale-[1.045]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={c0} stopOpacity="0.16" />
            <stop offset="55%" stopColor="#0a0f1a" stopOpacity="1" />
            <stop offset="100%" stopColor={c1} stopOpacity="0.14" />
          </linearGradient>
          <radialGradient id={glowId} cx="50%" cy="42%" r="60%">
            <stop offset="0%" stopColor={c0} stopOpacity="0.22" />
            <stop offset="100%" stopColor={c0} stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="300" height="400" fill={`url(#${bgId})`} />
        <rect width="300" height="400" fill={`url(#${glowId})`} />

        {/* faint formation grid */}
        <g stroke={c2} strokeWidth="0.5" opacity="0.06">
          {Array.from({ length: 9 }).map((_, i) => <line key={`v${i}`} x1={(i + 1) * 30} y1="0" x2={(i + 1) * 30} y2="400" />)}
          {Array.from({ length: 12 }).map((_, i) => <line key={`h${i}`} x1="0" y1={(i + 1) * 30} x2="300" y2={(i + 1) * 30} />)}
        </g>

        {/* ghosted monogram */}
        <text x="150" y="235" textAnchor="middle" fontFamily="var(--font-display)" fontSize="200" fontWeight="700" fill={c0} opacity="0.07">
          {monogram}
        </text>

        {/* scattered geometry */}
        {art.shapes.map((s) => {
          if (s.type === 0) return <circle key={s.i} cx={s.x} cy={s.y} r={s.s / 2} fill={s.color} opacity={s.opacity} />;
          if (s.type === 1) return <rect key={s.i} x={s.x - s.s / 2} y={s.y - s.s / 2} width={s.s} height={s.s} fill={s.color} opacity={s.opacity} transform={`rotate(45 ${s.x} ${s.y})`} />;
          if (s.type === 2) return <path key={s.i} d={`M ${s.x} ${s.y - s.s / 2} L ${s.x + s.s / 2} ${s.y + s.s / 2} L ${s.x - s.s / 2} ${s.y + s.s / 2} Z`} fill={s.color} opacity={s.opacity} />;
          return <circle key={s.i} cx={s.x} cy={s.y} r={s.s / 2} fill="none" stroke={s.color} strokeWidth="1.5" opacity={s.opacity} />;
        })}

        {/* central formation emblem */}
        <g transform={`translate(150 172) rotate(${art.rot})`}>
          <circle r="96" fill="none" stroke={c1} strokeWidth="1" strokeDasharray="3 9" opacity="0.35" />
          <rect x="-75" y="-75" width="150" height="150" fill="none" stroke={c0} strokeWidth="1.5" opacity="0.5" transform="rotate(45)" />
          <rect x="-52" y="-52" width="104" height="104" fill="none" stroke={c1} strokeWidth="1.5" opacity="0.4" transform="rotate(45)" />
          <rect x="-29" y="-29" width="58" height="58" fill="none" stroke={c2} strokeWidth="1.5" opacity="0.6" transform="rotate(45)" />
          <rect x="-9" y="-9" width="18" height="18" fill={c0} opacity="0.85" transform="rotate(45)" />
        </g>

        {/* corner accents */}
        <g stroke={c1} strokeWidth="2" opacity="0.5">
          <line x1="252" y1="20" x2="280" y2="48" />
          <line x1="20" y1="352" x2="48" y2="380" />
        </g>
      </svg>

      {/* difficulty tag */}
      <span className="absolute left-2 top-2 rounded-md border border-white/10 bg-ink/70 px-1.5 py-0.5 text-[0.6rem] font-medium uppercase tracking-wide text-fg backdrop-blur-sm">
        {difficulty}
      </span>

      {/* due badge */}
      {due > 0 && (
        <span className="absolute right-2 top-2 rounded-full bg-gold px-2 py-0.5 text-[0.65rem] font-bold text-ink shadow-md">
          {due} due
        </span>
      )}

      {/* bottom scrim + progress */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/75 to-transparent p-2.5 pt-9">
        {license && (
          <span className="mb-1.5 inline-block max-w-full truncate rounded border border-white/10 bg-ink/70 px-1.5 py-0.5 align-middle text-[0.55rem] font-medium uppercase tracking-wide text-muted backdrop-blur-sm">
            {license}
          </span>
        )}
        <div className="h-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[0.62rem] text-muted">
          <span>{progress > 0 ? `${progress}% practiced` : 'Not started'}</span>
          <span>{exerciseCount} drills</span>
        </div>
      </div>
    </div>
  );
}