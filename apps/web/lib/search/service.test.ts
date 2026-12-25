import type { Fix, SearchRequest } from '@fixrecall/shared';
import { describe, expect, it, vi } from 'vitest';

import { EmbeddingUnavailableError, GeminiConfigError } from '@/lib/embeddings';

import type { SearchRepository } from './repository';
import { createSearchService } from './service';

function makeFix(n: number, overrides: Partial<Fix> = {}): Fix {
  return {
    id: `00000000-0000-4000-8000-00000000000${n}`,
    title: `Fix ${n}`,
    errorText: `Error ${n}`,
    solutionText: `Solution ${n}`,
    note: '',
    sourceUrl: `https://example.com/${n}`,
    sourceDomain: 'example.com',
    tags: [],
    createdAt: '2026-12-24T10:00:00.000Z',
    updatedAt: '2026-12-24T10:00:00.000Z',
    ...overrides,
  };
}

function request(overrides: Partial<SearchRequest> = {}): SearchRequest {
  return { query: 'cors error', limit: 10, mode: 'hybrid', ...overrides };
}

function setup(
  options: {
    keywordFixes?: Fix[];
    vectorFixes?: Fix[];
    embedQuery?: () => Promise<number[]>;
  } = {},
) {
  const keywordFixes = options.keywordFixes ?? [];
  const vectorFixes = options.vectorFixes ?? [];
  const repository: SearchRepository = {
    keywordSearch: vi.fn(async () => keywordFixes),
    vectorSearch: vi.fn(async () => vectorFixes),
    recordSearch: vi.fn(async () => '00000000-0000-4000-8000-000000000099'),
    recordClick: vi.fn(async () => true),
  };
  const embedQuery = vi.fn(options.embedQuery ?? (async () => new Array(768).fill(0.1)));
  const service = createSearchService(repository, { embedQuery });
  return { service, repository, embedQuery };
}

