import {
  apiErrorResponseSchema,
  exportResponseSchema,
  fixListResponseSchema,
  fixResponseSchema,
  searchClickRequestSchema,
  searchRequestSchema,
  searchResponseSchema,
  type ApiErrorDetail,
  type ExportResponse,
  type Fix,
  type FixPatch,
  type SearchResponse,
} from '@fixrecall/shared';

import { createClient } from '@/lib/supabase/client';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: readonly ApiErrorDetail[];

  constructor(
    status: number,
    code: string,
    message: string,
    details: readonly ApiErrorDetail[] = [],
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function invalidResponseError(): ApiClientError {
  return new ApiClientError(
    502,
    'invalid_response',
    'The server returned an unexpected response. Please try again.',
  );
}

async function getAccessToken(): Promise<string> {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getSession();
  const token = data.session?.access_token;

  if (error || !token) {
    throw new ApiClientError(
      401,
      'unauthorized',
      'Your session has expired. Sign in again and retry.',
    );
  }

  return token;
}

async function readErrorResponse(response: Response): Promise<ApiClientError> {
  const body: unknown = await response.json().catch(() => null);
  const parsed = apiErrorResponseSchema.safeParse(body);

  if (parsed.success) {
    return new ApiClientError(
      response.status,
      parsed.data.error.code,
      parsed.data.error.message,
      parsed.data.error.details ?? [],
    );
  }

  return new ApiClientError(
    response.status,
    'request_failed',
    'The request failed. Please try again in a moment.',
  );
}

async function apiRequest(token: string, path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body !== undefined) headers.set('Content-Type', 'application/json');

  let response: Response;
  try {
    response = await fetch(path, { ...init, headers, cache: 'no-store' });
  } catch {
    throw new ApiClientError(
      0,
      'network_error',
      'Could not reach the FixRecall server. Check your connection and try again.',
    );
  }

  if (!response.ok) throw await readErrorResponse(response);
  return response;
}

export async function fetchFixes(): Promise<Fix[]> {
  const token = await getAccessToken();
  const response = await apiRequest(token, '/api/fixes', { method: 'GET' });
  const parsed = fixListResponseSchema.safeParse(await response.json().catch(() => null));

  if (!parsed.success) throw invalidResponseError();
  return parsed.data.fixes;
}

export async function updateFix(id: string, patch: FixPatch): Promise<Fix> {
  const token = await getAccessToken();
  const response = await apiRequest(token, `/api/fixes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  const parsed = fixResponseSchema.safeParse(await response.json().catch(() => null));

  if (!parsed.success) throw invalidResponseError();
  return parsed.data.fix;
}

export async function deleteFix(id: string): Promise<void> {
  const token = await getAccessToken();
  await apiRequest(token, `/api/fixes/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export interface ExportDownload {
  data: ExportResponse;
  filename: string;
}

export async function exportFixes(): Promise<ExportDownload> {
  const token = await getAccessToken();
  const response = await apiRequest(token, '/api/export', { method: 'GET' });
  const parsed = exportResponseSchema.safeParse(await response.json().catch(() => null));

  if (!parsed.success) throw invalidResponseError();

  const disposition = response.headers.get('content-disposition') ?? '';
  const match = /filename="([^"]+)"/.exec(disposition);
  const date = parsed.data.exportedAt.slice(0, 10);
  const filename = match?.[1] ?? `fixrecall-export-${date}.json`;

  return { data: parsed.data, filename };
}

export async function deleteAccount(): Promise<void> {
  const token = await getAccessToken();
  await apiRequest(token, '/api/account', { method: 'DELETE' });
}

export async function searchFixes(query: string): Promise<SearchResponse> {
  const parsedRequest = searchRequestSchema.safeParse({ query });
  if (!parsedRequest.success) {
    throw new ApiClientError(
      400,
      'validation_error',
      parsedRequest.error.issues[0]?.message ?? 'Enter something to search for.',
    );
  }

  const token = await getAccessToken();
  const response = await apiRequest(token, '/api/search', {
    method: 'POST',
    body: JSON.stringify(parsedRequest.data),
  });
  const parsed = searchResponseSchema.safeParse(await response.json().catch(() => null));

  if (!parsed.success) throw invalidResponseError();
  return parsed.data;
}

export async function trackSearchClick(searchId: string, clickedId: string): Promise<void> {
  const parsedRequest = searchClickRequestSchema.safeParse({ searchId, clickedId });
  if (!parsedRequest.success) return;

  const token = await getAccessToken();
  await apiRequest(token, '/api/search/click', {
    method: 'POST',
    body: JSON.stringify(parsedRequest.data),
  });
}
