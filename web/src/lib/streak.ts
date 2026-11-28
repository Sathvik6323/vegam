export function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

export function yesterdayStr(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

export interface StreakState { count: number; lastDate: string; }

export function updateStreak(prev: StreakState | undefined): StreakState {
  const today = todayStr();
  if (!prev) return { count: 1, lastDate: today };
  if (prev.lastDate === today) return prev;
  if (prev.lastDate === yesterdayStr()) return { count: prev.count + 1, lastDate: today };
  return { count: 1, lastDate: today };
}
