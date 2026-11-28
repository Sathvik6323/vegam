export function seedFrom(date: string): number {
  let h = 0xcbf29ce4;
  for (let i = 0; i < date.length; i++) {
    h ^= date.charCodeAt(i);
    h = (h * 0x100000001) >>> 0;
  }
  return h;
}

export function selectDaily<T>(items: T[], date: string, count: number, key: (t: T) => string): T[] {
  if (items.length === 0) return [];
  const seed = seedFrom(date);
  const arr = items.map((it, i) => ({ it, sort: (seed ^ (i * 2654435761)) >>> 0 }));
  arr.sort((a, b) => a.sort - b.sort);
  return arr.slice(0, Math.min(count, arr.length)).map((x) => x.it);
}
