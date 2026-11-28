'use client';
import { useEffect } from 'react';
import { seedBundledRepo } from '../lib/db';

export default function SeedOnBoot() {
  useEffect(() => {
    seedBundledRepo().catch((e) => console.error('seed failed', e));
  }, []);
  return null;
}
