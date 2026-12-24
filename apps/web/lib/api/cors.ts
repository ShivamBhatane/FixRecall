const CHROME_EXTENSION_ORIGIN = /^chrome-extension:\/\/[a-p]{32}$/;

const ALLOWED_METHODS = 'GET, POST, PATCH, DELETE, OPTIONS';
const ALLOWED_HEADERS = 'Authorization, Content-Type';
const PREFLIGHT_MAX_AGE_SECONDS = '600';

export function isAllowedCorsOrigin(origin: string | null): origin is string {
  return origin !== null && CHROME_EXTENSION_ORIGIN.test(origin);
}

function applyCorsHeaders(headers: Headers, origin: string | null): void {
  if (!isAllowedCorsOrigin(origin)) return;

  headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Access-Control-Allow-Methods', ALLOWED_METHODS);
  headers.set('Access-Control-Allow-Headers', ALLOWED_HEADERS);
}

/**
 * Answers CORS preflight requests from Chrome extension pages. The API still
 * requires a valid Supabase bearer token; CORS only lets the extension read the
 * response from its chrome-extension:// origin.
 */
export function preflightResponse(request: Request): Response {
  const headers = new Headers({
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  });

  const origin = request.headers.get('origin');
  if (isAllowedCorsOrigin(origin)) {
    applyCorsHeaders(headers, origin);
    headers.set('Access-Control-Max-Age', PREFLIGHT_MAX_AGE_SECONDS);

    if (request.headers.get('access-control-request-private-network') === 'true') {
      headers.set('Access-Control-Allow-Private-Network', 'true');
    }
    if (request.headers.get('access-control-request-local-network') === 'true') {
      headers.set('Access-Control-Allow-Local-Network', 'true');
    }
  }

  return new Response(null, { status: 204, headers });
}

/** Adds CORS headers to a route response so allowed extension origins can read it. */
export function withCors(request: Request, response: Response): Response {
  const origin = request.headers.get('origin');
  if (!isAllowedCorsOrigin(origin)) return response;

  const headers = new Headers(response.headers);
  headers.set('Vary', 'Origin');
  applyCorsHeaders(headers, origin);

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
