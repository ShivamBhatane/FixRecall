import { describe, expect, it } from 'vitest';

import { getSafeRedirectPath } from './redirect';

describe('getSafeRedirectPath', () => {
  it('uses the fallback when no value is provided', () => {
    expect(getSafeRedirectPath(null)).toBe('/dashboard');
    expect(getSafeRedirectPath(undefined, '/login')).toBe('/login');
    expect(getSafeRedirectPath('')).toBe('/dashboard');
  });

  it('allows same-origin relative paths', () => {
    expect(getSafeRedirectPath('/dashboard')).toBe('/dashboard');
    expect(getSafeRedirectPath('/dashboard?tab=fixes')).toBe('/dashboard?tab=fixes');
    expect(getSafeRedirectPath('/login?next=/dashboard')).toBe('/login?next=/dashboard');
  });

  it('rejects external, protocol-relative, and backslash URLs', () => {
    expect(getSafeRedirectPath('https://evil.example')).toBe('/dashboard');
    expect(getSafeRedirectPath('//evil.example')).toBe('/dashboard');
    expect(getSafeRedirectPath('/\\evil.example')).toBe('/dashboard');
    expect(getSafeRedirectPath('javascript:alert(1)')).toBe('/dashboard');
    expect(getSafeRedirectPath('dashboard')).toBe('/dashboard');
  });
});
