import { describe, expect, it, vi } from 'vitest';

import { preflightResponse, withCors } from './cors';
import { runApiRoute } from './route';

const extensionOrigin = 'chrome-extension://efmackldipajpehelcjhanghekbmhoel';

describe('CORS helpers', () => {
  it('answers preflight requests from Chrome extension origins', () => {
    const request = new Request('http://localhost:3000/api/fixes', {
      method: 'OPTIONS',
      headers: {
        Origin: extensionOrigin,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'authorization,content-type',
      },
    });

    const response = preflightResponse(request);

    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe(extensionOrigin);
    expect(response.headers.get('access-control-allow-methods')).toBe(
      'GET, POST, PATCH, DELETE, OPTIONS',
    );
    expect(response.headers.get('access-control-allow-headers')).toBe(
      'Authorization, Content-Type',
    );
    expect(response.headers.get('access-control-max-age')).toBe('600');
    expect(response.headers.get('vary')).toBe('Origin');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('opts in to Chrome private/local network preflights when requested', () => {
    const privateNetworkResponse = preflightResponse(
      new Request('http://localhost:3000/api/fixes', {
        method: 'OPTIONS',
        headers: {
          Origin: extensionOrigin,
          'Access-Control-Request-Private-Network': 'true',
        },
      }),
    );
    expect(privateNetworkResponse.headers.get('access-control-allow-private-network')).toBe('true');

    const localNetworkResponse = preflightResponse(
      new Request('http://localhost:3000/api/fixes', {
        method: 'OPTIONS',
        headers: {
          Origin: extensionOrigin,
          'Access-Control-Request-Local-Network': 'true',
        },
      }),
    );
    expect(localNetworkResponse.headers.get('access-control-allow-local-network')).toBe('true');
  });

  it('does not grant CORS access to web origins or missing origins', () => {
    for (const origin of ['https://evil.example', 'http://localhost:8080', null]) {
      const headers = origin ? { Origin: origin } : undefined;
      const response = preflightResponse(
        new Request('http://localhost:3000/api/fixes', { method: 'OPTIONS', headers }),
      );

      expect(response.status).toBe(204);
      expect(response.headers.get('access-control-allow-origin')).toBeNull();
      expect(response.headers.get('access-control-allow-methods')).toBeNull();
    }
  });

  it('adds CORS headers to existing responses for allowed origins', async () => {
    const request = new Request('http://localhost:3000/api/fixes', {
      headers: { Origin: extensionOrigin },
    });
    const response = withCors(
      request,
      Response.json({ error: { code: 'unauthorized', message: 'Sign in.' } }, { status: 401 }),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get('access-control-allow-origin')).toBe(extensionOrigin);
    expect(response.headers.get('access-control-allow-methods')).toBe(
      'GET, POST, PATCH, DELETE, OPTIONS',
    );
    expect(response.headers.get('vary')).toBe('Origin');
    await expect(response.json()).resolves.toEqual({
      error: { code: 'unauthorized', message: 'Sign in.' },
    });
  });

  it('leaves responses without CORS headers when the origin is not allowed', async () => {
    const request = new Request('http://localhost:3000/api/fixes', {
      headers: { Origin: 'https://evil.example' },
    });
    const response = withCors(request, Response.json({ fixes: [] }));

    expect(response.headers.get('access-control-allow-origin')).toBeNull();
    await expect(response.json()).resolves.toEqual({ fixes: [] });
  });

  it('preserves status 204 responses with empty bodies', () => {
    const request = new Request('http://localhost:3000/api/fixes', {
      method: 'DELETE',
      headers: { Origin: extensionOrigin },
    });
    const response = withCors(
      request,
      new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } }),
    );

    expect(response.status).toBe(204);
    expect(response.body).toBeNull();
    expect(response.headers.get('access-control-allow-origin')).toBe(extensionOrigin);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
});

describe('runApiRoute', () => {
  it('returns a CORS-readable error envelope when a handler throws', async () => {
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const request = new Request('http://localhost:3000/api/fixes', {
      headers: { Origin: extensionOrigin },
    });

    const response = await runApiRoute(request, async () => {
      throw new Error('boom');
    });

    expect(response.status).toBe(500);
    expect(response.headers.get('access-control-allow-origin')).toBe(extensionOrigin);
    await expect(response.json()).resolves.toEqual({
      error: {
        code: 'internal_error',
        message: 'Something went wrong while handling the request. Please try again.',
      },
    });
    errorLog.mockRestore();
  });
});
