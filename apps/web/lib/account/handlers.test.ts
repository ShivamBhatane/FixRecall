import type { Fix } from '@fixrecall/shared';
import { describe, expect, it, vi } from 'vitest';

import type { ApiAuthResult } from '@/lib/api-auth';
import { apiError } from '@/lib/api/errors';
import { FixesRepositoryError } from '@/lib/fixes/repository';
import { SupabaseAdminConfigError, SupabaseConfigError } from '@/lib/supabase/config';

import { AccountDeletionError } from './delete';
import { createAccountHandlers, type AccountHandlerDeps } from './handlers';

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

function setup(overrides: Partial<AccountHandlerDeps> = {}) {
  const exportFixes = vi.fn(async () => [fix]);
  const deleteAccount = vi.fn(async () => undefined);
  const authenticate = vi.fn(async (): Promise<ApiAuthResult> => ({
    ok: true,
    user: { id: 'user-a', email: 'a@example.com' },
    token: 'token-a',
  }));
  const deps: AccountHandlerDeps = {
    authenticate,
    exportFixes,
    deleteAccount,
    now: () => new Date('2026-12-25T09:30:00.000Z'),
    ...overrides,
  };

  return { exportFixes, deleteAccount, handlers: createAccountHandlers(deps) };
}

function request(method: 'GET' | 'DELETE' = 'GET'): Request {
  return new Request('http://localhost/api/account', {
    method,
    headers: { Authorization: 'Bearer token-a' },
  });
}

describe('account handlers', () => {
  it('exports the signed-in user fixes as a JSON attachment', async () => {
    const { handlers, exportFixes } = setup();

    const response = await handlers.exportData(request('GET'));

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('content-disposition')).toBe(
      'attachment; filename="fixrecall-export-2026-12-25.json"',
    );
    await expect(response.json()).resolves.toEqual({
      exportedAt: '2026-12-25T09:30:00.000Z',
      fixes: [fix],
    });
    expect(exportFixes).toHaveBeenCalledWith('user-a', 'token-a');
  });

  it('returns 401 and skips exporting when authentication fails', async () => {
    const failedAuth = vi.fn(async (): Promise<ApiAuthResult> => ({
      ok: false,
      response: apiError(401, 'unauthorized', 'Missing token.'),
    }));
    const { handlers, exportFixes } = setup({ authenticate: failedAuth });

    const response = await handlers.exportData(request('GET'));

    expect(response.status).toBe(401);
    expect(exportFixes).not.toHaveBeenCalled();
  });

  it('maps export failures to the shared error envelope', async () => {
    const cases: Array<[unknown, number, string]> = [
      [new SupabaseConfigError(), 500, 'server_not_configured'],
      [new FixesRepositoryError('failed'), 503, 'database_unavailable'],
      [new Error('boom'), 500, 'internal_error'],
    ];

    for (const [error, status, code] of cases) {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const { handlers, exportFixes } = setup();
      exportFixes.mockRejectedValueOnce(error);

      const response = await handlers.exportData(request('GET'));

      expect(response.status).toBe(status);
      await expect(response.json()).resolves.toMatchObject({ error: { code } });
      errorSpy.mockRestore();
    }
  });

  it('deletes the signed-in user account and returns 204', async () => {
    const { handlers, deleteAccount } = setup();

    const response = await handlers.deleteAccount(request('DELETE'));

    expect(response.status).toBe(204);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(deleteAccount).toHaveBeenCalledWith('user-a');
  });

  it('returns 401 and skips deletion when authentication fails', async () => {
    const failedAuth = vi.fn(async (): Promise<ApiAuthResult> => ({
      ok: false,
      response: apiError(401, 'unauthorized', 'Missing token.'),
    }));
    const { handlers, deleteAccount } = setup({ authenticate: failedAuth });

    const response = await handlers.deleteAccount(request('DELETE'));

    expect(response.status).toBe(401);
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('maps delete-account failures to the shared error envelope', async () => {
    const cases: Array<[unknown, number, string]> = [
      [new SupabaseAdminConfigError(), 500, 'server_not_configured'],
      [new SupabaseConfigError(), 500, 'server_not_configured'],
      [new AccountDeletionError('auth failed'), 503, 'account_deletion_failed'],
      [new Error('boom'), 500, 'internal_error'],
    ];

    for (const [error, status, code] of cases) {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      const { handlers, deleteAccount } = setup();
      deleteAccount.mockRejectedValueOnce(error);

      const response = await handlers.deleteAccount(request('DELETE'));

      expect(response.status).toBe(status);
      await expect(response.json()).resolves.toMatchObject({ error: { code } });
      errorSpy.mockRestore();
    }
  });
});
