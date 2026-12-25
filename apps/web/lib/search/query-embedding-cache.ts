export const DEFAULT_QUERY_CACHE_TTL_MS = 5 * 60_000;
export const DEFAULT_QUERY_CACHE_MAX_ENTRIES = 100;

export interface QueryEmbeddingCacheOptions {
  embedQuery: (text: string) => Promise<number[]>;
  ttlMs?: number;
  maxEntries?: number;
  now?: () => number;
}

function normalizeCacheKey(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Wraps a query embedding function with a small bounded TTL cache so repeated
 * searches (debounce retries, back navigation) do not call Gemini again.
 */
export function createCachedQueryEmbedder(
  options: QueryEmbeddingCacheOptions,
): (text: string) => Promise<number[]> {
  const ttlMs = options.ttlMs ?? DEFAULT_QUERY_CACHE_TTL_MS;
  const maxEntries = options.maxEntries ?? DEFAULT_QUERY_CACHE_MAX_ENTRIES;
  const now = options.now ?? Date.now;

  if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
    throw new RangeError('Query cache ttlMs must be positive.');
  }
  if (!Number.isInteger(maxEntries) || maxEntries <= 0) {
    throw new RangeError('Query cache maxEntries must be a positive integer.');
  }

  const cache = new Map<string, { vector: number[]; expiresAt: number }>();

  return async function embedQueryCached(text: string): Promise<number[]> {
    const key = normalizeCacheKey(text);
    const timestamp = now();
    const cached = cache.get(key);

    if (cached && cached.expiresAt > timestamp) {
      cache.delete(key);
      cache.set(key, cached);
      return [...cached.vector];
    }
    if (cached) cache.delete(key);

    const vector = await options.embedQuery(text);
    cache.set(key, { vector: [...vector], expiresAt: timestamp + ttlMs });

    while (cache.size > maxEntries) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey === undefined) break;
      cache.delete(oldestKey);
    }

    return [...vector];
  };
}
