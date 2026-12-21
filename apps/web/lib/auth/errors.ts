const LOGIN_ERROR_MESSAGES: Record<string, string> = {
  missing_code:
    'Google did not send a sign-in code back to the dashboard. Check the Supabase redirect URLs and try again.',
  exchange_failed: 'The sign-in response could not be exchanged for a session. Please try again.',
  oauth_failed: 'Google sign-in was cancelled or not approved. Try again when you are ready.',
  config_missing:
    'The dashboard is missing its Supabase settings. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to apps/web/.env.local, then restart the server.',
};

export function describeLoginError(code: string | null | undefined): string | null {
  if (!code) return null;
  return LOGIN_ERROR_MESSAGES[code] ?? 'Google sign-in could not be completed. Please try again.';
}

export function describeSignInError(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'Unknown sign-in error';
  const lower = message.toLowerCase();

  if (lower.includes('redirect') || lower.includes('redirect_uri')) {
    return 'This callback URL is not allowed in Supabase yet. Add http://localhost:3000/auth/callback under Authentication → URL Configuration → Redirect URLs, then try again.';
  }

  if (lower.includes('provider') && lower.includes('not enabled')) {
    return 'Google sign-in is not enabled in Supabase yet. Turn it on under Authentication → Providers → Google, then try again.';
  }

  return 'Could not start Google sign-in. Check that Supabase and the Google provider are configured, then try again.';
}
