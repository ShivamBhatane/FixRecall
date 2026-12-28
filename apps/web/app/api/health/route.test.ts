import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from './route';

const supabaseUrl = 'https://example.supabase.co';
const publishableKey = 'sb_publishable_test_key';

describe('GET /api/health', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', supabaseUrl);
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', publishableKey);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('reports not_configured when Supabase env vars are missing', async () => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', '');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', '');

    const response = await GET();

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      status: 'not_configured',
      auth: 'not_configured',
      database: 'not_configured',
    });
  });

  it('pings Supabase Auth and PostgREST and reports ok', async () => {
    const fetchMock = vi.fn(async (input: string | URL | Request, _init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/auth/v1/health')) return new Response('{"status":"ok"}', { status: 200 });
      return new Response('{"message":"permission denied"}', { status: 401 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const response = await GET();

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toMatchObject({
      status: 'ok',
      auth: 'ok',
      database: 'ok',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const authCall = fetchMock.mock.calls.find(([input]) =>
      String(input).endsWith('/auth/v1/health'),
    );
    expect(authCall?.[1]).toMatchObject({
      headers: { apikey: publishableKey },
      cache: 'no-store',
    });
    const databaseCall = fetchMock.mock.calls.find(([input]) =>
      String(input).includes('/rest/v1/fixes'),
    );
    expect(databaseCall?.[1]).toMatchObject({
      headers: {
        apikey: publishableKey,
        Authorization: `Bearer ${publishableKey}`,
      },
    });
  });

  it('reports degraded when Auth is unhealthy', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) =>
        String(input).endsWith('/auth/v1/health')
          ? new Response('down', { status: 503 })
          : new Response('[]', { status: 200 }),
      ),
    );

    const response = await GET();

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      status: 'degraded',
      auth: 'unavailable',
      database: 'ok',
    });
  });

  it('reports degraded when the database probe returns a server error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL | Request) =>
        String(input).endsWith('/auth/v1/health')
          ? new Response('ok', { status: 200 })
          : new Response('boom', { status: 500 }),
      ),
    );

    const response = await GET();

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      status: 'degraded',
      auth: 'ok',
      database: 'unavailable',
    });
  });

  it('reports degraded when Supabase cannot be reached', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

    const response = await GET();

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      status: 'degraded',
      auth: 'unavailable',
      database: 'unavailable',
    });
  });
});
