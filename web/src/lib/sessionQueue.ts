import { getWasm } from './wasm';

export interface SessionQueueItem {
  elo: number;
  concept_tag?: string;
}

function expected(userElo: number, itemElo: number): number {
  return 1 / (1 + Math.pow(10, (itemElo - userElo) / 400));
}

function fallbackQueue(items: SessionQueueItem[], userElo: number, count: number): number[] {
  const n = Math.min(Math.max(0, count), items.length);
  if (n === 0) return [];
  const targets = n === 1 ? [0.82] : [0.85, ...Array<number>(n - 2).fill(0.575), 0.85];
  const used = new Set<number>();
  const out: number[] = [];

  for (const target of targets) {
    const lastTag = out.length ? items[out[out.length - 1]]?.concept_tag : undefined;
    let best = -1;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let i = 0; i < items.length; i++) {
      if (used.has(i)) continue;
      if (lastTag && items[i].concept_tag === lastTag) continue;
      const distance = Math.abs(expected(userElo, items[i].elo) - target);
      if (distance < bestDistance) {
        best = i;
        bestDistance = distance;
      }
    }
    if (best < 0) {
      for (let i = 0; i < items.length; i++) {
        if (!used.has(i)) { best = i; break; }
      }
    }
    if (best < 0) break;
    used.add(best);
    out.push(best);
  }
  return out;
}

export async function buildAdaptiveQueue(
  items: SessionQueueItem[],
  userElo: number,
  count: number,
): Promise<number[]> {
  if (!items.length || count <= 0) return [];
  try {
    const wasm = await getWasm();
    const indices = JSON.parse(wasm.build_review_queue_json(JSON.stringify(items), userElo, count));
    return Array.isArray(indices) ? indices.filter((i: unknown) => Number.isInteger(i)) as number[] : [];
  } catch {
    return fallbackQueue(items, userElo, count);
  }
}
