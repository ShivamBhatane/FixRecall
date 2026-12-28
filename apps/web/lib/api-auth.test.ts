import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  AuthVerificationUnavailableError,
  createAuthenticator,
  extractBearerToken,
} from './api-auth';
import { SupabaseConfigError } from './supabase/config';

describe('extractBearerToken', () => {
  it('reads a well-formed Bearer token', () => {
    expect(extractBearerToken('Bearer abc.def.ghi')).toBe('abc.def.ghi');
  });

  it('accepts lowercase scheme and extra whitespace', () => {
    expect(extractBearerToken('  bearer   token-123  ')).toBe('token-123');
  });

  it('rejects missing, empty, or non-Bearer headers', () => {
    expect(extractBearerToken(null)).toBeNull();
    expect(extractBearerToken('')).toBeNull();
    expect(extractBearerToken('Bearer ')).toBeNull();
    expect(extractBearerToken('Basic dXNlcjpwYXNz')).toBeNull();
    expect(extractBearerToken('Bearer two tokens')).toBeNull();
  });
});

describe('createAuthenticator', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function requestWithAuth(value?: string) {
    return new Request('http://localhost/api/me', {
      headers: value ? { Authorization: value } : undefined,
    });
  }

  it('returns the verified user for a valid token', async () => {
    const verify = vi.fn().mockResolvedValue({ id: 'user-a', email: 'a@example.com' });
    const authenticate = createAuthenticator(verify);

    const result = await authenticate(requestWithAuth('Bearer valid-token'));

    expect(verify).toHaveBeenCalledWith('valid-token');
    expect(result).toEqual({
      ok: true,
      user: { id: 'user-a', email: 'a@example.com' },
      token: 'valid-token',
    });
  });

  it('rejects requests without an Authorization header', async () => {
    const verify = vi.fn();
    const authenticate = createAuthenticator(verify);

    const result = await authenticate(requestWithAuth());

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(401);
      await expect(result.response.json()).resolves.toEqual({
        error: {
          code: 'unauthorized',
          message: expect.stringContaining('Authorization header'),
        },
      });
    }
    expect(verify).not.toHaveBeenCalled();
  });

  it('rejects an invalid or expired token', async () => {
    const authenticate = createAuthenticator(vi.fn().mockResolvedValue(null));

    const result = await authenticate(requestWithAuth('Bearer expired-token'));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(401);
      await expect(result.response.json()).resolves.toEqual({
        error: {
          code: 'unauthorized',
          message: expect.stringContaining('invalid or has expired'),
        },
      });
    }
  });

  it('returns 500 when the server is missing Supabase config', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const authenticate = createAuthenticator(vi.fn().mockRejectedValue(new SupabaseConfigError()));

    const result = await authenticate(requestWithAuth('Bearer any-token'));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(500);
      await expect(result.response.json()).resolves.toEqual({
        error: {
          code: 'server_not_configured',
          message: expect.stringContaining('not configured'),
        },
      });
    }
    expect(spy).toHaveBeenCalled();
  });

  it('returns 503 when verification is temporarily unavailable', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const authenticate = createAuthenticator(
      vi.fn().mockRejectedValue(new AuthVerificationUnavailableError()),
    );

    const result = await authenticate(requestWithAuth('Bearer any-token'));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(503);
      await expect(result.response.json()).resolves.toEqual({
        error: {
          code: 'auth_unavailable',
          message: expect.stringContaining('Could not verify'),
        },
      });
    }
  });

  it('returns 503 for unexpected verifier errors', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const authenticate = createAuthenticator(
      vi.fn().mockRejectedValue(new Error('socket hang up')),
    );

    const result = await authenticate(requestWithAuth('Bearer any-token'));

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(503);
      await expect(result.response.json()).resolves.toEqual({
        error: { code: 'auth_unavailable', message: expect.any(String) },
      });
    }
    expect(spy).toHaveBeenCalled();
  });
});
