import type { Fix } from '@fixrecall/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ApiError,
  DEFAULT_API_BASE_URL,
  createFixesApi,
  describeApiError,
  getApiBaseUrl,
  type ApiAuthClient,
} from './api';

const fix: Fix = {
  id: '00000000-0000-4000-8000-000000000001',
  title: 'Fix CORS error',
  errorText: 'Blocked by CORS policy',
  solutionText: 'Add the origin to the allowlist',
  note: '',
  sourceUrl: 'https://example.com/cors',
  sourceDomain: 'example.com',
  tags: ['cors'],
  createdAt: '2026-12-24T10:00:00.000Z',
  updatedAt: '2026-12-24T10:00:00.000Z',
};

const validDraft = {
  title: 'Fix CORS error',
  errorText: 'Blocked by CORS policy',
  solutionText: 'Add the origin to the allowlist',
  note: '',
  sourceUrl: 'https://example.com/cors',
  sourceDomain: 'example.com',
  tags: ['cors'],
};

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
}

function createAuthClient(
  options: {
    token?: string | null;
    refreshedToken?: string | null;
    refreshError?: unknown;
  } = {},
) {
  const token = options.token === undefined ? 'token-1' : options.token;
  const refreshedToken = options.refreshedToken === undefined ? 'token-2' : options.refreshedToken;

  const getSession = vi.fn(async () => ({
    data: { session: token ? { access_token: token } : null },
    error: null,
  }));
  const refreshSession = vi.fn(async () => ({
    data: { session: refreshedToken ? { access_token: refreshedToken } : null },
    error: options.refreshError ?? null,
  }));

  const client: ApiAuthClient = {
    auth: { getSession, refreshSession },
  };

  return { client, getSession, refreshSession };
}

function createFetchMock(
  handler: (url: string, init: RequestInit) => Response | Promise<Response>,
) {
  return vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) =>
    handler(String(input), init),
  );
}

let warnSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  warnSpy.mockRestore();
  vi.unstubAllEnvs();
});

describe('getApiBaseUrl', () => {
  it('defaults to localhost and trims configured trailing slashes', () => {
    vi.stubEnv('WXT_PUBLIC_API_BASE_URL', '');
    expect(getApiBaseUrl()).toBe(DEFAULT_API_BASE_URL);

    vi.stubEnv('WXT_PUBLIC_API_BASE_URL', ' https://api.example.com/ ');
    expect(getApiBaseUrl()).toBe('https://api.example.com');
  });
});

