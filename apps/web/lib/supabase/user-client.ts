import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { getSupabaseConfig } from './config';

/**
 * Supabase client scoped to the signed-in user's access token. Queries and
 * mutations run with the authenticated role, so Row Level Security applies to
 * every request made through this client.
 */
export function createUserSupabaseClient(accessToken: string): SupabaseClient {
  const { url, publishableKey } = getSupabaseConfig();

  return createClient(url, publishableKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
