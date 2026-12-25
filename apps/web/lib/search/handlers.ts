import { searchClickRequestSchema, searchRequestSchema } from '@fixrecall/shared';

import type { ApiAuthResult } from '@/lib/api-auth';
import { apiError, jsonResponse, validationErrorResponse } from '@/lib/api/errors';
import { EmbeddingUnavailableError, GeminiConfigError } from '@/lib/embeddings';
import { SupabaseConfigError } from '@/lib/supabase/config';

import type { RateLimiter } from '@/lib/rate-limit';

import { SearchRepositoryError } from './repository';
import type { SearchService } from './service';

export interface SearchHandlerDeps {
  authenticate: (request: Request) => Promise<ApiAuthResult>;
  createService: (accessToken: string) => SearchService;
  rateLimiter: RateLimiter;
}

type Authorized = { ok: true; userId: string; token: string } | { ok: false; response: Response };

async function authorize(request: Request, deps: SearchHandlerDeps): Promise<Authorized> {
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

export function handleSearchRouteError(error: unknown): Response {
  if (error instanceof GeminiConfigError) {
    console.error('[FixRecall] Search API is missing Gemini configuration.', error.message);
    return apiError(
      500,
      'server_not_configured',
      'AI embedding generation is not configured on the server.',
    );
  }

  if (error instanceof SupabaseConfigError) {
    console.error('[FixRecall] Search API is missing Supabase configuration.', error.message);
    return apiError(500, 'server_not_configured', 'Supabase is not configured on the server.');
  }

  if (error instanceof EmbeddingUnavailableError) {
    console.error('[FixRecall] Search query embedding failed.', error.message);
    return apiError(
      503,
      'embedding_unavailable',
      'Could not generate an embedding for this search right now. Please try again in a moment.',
    );
  }

  if (error instanceof SearchRepositoryError) {
    console.error('[FixRecall] Search database request failed.', error.message);
    return apiError(
      503,
      'database_unavailable',
      'Could not reach the fixes database right now. Please try again.',
    );
  }

  console.error('[FixRecall] Unexpected error in the search API.', error);
  return apiError(
    500,
    'internal_error',
    'Something went wrong while searching your fixes. Please try again.',
  );
}

export function createSearchHandlers(deps: SearchHandlerDeps) {
  return {
    async search(request: Request): Promise<Response> {
      const auth = await authorize(request, deps);
      if (!auth.ok) return auth.response;

      const body = await readJsonBody(request);
      if (!body.ok) return body.response;

      const parsed = searchRequestSchema.safeParse(body.value);
      if (!parsed.success) {
        return validationErrorResponse(
          parsed.error.issues,
          'Check your search query and try again.',
        );
      }

      try {
        const service = deps.createService(auth.token);
        const response = await service.search(auth.userId, parsed.data);
        return jsonResponse(response);
      } catch (error) {
        return handleSearchRouteError(error);
      }
    },

    async click(request: Request): Promise<Response> {
      const auth = await authorize(request, deps);
      if (!auth.ok) return auth.response;

      const body = await readJsonBody(request);
      if (!body.ok) return body.response;

      const parsed = searchClickRequestSchema.safeParse(body.value);
      if (!parsed.success) {
        return validationErrorResponse(
          parsed.error.issues,
          'Check the clicked search result and try again.',
        );
      }

      try {
        const service = deps.createService(auth.token);
        const recorded = await service.recordClick(
          auth.userId,
          parsed.data.searchId,
          parsed.data.clickedId,
        );
        if (!recorded) {
          return apiError(404, 'not_found', 'Search result not found.');
        }
        return new Response(null, {
          status: 204,
          headers: { 'Cache-Control': 'no-store' },
        });
      } catch (error) {
        return handleSearchRouteError(error);
      }
    },
  };
}
