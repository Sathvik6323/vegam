'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { House } from 'lucide-react';
import ThemeSwitcher from './ThemeSwitcher';

function Mark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" fill="none">
      <path d="M16 2 30 16 16 30 2 16Z" stroke="currentColor" strokeWidth="1.6" opacity="0.55" />
      <path d="M16 8 24 16 16 24 8 16Z" fill="currentColor" opacity="0.9" />
    </svg>
  );
}

/* Shared chrome for every session/lesson surface: a persistent Home control
   and the theme switcher, so the learner can leave or restyle at any time. */
export default function SessionBar({ children }: { children?: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b border-line/70 bg-ink/75 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <Link href="/" className="btn btn-ghost px-3 py-1.5 text-sm">
            <House className="h-4 w-4" aria-hidden /> Home
          </Link>
          <Link href="/" className="flex items-center gap-2 text-accent" aria-label="Vyuha home">
            <Mark className="h-5 w-5" />
            <span className="display text-sm font-bold tracking-tight text-fg">VYUHA</span>
          </Link>
          <ThemeSwitcher />
        </div>
      </header>
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}