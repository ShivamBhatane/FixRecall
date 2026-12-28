import { describe, expect, it, vi } from 'vitest';

import { createCachedQueryEmbedder } from './query-embedding-cache';

describe('createCachedQueryEmbedder', () => {
  it('caches normalized queries and returns defensive copies', async () => {
    const now = 0;
    const embedQuery = vi.fn(async () => [1, 2, 3]);
    const cached = createCachedQueryEmbedder({
      embedQuery,
      ttlMs: 1000,
      now: () => now,
    });

    const first = await cached('  Browser   REFUSES API  ');
    first[0] = 99;
    const second = await cached('browser refuses api');

    expect(second).toEqual([1, 2, 3]);
    expect(embedQuery).toHaveBeenCalledTimes(1);
    expect(embedQuery).toHaveBeenCalledWith('  Browser   REFUSES API  ');
  });

  it('embeds different queries separately', async () => {
    const now = 0;
    const embedQuery = vi.fn(async (text: string) => [text.length]);
    const cached = createCachedQueryEmbedder({ embedQuery, now: () => now });

    await expect(cached('cors')).resolves.toEqual([4]);
    await expect(cached('cors policy')).resolves.toEqual([11]);
    expect(embedQuery).toHaveBeenCalledTimes(2);
  });

  it('refreshes entries after the TTL expires', async () => {
    let now = 0;
    const embedQuery = vi.fn(async () => [now]);
    const cached = createCachedQueryEmbedder({ embedQuery, ttlMs: 1000, now: () => now });

    await expect(cached('cors')).resolves.toEqual([0]);
    now = 999;
    await expect(cached('cors')).resolves.toEqual([0]);
    now = 1000;
    await expect(cached('cors')).resolves.toEqual([1000]);
    expect(embedQuery).toHaveBeenCalledTimes(2);
  });

  it('evicts the least recently used entry past maxEntries', async () => {
    const embedQuery = vi.fn(async (text: string) => [text.length]);
    const cached = createCachedQueryEmbedder({
      embedQuery,
      maxEntries: 2,
      now: () => 0,
    });

    await cached('one');
    await cached('two');
    await cached('one');
    await cached('three');
    await cached('one');
    await cached('two');

    expect(embedQuery.mock.calls.map(([text]) => text)).toEqual(['one', 'two', 'three', 'two']);
  });

  it('validates cache options', () => {
    expect(() => createCachedQueryEmbedder({ embedQuery: async () => [], ttlMs: 0 })).toThrow(
      RangeError,
    );
    expect(() => createCachedQueryEmbedder({ embedQuery: async () => [], maxEntries: 0 })).toThrow(
      RangeError,
    );
  });
});
