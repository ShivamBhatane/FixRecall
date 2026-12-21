import { describe, expect, it } from 'vitest';

import { describeAuthError, parseOAuthCallbackUrl } from './oauth';

describe('parseOAuthCallbackUrl', () => {
  it('reads the PKCE code from the callback query string', () => {
    expect(
      parseOAuthCallbackUrl('https://abcdef.chromiumapp.org/auth/callback?code=abc123&state=xyz'),
    ).toEqual({
      code: 'abc123',
      error: null,
      errorDescription: null,
    });
  });

  it('reads OAuth errors from the callback query string', () => {
    expect(
      parseOAuthCallbackUrl(
        'https://abcdef.chromiumapp.org/auth/callback?error=access_denied&error_description=User+denied',
      ),
    ).toEqual({
      code: null,
      error: 'access_denied',
      errorDescription: 'User denied',
    });
  });

  it('rejects invalid callback URLs', () => {
    expect(() => parseOAuthCallbackUrl('not a url')).toThrow('invalid callback URL');
  });
});

describe('describeAuthError', () => {
  it('turns a closed popup into a friendly cancellation message', () => {
    expect(describeAuthError(new Error('The user did not approve access.'))).toBe(
      'Sign-in was cancelled before it finished. Try again when you are ready.',
    );
  });

  it('explains redirect URL errors', () => {
    expect(describeAuthError('redirect_uri_mismatch')).toContain('Redirect URLs');
  });

  it('falls back to the original message', () => {
    expect(describeAuthError(new Error('Network unavailable'))).toBe('Network unavailable');
  });
});
