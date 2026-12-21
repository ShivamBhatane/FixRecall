import { createClient } from '@supabase/supabase-js';

import { SupabaseConfigError, getSupabaseConfig } from '@/lib/supabase/config';

export interface ApiUser {
  id: string;
  email: string | null;
}

export type VerifyAccessToken = (token: string) => Promise<ApiUser | null>;

export type ApiAuthResult =
  { ok: true; user: ApiUser; token: string } | { ok: false; response: Response };

export class AuthVerificationUnavailableError extends Error {
  constructor() {
    super('Could not verify the login token right now.');
    this.name = 'AuthVerificationUnavailableError';
  }
}

export function extractBearerToken(header: string | null): string | null {
  if (!header) return null;

  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match?.[1] ?? null;
}

export function apiError(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}

/**
 * Verifies a Supabase Auth access token with getClaims(). On projects with
 * asymmetric signing keys this checks the JWT signature against the project's
 * JWKS; symmetric-key projects fall back to the Auth server.
 */
export async function verifySupabaseAccessToken(token: string): Promise<ApiUser | null> {
  const { url, publishableKey } = getSupabaseConfig();
  const supabase = createClient(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  let data: Awaited<ReturnType<typeof supabase.auth.getClaims>>['data'];
  try {
    ({ data } = await supabase.auth.getClaims(token));
  } catch (error) {
    console.error('[FixRecall] Failed to verify a login token.', error);
    throw new AuthVerificationUnavailableError();
  }

  const claims = data?.claims;
  if (!claims || typeof claims.sub !== 'string' || claims.sub.length === 0) {
    return null;
  }

  return {
    id: claims.sub,
    email: typeof claims.email === 'string' && claims.email.length > 0 ? claims.email : null,
  };
}

/**
 * Builds an API-route guard around a token verifier. Exported separately so the
 * authentication logic can be unit tested without a live Supabase project.
 */
export function createAuthenticator(verifyToken: VerifyAccessToken) {
  return async function authenticateRequest(request: Request): Promise<ApiAuthResult> {
    const token = extractBearerToken(request.headers.get('authorization'));
    if (!token) {
      return {
        ok: false,
        response: apiError(
          401,
          'unauthorized',
          'Missing or malformed Authorization header. Send "Authorization: Bearer <access_token>".',
        ),
      };
    }

    let user: ApiUser | null;
    try {
      user = await verifyToken(token);
    } catch (error) {
      if (error instanceof SupabaseConfigError) {
        console.error('[FixRecall] API auth is missing Supabase configuration.');
        return {
          ok: false,
          response: apiError(
            500,
            'server_not_configured',
            'Supabase authentication is not configured on the server.',
          ),
        };
      }

      if (error instanceof AuthVerificationUnavailableError) {
        return {
          ok: false,
          response: apiError(
            503,
            'auth_unavailable',
            'Could not verify your login token right now. Please try again.',
          ),
        };
      }

      console.error('[FixRecall] Unexpected error while verifying token.', error);
      return {
        ok: false,
        response: apiError(503, 'auth_unavailable', 'Could not verify your login token right now.'),
      };
    }

    if (!user) {
      return {
        ok: false,
        response: apiError(
          401,
          'unauthorized',
          'Your login token is invalid or has expired. Sign in again and retry.',
        ),
      };
    }

    return { ok: true, user, token };
  };
}

/** Guard every protected API route with this helper before touching user data. */
export const authenticateRequest = createAuthenticator(verifySupabaseAccessToken);
