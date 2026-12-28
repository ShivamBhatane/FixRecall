import {
  apiErrorResponseSchema,
  fixDraftSchema,
  fixListResponseSchema,
  fixResponseSchema,
  searchClickRequestSchema,
  searchRequestSchema,
  searchResponseSchema,
  type ApiErrorDetail,
  type Fix,
  type FixDraftInput,
  type SearchResponse,
} from '@fixrecall/shared';

import { getSupabaseClient } from './supabase';

export const DEFAULT_API_BASE_URL = 'http://localhost:3000';

export interface ApiAuthClient {
  auth: {
    getSession(): Promise<{
      data: { session: { access_token: string } | null };
      error: unknown;
    }>;
    refreshSession(): Promise<{
      data: { session: { access_token: string } | null };
      error: unknown;
    }>;
  };
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: ApiErrorDetail[];

  constructor(status: number, code: string, message: string, details?: ApiErrorDetail[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    if (details && details.length > 0) this.details = details;
  }
}

export interface FixesApiOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  getAuthClient?: () => ApiAuthClient;
}

export interface FixesApi {
  listFixes(): Promise<Fix[]>;
  createFix(input: FixDraftInput): Promise<Fix>;
  searchFixes(query: string): Promise<SearchResponse>;
  trackSearchClick(searchId: string, clickedId: string): Promise<void>;
}

export function getApiBaseUrl(): string {
  const configured = import.meta.env.WXT_PUBLIC_API_BASE_URL?.trim();
  return (configured || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
}

export function describeApiError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  return fallback;
}

async function readSessionToken(
  authClient: ApiAuthClient,
  refresh: boolean,
): Promise<string | null> {
  try {
    const result = refresh
      ? await authClient.auth.refreshSession()
      : await authClient.auth.getSession();

    if (result.error) {
      console.warn('[FixRecall] Could not read the Supabase session.', result.error);
      return null;
    }

    return result.data.session?.access_token ?? null;
  } catch (error) {
    console.warn('[FixRecall] Could not read the Supabase session.', error);
    return null;
  }
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    // Non-JSON error bodies fall back to the generic message below.
  }

  const parsed = apiErrorResponseSchema.safeParse(payload);
  if (parsed.success) {
    const { code, message, details } = parsed.data.error;
    return new ApiError(
      response.status,
      code,
      response.status === 401 ? 'Your session expired. Sign in again to continue.' : message,
      details,
    );
  }

  return new ApiError(
    response.status,
    'http_error',
    `The FixRecall server returned an unexpected error (${response.status}). Please try again.`,
  );
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new ApiError(
      response.status,
      'invalid_response',
      'The FixRecall server returned an unreadable response.',
    );
  }
}

export function createFixesApi(options: FixesApiOptions = {}): FixesApi {
  const baseUrl = (options.baseUrl ?? getApiBaseUrl()).replace(/\/+$/, '');
  const fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  const getAuthClient = options.getAuthClient ?? (() => getSupabaseClient());

  async function send(path: string, init: RequestInit, token: string): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${token}`);

    try {
      return await fetchImpl(`${baseUrl}${path}`, { ...init, headers });
    } catch (error) {
      console.warn('[FixRecall] API request failed.', error);
      throw new ApiError(
        0,
        'network_error',
        'Could not reach the FixRecall server. Make sure the backend is running, then try again.',
      );
    }
  }

  async function request(path: string, init: RequestInit = {}): Promise<Response> {
    const authClient = getAuthClient();
    const token = await readSessionToken(authClient, false);
    if (!token) {
      throw new ApiError(
        401,
        'unauthorized',
        'You are signed out. Sign in with Google and try again.',
      );
    }

    let response = await send(path, init, token);
    if (response.status !== 401) return response;

    const refreshedToken = await readSessionToken(authClient, true);
    if (!refreshedToken) {
      throw new ApiError(401, 'unauthorized', 'Your session expired. Sign in again to continue.');
    }

    response = await send(path, init, refreshedToken);
    if (response.status === 401) {
      throw new ApiError(401, 'unauthorized', 'Your session expired. Sign in again to continue.');
    }

    return response;
  }

  return {
    async listFixes(): Promise<Fix[]> {
      const response = await request('/api/fixes');
      if (!response.ok) throw await parseErrorResponse(response);

      const payload = await readJson(response);
      const parsed = fixListResponseSchema.safeParse(payload);
      if (!parsed.success) {
        throw new ApiError(
          response.status,
          'invalid_response',
          'The FixRecall server returned an unexpected list of fixes.',
        );
      }

      return parsed.data.fixes;
    },

    async createFix(input: FixDraftInput): Promise<Fix> {
      const draft = fixDraftSchema.safeParse(input);
      if (!draft.success) {
        throw new ApiError(
          400,
          'validation_error',
          draft.error.issues[0]?.message ?? 'Check the fix and try again.',
        );
      }

      const response = await request('/api/fixes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft.data),
      });
      if (!response.ok) throw await parseErrorResponse(response);

      const payload = await readJson(response);
      const parsed = fixResponseSchema.safeParse(payload);
      if (!parsed.success) {
        throw new ApiError(
          response.status,
          'invalid_response',
          'The FixRecall server returned an unexpected saved fix.',
        );
      }

      return parsed.data.fix;
    },

    async searchFixes(query: string): Promise<SearchResponse> {
      const requestBody = searchRequestSchema.safeParse({ query });
      if (!requestBody.success) {
        throw new ApiError(
          400,
          'validation_error',
          requestBody.error.issues[0]?.message ?? 'Enter something to search for.',
        );
      }

      const response = await request('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody.data),
      });
      if (!response.ok) throw await parseErrorResponse(response);

      const payload = await readJson(response);
      const parsed = searchResponseSchema.safeParse(payload);
      if (!parsed.success) {
        throw new ApiError(
          response.status,
          'invalid_response',
          'The FixRecall server returned an unexpected set of search results.',
        );
      }

      return parsed.data;
    },

    async trackSearchClick(searchId: string, clickedId: string): Promise<void> {
      const requestBody = searchClickRequestSchema.safeParse({ searchId, clickedId });
      if (!requestBody.success) {
        throw new ApiError(
          400,
          'validation_error',
          requestBody.error.issues[0]?.message ?? 'Invalid search click.',
        );
      }

      const response = await request('/api/search/click', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody.data),
      });
      if (response.status === 204 || response.ok) return;
      throw await parseErrorResponse(response);
    },
  };
}

export function listFixes(): Promise<Fix[]> {
  return createFixesApi().listFixes();
}

export function createFix(input: FixDraftInput): Promise<Fix> {
  return createFixesApi().createFix(input);
}

export function searchFixes(query: string): Promise<SearchResponse> {
  return createFixesApi().searchFixes(query);
}

export function trackSearchClick(searchId: string, clickedId: string): Promise<void> {
  return createFixesApi().trackSearchClick(searchId, clickedId);
}
