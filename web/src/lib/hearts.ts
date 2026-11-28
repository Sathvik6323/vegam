export interface HeartsState { count: number; date: string; lastRegen: number; }

export function refreshHearts(prev: HeartsState | undefined): HeartsState {
  const today = new Date().toISOString().slice(0,10);
  const now = Date.now();
  if (!prev || prev.date !== today) {
    return { count: 5, date: today, lastRegen: now };
  }
  // regen 1 per 10 min, cap 5
  const elapsedMin = (now - prev.lastRegen) / 60000;
  const regen = Math.floor(elapsedMin / 10);
  if (regen <= 0) return prev;
  return { count: Math.min(5, prev.count + regen), date: today, lastRegen: prev.lastRegen + regen * 10 * 60000 };
}

export function deductHeart(state: HeartsState): HeartsState {
  return { ...state, count: Math.max(0, state.count - 1) };
}
