import type { Fix } from '@fixrecall/shared';
import { describe, expect, it, vi } from 'vitest';

import type { ApiAuthResult } from '@/lib/api-auth';
import { apiError } from '@/lib/api/errors';
import { EmbeddingUnavailableError, GeminiConfigError } from '@/lib/embeddings';
import { createRateLimiter } from '@/lib/rate-limit';

import { createFixItemHandlers, createFixesHandlers, type FixesHandlerDeps } from './handlers';
import { FixesRepositoryError } from './repository';
import { FixValidationError, type FixesService } from './service';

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

const draftBody = {
  title: 'Fix CORS error',
  errorText: 'Blocked by CORS policy',
  solutionText: 'Add the origin to the allowlist',
  note: '',
  sourceUrl: 'https://example.com/cors',
  sourceDomain: 'example.com',
  tags: ['cors'],
};

function setup(overrides: Partial<FixesHandlerDeps> = {}) {
  const service: FixesService = {
    list: vi.fn(async () => [fix]),
    create: vi.fn(async () => fix),
    update: vi.fn(async () => fix),
    remove: vi.fn(async () => true),
  };
  const createService = vi.fn(() => service);
  const authenticate = vi.fn(async (): Promise<ApiAuthResult> => ({
    ok: true,
    user: { id: 'user-a', email: 'a@example.com' },
    token: 'token-a',
  }));
  const deps: FixesHandlerDeps = {
    authenticate,
    createService,
    rateLimiter: createRateLimiter({ limit: 60, windowMs: 60_000, now: () => 0 }),
    ...overrides,
  };

  return {
    service,
    createService,
    authenticate,
    deps,
    handlers: createFixesHandlers(deps),
    itemHandlers: createFixItemHandlers(deps),
  };
}

