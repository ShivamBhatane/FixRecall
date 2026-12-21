export interface OAuthCallbackParams {
  code: string | null;
  error: string | null;
  errorDescription: string | null;
}

export function parseOAuthCallbackUrl(callbackUrl: string): OAuthCallbackParams {
  let url: URL;
  try {
    url = new URL(callbackUrl);
  } catch {
    throw new Error('Sign-in returned an invalid callback URL.');
  }

  return {
    code: url.searchParams.get('code'),
    error: url.searchParams.get('error'),
    errorDescription: url.searchParams.get('error_description'),
  };
}

export function describeAuthError(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'Something went wrong while signing in.';

  const lower = message.toLowerCase();

  if (
    lower.includes('did not approve') ||
    lower.includes('canceled') ||
    lower.includes('cancelled') ||
    lower.includes('window closed')
  ) {
    return 'Sign-in was cancelled before it finished. Try again when you are ready.';
  }

  if (lower.includes('redirect') || lower.includes('redirect_uri')) {
    return 'The redirect URL is not allowed in Supabase yet. Add the extension callback URL under Authentication → URL Configuration → Redirect URLs, then try again.';
  }

  if (lower.includes('supabase is not configured')) {
    return message;
  }

  return message;
}
