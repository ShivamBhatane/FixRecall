import type { ApiErrorDetail } from '@fixrecall/shared';

export interface ApiErrorOptions {
  details?: ApiErrorDetail[];
  headers?: HeadersInit;
}

export interface ValidationIssueLike {
  path: readonly PropertyKey[];
  message: string;
}

/**
 * Every API route uses this error envelope so the extension can parse failures
 * consistently: { error: { code, message, details? } }.
 */
export function apiError(
  status: number,
  code: string,
  message: string,
  options: ApiErrorOptions = {},
): Response {
  const error: { code: string; message: string; details?: ApiErrorDetail[] } = { code, message };
  if (options.details && options.details.length > 0) {
    error.details = options.details;
  }

  const headers = new Headers(options.headers);
  headers.set('Cache-Control', 'no-store');

  return Response.json({ error }, { status, headers });
}

export function jsonResponse(data: unknown, status = 200, headers?: HeadersInit): Response {
  const responseHeaders = new Headers(headers);
  responseHeaders.set('Cache-Control', 'no-store');
  return Response.json(data, { status, headers: responseHeaders });
}

export function issuesToDetails(issues: readonly ValidationIssueLike[]): ApiErrorDetail[] {
  return issues.map((issue) => ({
    path: issue.path.length > 0 ? issue.path.map(String).join('.') : 'body',
    message: issue.message,
  }));
}

export function validationErrorResponse(
  issues: readonly ValidationIssueLike[],
  message = 'Check the submitted fix and try again.',
): Response {
  return apiError(400, 'validation_error', message, {
    details: issuesToDetails(issues),
  });
}
