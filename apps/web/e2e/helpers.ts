import type { Cookie } from '@playwright/test';

export interface E2eConfig {
  email: string;
  password: string;
  supabaseUrl: string;
  publishableKey: string;
}

export interface SupabaseSession {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  expires_at?: number;
  token_type: string;
  user: { id: string; email?: string };
}

function envValue(name: string): string {
  return process.env[name]?.trim() ?? '';
}

/**
 * Reads credentials for the dedicated E2E test user. E2E_EMAIL/E2E_PASSWORD win;
 * the Phase 5 evaluation user (EVAL_EMAIL/EVAL_PASSWORD) is the local fallback.
 * Returns null when any required variable is missing so tests can skip cleanly.
 */
export function readE2eConfig(): E2eConfig | null {
  const email = envValue('E2E_EMAIL') || envValue('EVAL_EMAIL');
  const password = envValue('E2E_PASSWORD') || envValue('EVAL_PASSWORD');
  const supabaseUrl = envValue('NEXT_PUBLIC_SUPABASE_URL');
  const publishableKey = envValue('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');

  if (!email || !password || !supabaseUrl || !publishableKey) return null;
  return { email, password, supabaseUrl, publishableKey };
}

export function projectRefFromUrl(supabaseUrl: string): string {
  return new URL(supabaseUrl).hostname.split('.')[0] ?? 'project';
}

export async function signInWithPassword(config: E2eConfig): Promise<SupabaseSession> {
  const response = await fetch(`${config.supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: config.publishableKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: config.email, password: config.password }),
  });

  if (!response.ok) {
    throw new Error(
      `E2E sign-in failed with HTTP ${response.status}. Check E2E_EMAIL/E2E_PASSWORD (or EVAL_EMAIL/EVAL_PASSWORD) and Supabase Auth settings.`,
    );
  }

  return (await response.json()) as SupabaseSession;
}

/**
 * Encodes a Supabase session exactly like @supabase/ssr's cookie storage:
 * `base64-` + base64url(JSON), split into `.0`, `.1`, … cookies when large.
 */
export function sessionCookies(
  session: SupabaseSession,
  supabaseUrl: string,
  baseURL: string,
): Cookie[] {
  const key = `sb-${projectRefFromUrl(supabaseUrl)}-auth-token`;
  const encoded = `base64-${Buffer.from(JSON.stringify(session), 'utf8').toString('base64url')}`;
  const url = new URL(baseURL);
  const cookieBase = {
    domain: url.hostname,
    path: '/',
    expires: -1,
    sameSite: 'Lax' as const,
    httpOnly: false,
    secure: url.protocol === 'https:',
  };

  if (encoded.length <= 3180) {
    return [{ name: key, value: encoded, ...cookieBase }];
  }

  const chunks: { name: string; value: string }[] = [];
  for (let index = 0, offset = 0; offset < encoded.length; index += 1, offset += 3000) {
    chunks.push({ name: `${key}.${index}`, value: encoded.slice(offset, offset + 3000) });
  }
  return chunks.map((chunk) => ({ ...chunk, ...cookieBase }));
}
