export const RRF_K = 60;

export interface FusedRank {
  id: string;
  score: number;
}

export interface RrfOptions {
  k?: number;
}

/**
 * Reciprocal Rank Fusion combines ranked lists from different search methods
 * without needing their raw scores to be comparable. Each list contributes
 * 1 / (k + rank) for every item, and items are returned by descending fused
 * score. Duplicate ids inside one list only count at their best (first) rank.
 */
export function reciprocalRankFusion(
  keywordIds: readonly string[],
  vectorIds: readonly string[],
  options: RrfOptions = {},
): FusedRank[] {
  const k = options.k ?? RRF_K;
  if (!Number.isFinite(k) || k <= 0) {
    throw new RangeError('RRF k must be a positive number.');
  }

  const fused = new Map<string, { score: number; order: number }>();
  let order = 0;

  const addList = (ids: readonly string[]) => {
    const seen = new Set<string>();
    ids.forEach((id, index) => {
      if (seen.has(id)) return;
      seen.add(id);
      const existing = fused.get(id);
      const contribution = 1 / (k + index + 1);
      if (existing) {
        existing.score += contribution;
      } else {
        fused.set(id, { score: contribution, order });
        order += 1;
      }
    });
  };

  addList(keywordIds);
  addList(vectorIds);

  return [...fused.entries()]
    .map(([id, entry]) => ({ id, score: entry.score, order: entry.order }))
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(({ id, score }) => ({ id, score }));
}
