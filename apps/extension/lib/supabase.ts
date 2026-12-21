import { createClient, type SupabaseClient, type SupportedStorage } from '@supabase/supabase-js';
import { browser } from 'wxt/browser';

/**
 * Supabase session storage backed by chrome.storage.local.
 * Extension service workers and side panels have no localStorage, so all
 * session state and the PKCE code verifier live here.
 */
export const supabaseStorage: SupportedStorage = {
  async getItem(key) {
    const result = await browser.storage.local.get(key);
    const value = result[key];
    return typeof value === 'string' ? value : null;
  },
  async setItem(key, value) {
    await browser.storage.local.set({ [key]: value });
  },
  async removeItem(key) {
    await browser.storage.local.remove(key);
  },
};

let client: SupabaseClient | null = null;

export function getSupabaseConfig(): { url: string; key: string } {
  const url = import.meta.env.WXT_PUBLIC_SUPABASE_URL?.trim();
  const key = import.meta.env.WXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !key) {
    throw new Error(
      'Supabase is not configured. Add WXT_PUBLIC_SUPABASE_URL and WXT_PUBLIC_SUPABASE_ANON_KEY to apps/extension/.env.local, then rebuild the extension.',
    );
  }

  return { url, key };
}

export function getSupabaseClient(): SupabaseClient {
  if (client) return client;

  const { url, key } = getSupabaseConfig();
  client = createClient(url, key, {
    auth: {
      storage: supabaseStorage,
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });

  return client;
}