function jsonRequest(url: string, method: string, body?: unknown): Request {
  return new Request(url, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-a' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

function idContext(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe('fixes collection handlers', () => {
  it('returns the user fixes on GET', async () => {
    const { handlers, service } = setup();

    const response = await handlers.list(new Request('http://localhost/api/fixes'));

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    await expect(response.json()).resolves.toEqual({ fixes: [fix] });
    expect(service.list).toHaveBeenCalledWith('user-a');
  });

  it('returns 401 and skips the service when authentication fails', async () => {
    const failedAuth = vi.fn(async (): Promise<ApiAuthResult> => ({
      ok: false,
      response: apiError(401, 'unauthorized', 'Missing token.'),
    }));
    const { handlers, service } = setup({ authenticate: failedAuth });

    const response = await handlers.create(
      jsonRequest('http://localhost/api/fixes', 'POST', draftBody),
    );

    expect(response.status).toBe(401);
    expect(service.create).not.toHaveBeenCalled();
  });

  it('validates the body and creates a fix with status 201', async () => {
    const { handlers, service } = setup();

    const response = await handlers.create(
      jsonRequest('http://localhost/api/fixes', 'POST', draftBody),
    );

    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({ fix });
    expect(service.create).toHaveBeenCalledWith('user-a', draftBody);
  });

  it('rejects invalid JSON with the shared error shape', async () => {
    const { handlers, service } = setup();
    const request = new Request('http://localhost/api/fixes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token-a' },
      body: '{',
    });

    const response = await handlers.create(request);

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: { code: 'invalid_json', message: 'Request body must be valid JSON.' },
    });
    expect(service.create).not.toHaveBeenCalled();
  });

  it('returns 400 validation_error with field details for an invalid draft', async () => {
    const { handlers, service } = setup();

    const response = await handlers.create(
      jsonRequest('http://localhost/api/fixes', 'POST', {
        ...draftBody,
        title: '   ',
        sourceUrl: 'not-a-url',
      }),
    );

    expect(response.status).toBe(400);
    const body = (await response.json()) as {
      error: { code: string; message: string; details: { path: string }[] };
    };
    expect(body.error.code).toBe('validation_error');
    expect(body.error.details.map((detail) => detail.path)).toEqual(
      expect.arrayContaining(['title', 'sourceUrl']),
    );
    expect(service.create).not.toHaveBeenCalled();
  });

  it('returns 429 with Retry-After when the per-user limit is exceeded', async () => {
    const { handlers, service } = setup({
      rateLimiter: createRateLimiter({ limit: 1, windowMs: 60_000, now: () => 0 }),
    });

    const first = await handlers.list(new Request('http://localhost/api/fixes'));
    const second = await handlers.list(new Request('http://localhost/api/fixes'));

    expect(first.status).toBe(200);
    expect(second.status).toBe(429);
    expect(second.headers.get('retry-after')).toBe('60');
    const body = (await second.json()) as { error: { code: string } };
    expect(body.error.code).toBe('rate_limited');
    expect(service.list).toHaveBeenCalledTimes(1);
  });

  it('maps Gemini configuration and availability failures to API errors', async () => {
    const { handlers, service } = setup();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    vi.mocked(service.create).mockRejectedValueOnce(new GeminiConfigError());
    const configResponse = await handlers.create(
      jsonRequest('http://localhost/api/fixes', 'POST', draftBody),
    );
    expect(configResponse.status).toBe(500);
    await expect(configResponse.json()).resolves.toEqual({
      error: {
        code: 'server_not_configured',
        message: 'AI embedding generation is not configured on the server.',
      },
    });

    vi.mocked(service.create).mockRejectedValueOnce(new EmbeddingUnavailableError());
    const unavailableResponse = await handlers.create(
      jsonRequest('http://localhost/api/fixes', 'POST', draftBody),
    );
    expect(unavailableResponse.status).toBe(503);
    expect(await unavailableResponse.json()).toMatchObject({
      error: { code: 'embedding_unavailable' },
    });

    vi.mocked(service.create).mockRejectedValueOnce(new FixesRepositoryError('db down'));
    const dbResponse = await handlers.create(
      jsonRequest('http://localhost/api/fixes', 'POST', draftBody),
    );
    expect(dbResponse.status).toBe(503);
    expect(await dbResponse.json()).toMatchObject({
      error: { code: 'database_unavailable' },
    });

    vi.mocked(service.create).mockRejectedValueOnce(new Error('boom'));
    const unexpected = await handlers.create(
      jsonRequest('http://localhost/api/fixes', 'POST', draftBody),
    );
    expect(unexpected.status).toBe(500);
    expect(await unexpected.json()).toMatchObject({
      error: { code: 'internal_error' },
    });

    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});

describe('fixes item handlers', () => {
  it('updates a fix with a valid partial payload', async () => {
    const { itemHandlers, service } = setup();

    const response = await itemHandlers.update(
      jsonRequest(`http://localhost/api/fixes/${fix.id}`, 'PATCH', { title: 'Updated title' }),
      idContext(fix.id),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ fix });
    expect(service.update).toHaveBeenCalledWith('user-a', fix.id, { title: 'Updated title' });
  });

  it('rejects invalid ids, empty patches, and invalid patch values', async () => {
    const { itemHandlers, service } = setup();

    const badId = await itemHandlers.update(
      jsonRequest('http://localhost/api/fixes/not-a-uuid', 'PATCH', { title: 'Updated' }),
      idContext('not-a-uuid'),
    );
    expect(badId.status).toBe(400);
    expect(await badId.json()).toMatchObject({ error: { code: 'invalid_id' } });

    const emptyPatch = await itemHandlers.update(
      jsonRequest(`http://localhost/api/fixes/${fix.id}`, 'PATCH', {}),
      idContext(fix.id),
    );
    expect(emptyPatch.status).toBe(400);
    expect(await emptyPatch.json()).toMatchObject({ error: { code: 'validation_error' } });

    const invalidPatch = await itemHandlers.update(
      jsonRequest(`http://localhost/api/fixes/${fix.id}`, 'PATCH', { sourceUrl: 'bad' }),
      idContext(fix.id),
    );
    expect(invalidPatch.status).toBe(400);
    expect(await invalidPatch.json()).toMatchObject({ error: { code: 'validation_error' } });

    expect(service.update).not.toHaveBeenCalled();
  });

  it('returns 404 when updating or deleting a missing fix', async () => {
    const { itemHandlers, service } = setup();
    vi.mocked(service.update).mockResolvedValueOnce(null);
    vi.mocked(service.remove).mockResolvedValueOnce(false);

    const updateResponse = await itemHandlers.update(
      jsonRequest(`http://localhost/api/fixes/${fix.id}`, 'PATCH', { title: 'Updated' }),
      idContext(fix.id),
    );
    expect(updateResponse.status).toBe(404);
    expect(await updateResponse.json()).toMatchObject({ error: { code: 'not_found' } });

    const deleteResponse = await itemHandlers.remove(
      new Request(`http://localhost/api/fixes/${fix.id}`, { method: 'DELETE' }),
      idContext(fix.id),
    );
    expect(deleteResponse.status).toBe(404);
  });

  it('maps merged validation failures to 400 with details', async () => {
    const { itemHandlers, service } = setup();
    vi.mocked(service.update).mockRejectedValueOnce(
      new FixValidationError([{ path: ['errorText'], message: 'Add error or solution' }]),
    );

    const response = await itemHandlers.update(
      jsonRequest(`http://localhost/api/fixes/${fix.id}`, 'PATCH', { errorText: '' }),
      idContext(fix.id),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: {
        code: 'validation_error',
        message: 'The updated fix must still contain an error or a solution.',
        details: [{ path: 'errorText', message: 'Add error or solution' }],
      },
    });
  });

  it('deletes a fix and returns 204 with no body', async () => {
    const { itemHandlers, service } = setup();

    const response = await itemHandlers.remove(
      new Request(`http://localhost/api/fixes/${fix.id}`, { method: 'DELETE' }),
      idContext(fix.id),
    );

    expect(response.status).toBe(204);
    expect(await response.text()).toBe('');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(service.remove).toHaveBeenCalledWith('user-a', fix.id);
  });
});
