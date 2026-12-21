import { createBrowserClient } from '@supabase/ssr';

import { getSupabaseConfig } from './config';

/**
 * Browser Supabase client. `createBrowserClient` keeps a singleton per tab and
 * stores the OAuth code verifier / session in cookies so the server can read it.
 */
export function createClient() {
  const { url, publishableKey } = getSupabaseConfig();
  return createBrowserClient(url, publishableKey);
}
