import { describe, expect, it } from 'vitest';

import { describeLoginError, describeSignInError } from './errors';

describe('describeLoginError', () => {
  it('returns null when there is no error code', () => {
    expect(describeLoginError(null)).toBeNull();
    expect(describeLoginError(undefined)).toBeNull();
  });

  it('maps known callback errors to friendly messages', () => {
    expect(describeLoginError('missing_code')).toContain('sign-in code');
    expect(describeLoginError('exchange_failed')).toContain('could not be exchanged');
    expect(describeLoginError('oauth_failed')).toContain('cancelled or not approved');
    expect(describeLoginError('config_missing')).toContain('NEXT_PUBLIC_SUPABASE_URL');
  });

  it('falls back to a generic message for unknown codes', () => {
    expect(describeLoginError('something_weird')).toBe(
      'Google sign-in could not be completed. Please try again.',
    );
  });
});

describe('describeSignInError', () => {
  it('explains redirect URL configuration problems', () => {
    expect(describeSignInError(new Error('redirect_uri_mismatch'))).toContain(
      'http://localhost:3000/auth/callback',
    );
  });

  it('explains when the Google provider is disabled', () => {
    expect(describeSignInError(new Error('Provider is not enabled'))).toContain(
      'not enabled in Supabase',
    );
  });

  it('returns a generic message for other failures', () => {
    expect(describeSignInError(new Error('network down'))).toContain(
      'Could not start Google sign-in',
    );
  });
});
