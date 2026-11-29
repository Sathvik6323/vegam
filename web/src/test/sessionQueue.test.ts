import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/wasm', () => ({ getWasm: vi.fn() }));

import { getWasm } from '../lib/wasm';
import { buildAdaptiveQueue } from '../lib/sessionQueue';

const mockedGetWasm = vi.mocked(getWasm);

describe('buildAdaptiveQueue', () => {
  beforeEach(() => mockedGetWasm.mockReset());

  it('uses Rust/WASM indices when available', async () => {
    mockedGetWasm.mockResolvedValue({
      build_review_queue_json: vi.fn(() => JSON.stringify([2, 0, 1])),
    } as any);

    const out = await buildAdaptiveQueue([{ elo: 900 }, { elo: 1200 }, { elo: 1500 }], 1200, 3);
    expect(out).toEqual([2, 0, 1]);
  });

  it('falls back to a deterministic warm-up/stretch/finish queue', async () => {
    mockedGetWasm.mockResolvedValue({} as any);
    const items = [{ elo: 700 }, { elo: 900 }, { elo: 1100 }, { elo: 1500 }, { elo: 1700 }];

    const out = await buildAdaptiveQueue(items, 1200, 5);
    expect(out).toHaveLength(5);
    expect(new Set(out).size).toBe(5);
    expect(out[0]).toBe(1);
  });

  it('interleaves concept tags when alternatives exist', async () => {
    mockedGetWasm.mockResolvedValue({} as any);
    const items = [
      { elo: 1000, concept_tag: 'a' },
      { elo: 1000, concept_tag: 'a' },
      { elo: 1000, concept_tag: 'b' },
      { elo: 1000, concept_tag: 'b' },
    ];

    const out = await buildAdaptiveQueue(items, 1200, 4);
    expect(out.map((i) => items[i].concept_tag)).toEqual(['a', 'b', 'a', 'b']);
  });
});
