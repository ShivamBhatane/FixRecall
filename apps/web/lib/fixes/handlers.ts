import { fixDraftSchema, fixPatchSchema, fixSchema } from '@fixrecall/shared';

import type { ApiAuthResult } from '@/lib/api-auth';
import { apiError, jsonResponse, validationErrorResponse } from '@/lib/api/errors';
import { EmbeddingUnavailableError, GeminiConfigError } from '@/lib/embeddings';
import type { RateLimiter } from '@/lib/rate-limit';
import { SupabaseConfigError } from '@/lib/supabase/config';

import { FixesRepositoryError } from './repository';
import { FixValidationError, type FixesService } from './service';

export interface FixesHandlerDeps {
  authenticate: (request: Request) => Promise<ApiAuthResult>;
  createService: (accessToken: string) => FixesService;
  rateLimiter: RateLimiter;
}

export interface FixRouteContext {
  params: Promise<{ id: string }>;
}

type Authorized = { ok: true; userId: string; token: string } | { ok: false; response: Response };

async function authorize(request: Request, deps: FixesHandlerDeps): Promise<Authorized> {
  const auth = await deps.authenticate(request);
  if (!auth.ok) return { ok: false, response: auth.response };

  const limit = deps.rateLimiter.check(auth.user.id);
  if (!limit.allowed) {
    const unit = limit.retryAfterSeconds === 1 ? 'second' : 'seconds';
    return {
      ok: false,
      response: apiError(
        429,
        'rate_limited',
        `Too many requests. Try again in ${limit.retryAfterSeconds} ${unit}.`,
        { headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
      ),
    };
  }

  return { ok: true, userId: auth.user.id, token: auth.token };
}

type JsonBodyResult = { ok: true; value: unknown } | { ok: false; response: Response };

async function readJsonBody(request: Request): Promise<JsonBodyResult> {
  try {
    const value: unknown = await request.json();
    return { ok: true, value };
  } catch {
    return {
      ok: false,
      response: apiError(400, 'invalid_json', 'Request body must be valid JSON.'),
    };
  }
}

function parseFixId(rawId: string): string | null {
  const parsed = fixSchema.shape.id.safeParse(rawId);
  return parsed.success ? parsed.data : null;
}

function invalidIdResponse(): Response {
  return apiError(400, 'invalid_id', 'Fix id must be a valid UUID.');
}

function notFoundResponse(): Response {
  return apiError(404, 'not_found', 'Fix not found.');
}

export function handleFixesRouteError(error: unknown): Response {
  if (error instanceof FixValidationError) {
    return validationErrorResponse(error.issues, error.message);
  }

  if (error instanceof GeminiConfigError) {
    console.error('[FixRecall] Fixes API is missing Gemini configuration.', error.message);
    return apiError(
      500,
      'server_not_configured',
      'AI embedding generation is not configured on the server.',
    );
  }

  if (error instanceof SupabaseConfigError) {
    console.error('[FixRecall] Fixes API is missing Supabase configuration.', error.message);
    return apiError(500, 'server_not_configured', 'Supabase is not configured on the server.');
  }

  if (error instanceof EmbeddingUnavailableError) {
    console.error('[FixRecall] Embedding generation failed.', error.message);
    return apiError(
      503,
      'embedding_unavailable',
      'Could not generate an embedding for this fix right now. Nothing was saved; please try again in a moment.',
    );
  }

  if (error instanceof FixesRepositoryError) {
    console.error('[FixRecall] Fixes database request failed.', error.message);
    return apiError(
      503,
      'database_unavailable',
      'Could not reach the fixes database right now. Please try again.',
    );
  }

  console.error('[FixRecall] Unexpected error in the fixes API.', error);
  return apiError(
    500,
    'internal_error',
    'Something went wrong while handling the fix. Please try again.',
  );
}

export function createFixesHandlers(deps: FixesHandlerDeps) {
  return {
    async list(request: Request): Promise<Response> {
      const auth = await authorize(request, deps);
      if (!auth.ok) return auth.response;

      try {
        const service = deps.createService(auth.token);
        const fixes = await service.list(auth.userId);
        return jsonResponse({ fixes });
      } catch (error) {
        return handleFixesRouteError(error);
      }
    },

    async create(request: Request): Promise<Response> {
      const auth = await authorize(request, deps);
      if (!auth.ok) return auth.response;

      const body = await readJsonBody(request);
      if (!body.ok) return body.response;

      const parsed = fixDraftSchema.safeParse(body.value);
      if (!parsed.success) {
        return validationErrorResponse(parsed.error.issues, 'Check the fix and try again.');
      }

      try {
        const service = deps.createService(auth.token);
        const fix = await service.create(auth.userId, parsed.data);
        return jsonResponse({ fix }, 201);
      } catch (error) {
        return handleFixesRouteError(error);
      }
    },
  };
}

export function createFixItemHandlers(deps: FixesHandlerDeps) {
  return {
    async update(request: Request, context: FixRouteContext): Promise<Response> {
      const auth = await authorize(request, deps);
      if (!auth.ok) return auth.response;

      const { id: rawId } = await context.params;
      const id = parseFixId(rawId);
      if (!id) return invalidIdResponse();

      const body = await readJsonBody(request);
      if (!body.ok) return body.response;

      const parsed = fixPatchSchema.safeParse(body.value);
      if (!parsed.success) {
        return validationErrorResponse(parsed.error.issues, 'Check the update and try again.');
      }

      try {
        const service = deps.createService(auth.token);
        const fix = await service.update(auth.userId, id, parsed.data);
        if (!fix) return notFoundResponse();
        return jsonResponse({ fix });
      } catch (error) {
        return handleFixesRouteError(error);
      }
    },

    async remove(request: Request, context: FixRouteContext): Promise<Response> {
      const auth = await authorize(request, deps);
      if (!auth.ok) return auth.response;

      const { id: rawId } = await context.params;
      const id = parseFixId(rawId);
      if (!id) return invalidIdResponse();

      try {
        const service = deps.createService(auth.token);
        const removed = await service.remove(auth.userId, id);
        if (!removed) return notFoundResponse();
        return new Response(null, {
          status: 204,
          headers: { 'Cache-Control': 'no-store' },
        });
      } catch (error) {
        return handleFixesRouteError(error);
      }
    },
  };
}
