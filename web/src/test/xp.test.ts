import { describe, it, expect } from 'vitest';
import { computeXp } from '../lib/xp';

describe('computeXp', () => {
  it('returns 0 for incorrect', () => {
    expect(computeXp(1200, false)).toBe(0);
  });
  it('applies blind syntax multiplier', () => {
    const base = computeXp(1000, true, {});
    const blind = computeXp(1000, true, { blindSyntax: true });
    expect(blind).toBeGreaterThan(base);
  });
  it('stacks modifiers', () => {
    const x = computeXp(1000, true, { blindSyntax: true, suddenDeath: true, turboClock: true });
    expect(x).toBeGreaterThan(computeXp(1000, true, { blindSyntax: true }));
  });
});
