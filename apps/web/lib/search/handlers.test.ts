import type { SearchResult } from '@fixrecall/shared';
import { describe, expect, it, vi } from 'vitest';

import type { ApiAuthResult } from '@/lib/api-auth';
import { apiError } from '@/lib/api/errors';
import { EmbeddingUnavailableError, GeminiConfigError } from '@/lib/embeddings';
import { createRateLimiter } from '@/lib/rate-limit';
import { SupabaseConfigError } from '@/lib/supabase/config';

import { createSearchHandlers, type SearchHandlerDeps } from './handlers';
import { SearchRepositoryError } from './repository';
import type { SearchService } from './service';

const result: SearchResult = {
  id: '00000000-0000-4000-8000-000000000001',
  title: 'Fix CORS error',
  snippet: 'Add the origin to the allowlist',
  errorText: 'Blocked by CORS policy',
  solutionText: 'Add the origin to the allowlist',
  sourceDomain: 'example.com',
  sourceUrl: 'https://example.com/cors',
  tags: ['cors'],
  createdAt: '2026-12-24T10:00:00.000Z',
  score: 0.032,
};

function setup(overrides: Partial<SearchHandlerDeps> = {}) {
  const searchId = '00000000-0000-4000-8000-000000000099';
  const service: SearchService = {
    search: vi.fn(async () => ({ results: [result], searchId })),
    recordClick: vi.fn(async () => true),
  };
  const createService = vi.fn(() => service);
  const authenticate = vi.fn(async (): Promise<ApiAuthResult> => ({
    ok: true,
    user: { id: 'user-a', email: 'a@example.com' },
    token: 'token-a',
  }));
  const deps: SearchHandlerDeps = {
    authenticate,
    createService,
    rateLimiter: createRateLimiter({ limit: 60, windowMs: 60_000, now: () => 0 }),
    ...overrides,
  };

  return {
    service,
    createService,
    deps,
    handlers: createSearchHandlers(deps),
  };
}

function jsonRequest(body: unknown, rawBody?: string): Request {
  return new Request('http://localhost/api/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-a' },
    body: rawBody ?? JSON.stringify(body),
  });
}

describe('search handlers', () => {
  it('returns results with status 200 and no-store cache headers', async () => {
    const { handlers, service } = setup();

    const response = await handlers.search(jsonRequest({ query: '  browser refuses API  ' }));

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toEqual({
      results: [result],
      searchId: '00000000-0000-4000-8000-000000000099',
    });
    expect(service.search).toHaveBeenCalledWith('user-a', {
      query: 'browser refuses API',
      limit: 10,
      mode: 'hybrid',
    });
  });

  it('passes custom limit and mode through to the service', async () => {
    const { handlers, service } = setup();

    await handlers.search(jsonRequest({ query: 'cors', limit: 5, mode: 'keyword' }));

    expect(service.search).toHaveBeenCalledWith('user-a', {
      query: 'cors',
      limit: 5,
      mode: 'keyword',
    });
  });

  it('returns 401 and skips the service when authentication fails', async () => {
    const failedAuth = vi.fn(async (): Promise<ApiAuthResult> => ({
      ok: false,
      response: apiError(401, 'unauthorized', 'Missing token.'),
    }));
    const { handlers, service } = setup({ authenticate: failedAuth });

    const response = await handlers.search(jsonRequest({ query: 'cors' }));

    expect(response.status).toBe(401);
    expect(service.search).not.toHaveBeenCalled();
  });

  it('returns 429 with Retry-After when rate limited', async () => {
    const { handlers, service } = setup({
      rateLimiter: createRateLimiter({ limit: 1, windowMs: 60_000, now: () => 0 }),
    });
    await handlers.search(jsonRequest({ query: 'first' }));

    const response = await handlers.search(jsonRequest({ query: 'second' }));

    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('60');
    await expect(response.json()).resolves.toMatchObject({
      error: { code: 'rate_limited' },
    });
    expect(service.search).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid JSON with the shared error shape', async () => {
    const { handlers, service } = setup();

    const response = await handlers.search(jsonRequest({}, '{'));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'invalid_json', message: 'Request body must be valid JSON.' },
    });
    expect(service.search).not.toHaveBeenCalled();
  });

  it('returns 400 validation_error for an empty or invalid query', async () => {
    const { handlers, service } = setup();

    const empty = await handlers.search(jsonRequest({ query: '   ' }));
    const long = await handlers.search(jsonRequest({ query: 'x'.repeat(501) }));
    const badLimit = await handlers.search(jsonRequest({ query: 'cors', limit: 0 }));

    expect(empty.status).toBe(400);
    expect(long.status).toBe(400);
    expect(badLimit.status).toBe(400);
    await expect(empty.json()).resolves.toMatchObject({
      error: { code: 'validation_error' },
    });
    expect(service.search).not.toHaveBeenCalled();
  });

  it('maps service errors to the shared error envelope', async () => {
    const cases: Array<[unknown, number, string]> = [
      [new GeminiConfigError(), 500, 'server_not_configured'],
      [new SupabaseConfigError(), 500, 'server_not_configured'],
      [new EmbeddingUnavailableError(), 503, 'embedding_unavailable'],
      [new SearchRepositoryError('failed'), 503, 'database_unavailable'],
      [new Error('boom'), 500, 'internal_error'],
    ];

    for (const [error, status, code] of cases) {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const { handlers, service } = setup();
      vi.mocked(service.search).mockRejectedValueOnce(error);

      const response = await handlers.search(jsonRequest({ query: 'cors' }));

      expect(response.status).toBe(status);
      await expect(response.json()).resolves.toMatchObject({ error: { code } });
      errorSpy.mockRestore();
    }
  });
});

