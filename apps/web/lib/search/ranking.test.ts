import { describe, expect, it } from 'vitest';

import { RRF_K, reciprocalRankFusion } from './ranking';

function scoreAtRank(rank: number, k = RRF_K): number {
  return 1 / (k + rank + 1);
}

describe('reciprocalRankFusion', () => {
  it('returns an empty list when both inputs are empty', () => {
    expect(reciprocalRankFusion([], [])).toEqual([]);
  });

  it('ranks a single list in its original order', () => {
    const fused = reciprocalRankFusion(['a', 'b', 'c'], [], { k: 10 });

    expect(fused.map((item) => item.id)).toEqual(['a', 'b', 'c']);
    expect(fused[0]?.score).toBeCloseTo(scoreAtRank(0, 10));
    expect(fused[2]?.score).toBeCloseTo(scoreAtRank(2, 10));
  });

  it('adds contributions for items present in both lists', () => {
    const fused = reciprocalRankFusion(['a', 'b'], ['b', 'c'], { k: 10 });

    expect(fused.map((item) => item.id)).toEqual(['b', 'a', 'c']);
    expect(fused[0]?.score).toBeCloseTo(scoreAtRank(1, 10) + scoreAtRank(0, 10));
    expect(fused[1]?.score).toBeCloseTo(scoreAtRank(0, 10));
    expect(fused[2]?.score).toBeCloseTo(scoreAtRank(1, 10));
  });

  it('only counts the first occurrence of a duplicate id within one list', () => {
    const fused = reciprocalRankFusion(['a', 'a', 'b'], [], { k: 10 });

    expect(fused.map((item) => item.id)).toEqual(['a', 'b']);
    expect(fused[0]?.score).toBeCloseTo(scoreAtRank(0, 10));
    expect(fused[1]?.score).toBeCloseTo(scoreAtRank(2, 10));
  });

  it('keeps the first-seen order when scores tie', () => {
    const fused = reciprocalRankFusion(['a'], ['b'], { k: 10 });

    expect(fused.map((item) => item.id)).toEqual(['a', 'b']);
    expect(fused[0]?.score).toBeCloseTo(fused[1]?.score ?? 0);
  });

  it('uses k=60 by default and rejects invalid k values', () => {
    const fused = reciprocalRankFusion(['a'], []);
    expect(fused[0]?.score).toBeCloseTo(1 / 61);
    expect(() => reciprocalRankFusion(['a'], [], { k: 0 })).toThrow(RangeError);
    expect(() => reciprocalRankFusion(['a'], [], { k: Number.NaN })).toThrow(RangeError);
  });
});
