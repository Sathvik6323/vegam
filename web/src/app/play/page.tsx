'use client';
import { Suspense } from 'react';
import Session from '../../components/Session';

export default function PlayPage() {
  return (
    <Suspense fallback={<div className="p-8 text-slate-300">Loading…</div>}>
      <Session />
    </Suspense>
  );
}