describe('search click handler', () => {
  const searchId = '00000000-0000-4000-8000-000000000099';
  const clickedId = '00000000-0000-4000-8000-000000000001';

  function clickRequest(body: unknown, rawBody?: string): Request {
    return new Request('http://localhost/api/search/click', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-a' },
      body: rawBody ?? JSON.stringify(body),
    });
  }

  it('records a click and returns 204 with no-store headers', async () => {
    const { handlers, service } = setup();

    const response = await handlers.click(clickRequest({ searchId, clickedId }));

    expect(response.status).toBe(204);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(service.recordClick).toHaveBeenCalledWith('user-a', searchId, clickedId);
  });

  it('returns 404 when the search event or result is not found', async () => {
    const { handlers, service } = setup();
    vi.mocked(service.recordClick).mockResolvedValueOnce(false);

    const response = await handlers.click(clickRequest({ searchId, clickedId }));

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toMatchObject({ error: { code: 'not_found' } });
  });

  it('rejects invalid JSON and invalid ids with the shared error shape', async () => {
    const { handlers, service } = setup();

    const malformed = await handlers.click(clickRequest({}, '{'));
    const invalid = await handlers.click(clickRequest({ searchId: 'nope', clickedId }));

    expect(malformed.status).toBe(400);
    await expect(malformed.json()).resolves.toMatchObject({ error: { code: 'invalid_json' } });
    expect(invalid.status).toBe(400);
    await expect(invalid.json()).resolves.toMatchObject({ error: { code: 'validation_error' } });
    expect(service.recordClick).not.toHaveBeenCalled();
  });

  it('returns 401 and skips the service when authentication fails', async () => {
    const failedAuth = vi.fn(async (): Promise<ApiAuthResult> => ({
      ok: false,
      response: apiError(401, 'unauthorized', 'Missing token.'),
    }));
    const { handlers, service } = setup({ authenticate: failedAuth });

    const response = await handlers.click(clickRequest({ searchId, clickedId }));

    expect(response.status).toBe(401);
    expect(service.recordClick).not.toHaveBeenCalled();
  });

  it('maps database errors while recording a click', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { handlers, service } = setup();
    vi.mocked(service.recordClick).mockRejectedValueOnce(new SearchRepositoryError('failed'));

    const response = await handlers.click(clickRequest({ searchId, clickedId }));

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: 'database_unavailable' },
    });
    errorSpy.mockRestore();
  });
});