describe('createSearchService', () => {
  it('merges keyword and vector results with Reciprocal Rank Fusion', async () => {
    const a = makeFix(1);
    const b = makeFix(2);
    const c = makeFix(3);
    const { service, repository, embedQuery } = setup({
      keywordFixes: [a, b],
      vectorFixes: [b, c],
    });

    const { results } = await service.search('user-a', request());

    expect(results.map((result) => result.id)).toEqual([b.id, a.id, c.id]);
    expect(embedQuery).toHaveBeenCalledWith('cors error');
    expect(repository.keywordSearch).toHaveBeenCalledWith('user-a', 'cors error', 20);
    expect(repository.vectorSearch).toHaveBeenCalledWith('user-a', expect.any(Array), 20);
    expect(results[0]?.score).toBeGreaterThan(results[1]?.score ?? 0);
    expect(results[0]).toMatchObject({
      title: b.title,
      errorText: b.errorText,
      solutionText: b.solutionText,
      snippet: expect.any(String),
      sourceUrl: b.sourceUrl,
      sourceDomain: b.sourceDomain,
    });
  });

  it('records the search event with the returned result ids', async () => {
    const a = makeFix(1);
    const b = makeFix(2);
    const { service, repository } = setup({ keywordFixes: [a, b] });

    const response = await service.search('user-a', request({ mode: 'keyword' }));

    expect(response.searchId).toBe('00000000-0000-4000-8000-000000000099');
    expect(repository.recordSearch).toHaveBeenCalledWith('user-a', 'cors error', [a.id, b.id]);
  });

  it('still returns results when the search event cannot be logged', async () => {
    const a = makeFix(1);
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { service, repository } = setup({ keywordFixes: [a] });
    vi.mocked(repository.recordSearch).mockRejectedValueOnce(new Error('analytics down'));

    const response = await service.search('user-a', request({ mode: 'keyword' }));

    expect(response.results.map((result) => result.id)).toEqual([a.id]);
    expect(response.searchId).toBeNull();
    expect(warning).toHaveBeenCalledTimes(1);
    warning.mockRestore();
  });

  it('records clicks and reports whether the event was updated', async () => {
    const { service, repository } = setup();
    const clickedId = '00000000-0000-4000-8000-000000000001';

    const recorded = await service.recordClick(
      'user-a',
      '00000000-0000-4000-8000-000000000099',
      clickedId,
    );

    expect(recorded).toBe(true);
    expect(repository.recordClick).toHaveBeenCalledWith(
      'user-a',
      '00000000-0000-4000-8000-000000000099',
      clickedId,
    );

    vi.mocked(repository.recordClick).mockResolvedValueOnce(false);
    await expect(
      service.recordClick('user-a', '00000000-0000-4000-8000-000000000099', clickedId),
    ).resolves.toBe(false);
  });

  it('honours the requested limit and searches a wider candidate pool', async () => {
    const fixes = [1, 2, 3, 4].map((n) => makeFix(n));
    const { service, repository } = setup({ keywordFixes: fixes });

    const { results } = await service.search('user-a', request({ limit: 2, mode: 'keyword' }));

    expect(results).toHaveLength(2);
    expect(repository.keywordSearch).toHaveBeenCalledWith('user-a', 'cors error', 20);
  });

  it('caps candidates at 50 for large limits', async () => {
    const { service, repository } = setup();
    await service.search('user-a', request({ limit: 25 }));
    expect(repository.keywordSearch).toHaveBeenCalledWith('user-a', 'cors error', 50);
  });

  it('runs keyword-only search without calling Gemini', async () => {
    const a = makeFix(1);
    const { service, repository, embedQuery } = setup({ keywordFixes: [a] });

    const { results } = await service.search('user-a', request({ mode: 'keyword' }));

    expect(results.map((result) => result.id)).toEqual([a.id]);
    expect(embedQuery).not.toHaveBeenCalled();
    expect(repository.vectorSearch).not.toHaveBeenCalled();
  });

  it('runs vector-only search', async () => {
    const a = makeFix(1);
    const { service, repository } = setup({ vectorFixes: [a] });

    const { results } = await service.search('user-a', request({ mode: 'vector' }));

    expect(results.map((result) => result.id)).toEqual([a.id]);
    expect(repository.keywordSearch).not.toHaveBeenCalled();
    expect(repository.vectorSearch).toHaveBeenCalledTimes(1);
  });

  it('falls back to keyword-only results when the query embedding is unavailable', async () => {
    const a = makeFix(1);
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { service, repository } = setup({
      keywordFixes: [a],
      embedQuery: async () => {
        throw new EmbeddingUnavailableError();
      },
    });

    const { results } = await service.search('user-a', request());

    expect(results.map((result) => result.id)).toEqual([a.id]);
    expect(repository.vectorSearch).not.toHaveBeenCalled();
    expect(warning).toHaveBeenCalledTimes(1);
    warning.mockRestore();
  });

  it('also falls back when Gemini is not configured', async () => {
    const a = makeFix(1);
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { service } = setup({
      keywordFixes: [a],
      embedQuery: async () => {
        throw new GeminiConfigError();
      },
    });

    const { results } = await service.search('user-a', request());

    expect(results.map((result) => result.id)).toEqual([a.id]);
    warning.mockRestore();
  });

  it('propagates database failures instead of masking them', async () => {
    const { service, repository } = setup({
      embedQuery: async () => {
        throw new EmbeddingUnavailableError();
      },
    });
    vi.mocked(repository.keywordSearch).mockRejectedValue(new Error('db down'));

    await expect(service.search('user-a', request())).rejects.toThrow('db down');
  });

  it('propagates embedding failures in vector-only mode', async () => {
    const { service } = setup({
      embedQuery: async () => {
        throw new EmbeddingUnavailableError();
      },
    });

    await expect(service.search('user-a', request({ mode: 'vector' }))).rejects.toBeInstanceOf(
      EmbeddingUnavailableError,
    );
  });

  it('does not call vector search when gemini fails, even if keyword succeeds', async () => {
    const { service, repository } = setup({
      embedQuery: async () => {
        throw new EmbeddingUnavailableError();
      },
    });

    await service.search('user-a', request());

    expect(repository.keywordSearch).toHaveBeenCalledTimes(1);
    expect(repository.vectorSearch).not.toHaveBeenCalled();
  });
});
