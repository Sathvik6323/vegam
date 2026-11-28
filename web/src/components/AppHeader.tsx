'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Flame, Activity, Heart, BookOpen, Layers } from 'lucide-react';
import { getSetting } from '../lib/db';
import ThemeSwitcher from './ThemeSwitcher';

function Mark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
      <path d="M16 2 30 16 16 30 2 16Z" stroke="currentColor" strokeWidth="1.6" opacity="0.55" />
      <path d="M16 8 24 16 16 24 8 16Z" fill="currentColor" opacity="0.9" />
      <path d="M16 2v28M2 16h28" stroke="currentColor" strokeWidth="0.8" opacity="0.25" />
    </svg>
  );
}

export default function AppHeader() {
  const pathname = usePathname();
  const [streak, setStreak] = useState(0);
  const [elo, setElo] = useState(1200);
  const [hearts, setHearts] = useState(5);

  useEffect(() => {
    (async () => {
      const s = await getSetting<any>('streak');
      setStreak(s?.count || 0);
      setElo((await getSetting<number>('elo')) || 1200);
      const h = await getSetting<any>('hearts');
      setHearts(h?.count ?? 5);
    })();
  }, [pathname]);

  const tabs = [
    { href: '/', label: 'Library', icon: BookOpen },
    { href: '/repos', label: 'Repos', icon: Layers },
  ];

  return (
    <header className="sticky top-0 z-20 border-b border-line/70 bg-ink/75 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-5">
          <Link href="/" className="flex items-center gap-2.5 text-accent">
            <Mark className="h-7 w-7" />
            <span className="display text-lg font-bold tracking-tight text-fg">VYUHA</span>
          </Link>
          <nav className="flex items-center gap-1" aria-label="Primary">
            {tabs.map((t) => {
              const active = t.href === '/' ? pathname === '/' : pathname.startsWith(t.href);
              const Icon = t.icon;
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${active ? 'bg-accent/12 text-accent' : 'text-muted hover:bg-surface2/70 hover:text-fg'}`}
                >
                  <Icon className="h-4 w-4" aria-hidden /> {t.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-surface/60 px-2.5 py-1 text-gold" title="Daily streak">
            <Flame className="h-3.5 w-3.5" aria-hidden /> {streak}
          </span>
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-surface/60 px-2.5 py-1 text-azure" title="Elo rating">
            <Activity className="h-3.5 w-3.5" aria-hidden /> {elo}
          </span>
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-surface/60 px-2.5 py-1 text-coral" title="Hearts">
            <Heart className="h-3.5 w-3.5" aria-hidden /> {hearts}
          </span>
          <span className="mx-0.5 h-5 w-px bg-line" aria-hidden />
          <ThemeSwitcher />
        </div>
      </div>
    </header>
  );
}