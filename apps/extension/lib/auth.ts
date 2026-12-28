import { browser } from 'wxt/browser';

import { parseOAuthCallbackUrl } from './oauth';
import { getSupabaseClient } from './supabase';

export function getAuthRedirectUrl(): string {
  return browser.identity.getRedirectURL('auth/callback');
}

export async function signInWithGoogle(): Promise<void> {
  const supabase = getSupabaseClient();
  const redirectTo = getAuthRedirectUrl();

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
      queryParams: { prompt: 'select_account' },
    },
  });

  if (error) throw error;
  if (!data.url) throw new Error('Supabase did not return a Google sign-in URL.');

  const callbackUrl = await browser.identity.launchWebAuthFlow({
    url: data.url,
    interactive: true,
  });

  if (!callbackUrl) throw new Error('Sign-in was cancelled.');

  const callback = parseOAuthCallbackUrl(callbackUrl);
  if (callback.error || callback.errorDescription) {
    throw new Error(callback.errorDescription ?? callback.error ?? 'Google sign-in failed.');
  }

  if (!callback.code) {
    throw new Error(
      `Sign-in did not return an authorization code. Make sure ${redirectTo} is listed under Supabase Authentication → URL Configuration → Redirect URLs.`,
    );
  }

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(callback.code);
  if (exchangeError) throw exchangeError;
}

export async function signOutLocally(): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}