describe('createFixesApi', () => {
  it('lists fixes with the Supabase bearer token', async () => {
    const auth = createAuthClient();
    const fetchMock = createFetchMock(() => jsonResponse({ fixes: [fix] }));
    const api = createFixesApi({
      baseUrl: 'http://api.test/',
      fetchImpl: fetchMock as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });

    await expect(api.listFixes()).resolves.toEqual([fix]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api.test/api/fixes');
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer token-1');
  });

  it('accepts Postgres timestamptz offsets in list and create responses', async () => {
    const auth = createAuthClient();
    const storedFix = {
      ...fix,
      createdAt: '2026-12-24T10:00:00.123456+00:00',
      updatedAt: '2026-12-24T10:00:00.123456+00:00',
    };
    const fetchMock = createFetchMock((_url, init) =>
      init.method === 'POST'
        ? jsonResponse({ fix: storedFix }, { status: 201 })
        : jsonResponse({ fixes: [storedFix] }),
    );
    const api = createFixesApi({
      baseUrl: 'http://api.test',
      fetchImpl: fetchMock as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });

    await expect(api.listFixes()).resolves.toEqual([storedFix]);
    await expect(api.createFix(validDraft)).resolves.toEqual(storedFix);
  });

  it('creates a fix with a normalized JSON body', async () => {
    const auth = createAuthClient();
    const fetchMock = createFetchMock(() => jsonResponse({ fix }, { status: 201 }));
    const api = createFixesApi({
      baseUrl: 'http://api.test',
      fetchImpl: fetchMock as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });

    const result = await api.createFix({
      ...validDraft,
      title: '  Fix CORS error  ',
      tags: [' cors '],
    });

    expect(result).toEqual(fix);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api.test/api/fixes');
    expect(init.method).toBe('POST');
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer token-1');
    expect(new Headers(init.headers).get('content-type')).toBe('application/json');
    expect(JSON.parse(String(init.body))).toEqual({
      ...validDraft,
      title: 'Fix CORS error',
      tags: ['cors'],
    });
  });

  it('refreshes the session once on 401 and retries with the new token', async () => {
    const auth = createAuthClient({ token: 'expired-token', refreshedToken: 'fresh-token' });
    const fetchMock = createFetchMock((_url, init) => {
      const authorization = new Headers(init.headers).get('authorization');
      if (authorization === 'Bearer expired-token') {
        return jsonResponse(
          { error: { code: 'unauthorized', message: 'Token expired.' } },
          { status: 401 },
        );
      }
      return jsonResponse({ fixes: [fix] });
    });
    const api = createFixesApi({
      baseUrl: 'http://api.test',
      fetchImpl: fetchMock as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });

    await expect(api.listFixes()).resolves.toEqual([fix]);

    expect(auth.refreshSession).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondHeaders = (fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].headers;
    expect(new Headers(secondHeaders).get('authorization')).toBe('Bearer fresh-token');
  });

  it('reports a friendly expired-session error if the retry is still unauthorized', async () => {
    const auth = createAuthClient();
    const fetchMock = createFetchMock(() =>
      jsonResponse({ error: { code: 'unauthorized', message: 'Token expired.' } }, { status: 401 }),
    );
    const api = createFixesApi({
      baseUrl: 'http://api.test',
      fetchImpl: fetchMock as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });

    await expect(api.listFixes()).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
      code: 'unauthorized',
      message: 'Your session expired. Sign in again to continue.',
    });
    expect(auth.refreshSession).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('reports an expired-session error when refreshing returns no session', async () => {
    const auth = createAuthClient({ refreshedToken: null });
    const fetchMock = createFetchMock(() =>
      jsonResponse({ error: { code: 'unauthorized', message: 'Nope.' } }, { status: 401 }),
    );
    const api = createFixesApi({
      baseUrl: 'http://api.test',
      fetchImpl: fetchMock as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });

    await expect(api.listFixes()).rejects.toMatchObject({
      status: 401,
      code: 'unauthorized',
      message: 'Your session expired. Sign in again to continue.',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fails before fetching when there is no signed-in session', async () => {
    const auth = createAuthClient({ token: null });
    const fetchMock = createFetchMock(() => jsonResponse({ fixes: [] }));
    const api = createFixesApi({
      baseUrl: 'http://api.test',
      fetchImpl: fetchMock as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });

    await expect(api.listFixes()).rejects.toMatchObject({
      status: 401,
      code: 'unauthorized',
      message: 'You are signed out. Sign in with Google and try again.',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects an invalid draft before calling the API', async () => {
    const auth = createAuthClient();
    const fetchMock = createFetchMock(() => jsonResponse({ fix }));
    const api = createFixesApi({
      baseUrl: 'http://api.test',
      fetchImpl: fetchMock as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });

    await expect(api.createFix({ ...validDraft, title: '   ' })).rejects.toMatchObject({
      status: 400,
      code: 'validation_error',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('turns a shared error envelope into an ApiError with details', async () => {
    const auth = createAuthClient();
    const fetchMock = createFetchMock(() =>
      jsonResponse(
        {
          error: {
            code: 'validation_error',
            message: 'Check the fix and try again.',
            details: [{ path: 'title', message: 'Add a short title' }],
          },
        },
        { status: 400 },
      ),
    );
    const api = createFixesApi({
      baseUrl: 'http://api.test',
      fetchImpl: fetchMock as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });

    const error = await api.createFix(validDraft).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: 'validation_error',
      message: 'Check the fix and try again.',
      details: [{ path: 'title', message: 'Add a short title' }],
    });
  });

  it('falls back to a generic message for a non-JSON error response', async () => {
    const auth = createAuthClient();
    const fetchMock = createFetchMock(() => new Response('Bad gateway', { status: 502 }));
    const api = createFixesApi({
      baseUrl: 'http://api.test',
      fetchImpl: fetchMock as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });

    await expect(api.listFixes()).rejects.toMatchObject({
      status: 502,
      code: 'http_error',
      message: 'The FixRecall server returned an unexpected error (502). Please try again.',
    });
  });

  it('reports network failures with a helpful message', async () => {
    const auth = createAuthClient();
    const fetchMock = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    const api = createFixesApi({
      baseUrl: 'http://api.test',
      fetchImpl: fetchMock as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });

    await expect(api.listFixes()).rejects.toMatchObject({
      status: 0,
      code: 'network_error',
      message:
        'Could not reach the FixRecall server. Make sure the backend is running, then try again.',
    });
  });

  it('rejects invalid success payloads and unreadable JSON', async () => {
    const auth = createAuthClient();
    const invalidShapeApi = createFixesApi({
      baseUrl: 'http://api.test',
      fetchImpl: createFetchMock(() =>
        jsonResponse({ fixes: [{ broken: true }] }),
      ) as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });
    await expect(invalidShapeApi.listFixes()).rejects.toMatchObject({
      code: 'invalid_response',
      message: 'The FixRecall server returned an unexpected list of fixes.',
    });

    const unreadableApi = createFixesApi({
      baseUrl: 'http://api.test',
      fetchImpl: createFetchMock(
        () => new Response('not json', { status: 200 }),
      ) as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });
    await expect(unreadableApi.listFixes()).rejects.toMatchObject({
      code: 'invalid_response',
      message: 'The FixRecall server returned an unreadable response.',
    });
  });

  it('searches fixes with a trimmed query and parses the results', async () => {
    const auth = createAuthClient();
    const searchResult = {
      id: fix.id,
      title: fix.title,
      snippet: 'Add the origin to the allowlist',
      errorText: fix.errorText,
      solutionText: fix.solutionText,
      sourceDomain: fix.sourceDomain,
      sourceUrl: fix.sourceUrl,
      tags: fix.tags,
      createdAt: '2026-12-24T10:00:00.123456+00:00',
      score: 0.032,
    };
    const searchId = '11111111-1111-4111-8111-111111111111';
    const fetchMock = createFetchMock(() => jsonResponse({ results: [searchResult], searchId }));
    const api = createFixesApi({
      baseUrl: 'http://api.test/',
      fetchImpl: fetchMock as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });

    const response = await api.searchFixes('  browser refuses my API call  ');

    expect(response).toEqual({ results: [searchResult], searchId });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api.test/api/search');
    expect(init.method).toBe('POST');
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer token-1');
    expect(new Headers(init.headers).get('content-type')).toBe('application/json');
    expect(JSON.parse(String(init.body))).toEqual({
      query: 'browser refuses my API call',
      limit: 10,
      mode: 'hybrid',
    });
  });

  it('rejects an empty search query before calling the API', async () => {
    const auth = createAuthClient();
    const fetchMock = createFetchMock(() => jsonResponse({ results: [] }));
    const api = createFixesApi({
      baseUrl: 'http://api.test',
      fetchImpl: fetchMock as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });

    await expect(api.searchFixes('   ')).rejects.toMatchObject({
      status: 400,
      code: 'validation_error',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports search API and invalid payload errors clearly', async () => {
    const auth = createAuthClient();
    const unavailableApi = createFixesApi({
      baseUrl: 'http://api.test',
      fetchImpl: createFetchMock(() =>
        jsonResponse(
          {
            error: {
              code: 'embedding_unavailable',
              message: 'Search is temporarily unavailable.',
            },
          },
          { status: 503 },
        ),
      ) as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });
    await expect(unavailableApi.searchFixes('cors')).rejects.toMatchObject({
      status: 503,
      code: 'embedding_unavailable',
      message: 'Search is temporarily unavailable.',
    });

    const invalidShapeApi = createFixesApi({
      baseUrl: 'http://api.test',
      fetchImpl: createFetchMock(() =>
        jsonResponse({ results: [{ broken: true }] }),
      ) as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });
    await expect(invalidShapeApi.searchFixes('cors')).rejects.toMatchObject({
      code: 'invalid_response',
      message: 'The FixRecall server returned an unexpected set of search results.',
    });
  });

  it('tracks a search result click with the search id and clicked fix id', async () => {
    const auth = createAuthClient();
    const searchId = '11111111-1111-4111-8111-111111111111';
    const fetchMock = createFetchMock(() => new Response(null, { status: 204 }));
    const api = createFixesApi({
      baseUrl: 'http://api.test/',
      fetchImpl: fetchMock as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });

    await expect(api.trackSearchClick(searchId, fix.id)).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://api.test/api/search/click');
    expect(init.method).toBe('POST');
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer token-1');
    expect(new Headers(init.headers).get('content-type')).toBe('application/json');
    expect(JSON.parse(String(init.body))).toEqual({ searchId, clickedId: fix.id });
  });

  it('rejects invalid click ids before calling the API', async () => {
    const auth = createAuthClient();
    const fetchMock = createFetchMock(() => new Response(null, { status: 204 }));
    const api = createFixesApi({
      baseUrl: 'http://api.test/',
      fetchImpl: fetchMock as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });

    await expect(api.trackSearchClick('', fix.id)).rejects.toMatchObject({
      status: 400,
      code: 'validation_error',
    });
    await expect(api.trackSearchClick('not-a-uuid', 'also-not-a-uuid')).rejects.toMatchObject({
      status: 400,
      code: 'validation_error',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('surfaces click tracking API errors', async () => {
    const auth = createAuthClient();
    const missingClickApi = createFixesApi({
      baseUrl: 'http://api.test',
      fetchImpl: createFetchMock(() =>
        jsonResponse(
          {
            error: {
              code: 'not_found',
              message: 'Search result not found.',
            },
          },
          { status: 404 },
        ),
      ) as unknown as typeof fetch,
      getAuthClient: () => auth.client,
    });

    await expect(
      missingClickApi.trackSearchClick('11111111-1111-4111-8111-111111111111', fix.id),
    ).rejects.toMatchObject({
      status: 404,
      code: 'not_found',
      message: 'Search result not found.',
    });
  });

  it('describes ApiError instances and falls back for unknown errors', () => {
    expect(describeApiError(new ApiError(400, 'bad', 'Friendly'), 'Fallback')).toBe('Friendly');
    expect(describeApiError(new Error('raw'), 'Fallback')).toBe('Fallback');
  });
});
