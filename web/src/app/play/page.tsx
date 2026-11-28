'use client';
import { Suspense } from 'react';
import Session from '../../components/Session';

export default function PlayPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-muted">
          Loading…
        </div>
      }
    >
      <Session />
    </Suspense>
  );
}