export class SupabaseConfigError extends Error {
  constructor() {
    super(
      'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to apps/web/.env.local, then restart the dashboard.',
    );
    this.name = 'SupabaseConfigError';
  }
}

export interface SupabaseConfig {
  url: string;
  publishableKey: string;
}

export class SupabaseAdminConfigError extends Error {
  constructor() {
    super(
      'Account deletion is not configured. Add SUPABASE_SECRET_KEY to apps/web/.env.local (server-only; never prefix it with NEXT_PUBLIC_), then restart the dashboard.',
    );
    this.name = 'SupabaseAdminConfigError';
  }
}

export interface SupabaseAdminConfig {
  url: string;
  secretKey: string;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim(),
  );
}

export function getSupabaseConfig(): SupabaseConfig {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !publishableKey) {
    throw new SupabaseConfigError();
  }

  return { url, publishableKey };
}

/**
 * Server-only admin credentials. SUPABASE_SECRET_KEY is a Supabase secret key
 * (or legacy service_role key) and must only be used for operations the user
 * cannot perform with their own token, such as deleting their auth account.
 */
export function getSupabaseAdminConfig(): SupabaseAdminConfig {
  const { url } = getSupabaseConfig();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();

  if (!secretKey) {
    throw new SupabaseAdminConfigError();
  }

  return { url, secretKey };
}
