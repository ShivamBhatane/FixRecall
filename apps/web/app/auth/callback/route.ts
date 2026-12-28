import { NextResponse, type NextRequest } from 'next/server';

import { getSafeRedirectPath } from '@/lib/auth/redirect';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const oauthError = searchParams.get('error_description') ?? searchParams.get('error');
  const nextPath = getSafeRedirectPath(searchParams.get('next'), '/dashboard');

  function loginRedirect(errorCode: string) {
    const url = new URL('/login', origin);
    url.searchParams.set('error', errorCode);
    if (nextPath !== '/dashboard') url.searchParams.set('next', nextPath);
    return NextResponse.redirect(url);
  }

  if (oauthError) {
    console.error('[FixRecall] Google OAuth callback returned an error:', oauthError);
    return loginRedirect('oauth_failed');
  }

  if (!code) {
    return loginRedirect('missing_code');
  }

  if (!isSupabaseConfigured()) {
    return loginRedirect('config_missing');
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      console.error('[FixRecall] Could not exchange OAuth code for a session:', error.message);
      return loginRedirect('exchange_failed');
    }
  } catch (error) {
    console.error('[FixRecall] Unexpected error during OAuth callback:', error);
    return loginRedirect('exchange_failed');
  }

  return NextResponse.redirect(new URL(nextPath, origin));
}
