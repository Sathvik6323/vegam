export interface Modifiers {
  blindSyntax?: boolean;
  suddenDeath?: boolean;
  turboClock?: boolean;
}

export function computeXp(elo: number, correct: boolean, mods: Modifiers = {}): number {
  if (!correct) return 0;
  const base = 10;
  const diffFactor = Math.max(0.8, Math.min(2.0, elo / 1000));
  let mult = 1;
  if (mods.blindSyntax) mult *= 1.5;
  if (mods.suddenDeath) mult *= 2.0;
  if (mods.turboClock) mult *= 1.4;
  return Math.round(base * diffFactor * mult);
}
