import { describe, expect, it } from 'vitest';

import { DEFAULT_SUPPORT_EMAIL, getSupportEmail } from './privacy';

describe('getSupportEmail', () => {
  it('falls back to the placeholder address when unset or blank', () => {
    expect(getSupportEmail({})).toBe(DEFAULT_SUPPORT_EMAIL);
    expect(getSupportEmail({ NEXT_PUBLIC_SUPPORT_EMAIL: '   ' })).toBe(DEFAULT_SUPPORT_EMAIL);
  });

  it('returns a trimmed configured support address', () => {
    expect(getSupportEmail({ NEXT_PUBLIC_SUPPORT_EMAIL: '  privacy@fixrecall.test ' })).toBe(
      'privacy@fixrecall.test',
    );
  });
});
