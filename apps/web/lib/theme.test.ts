import { describe, expect, it } from 'vitest';

import { THEME_INIT_SCRIPT, isTheme, nextTheme, resolveTheme } from './theme';

describe('theme helpers', () => {
  it('recognises only light and dark values', () => {
    expect(isTheme('light')).toBe(true);
    expect(isTheme('dark')).toBe(true);
    expect(isTheme('system')).toBe(false);
    expect(isTheme(null)).toBe(false);
  });

  it('prefers a valid saved theme and otherwise follows the OS preference', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme(null, true)).toBe('dark');
    expect(resolveTheme(null, false)).toBe('light');
    expect(resolveTheme('sepia', false)).toBe('light');
  });

  it('toggles between light and dark', () => {
    expect(nextTheme('light')).toBe('dark');
    expect(nextTheme('dark')).toBe('light');
  });

  it('builds an inline script that reads the same storage key', () => {
    expect(THEME_INIT_SCRIPT).toContain('"fixrecall-theme"');
    expect(THEME_INIT_SCRIPT).toContain('prefers-color-scheme: dark');
    expect(THEME_INIT_SCRIPT).toContain("classList.toggle('dark'");
  });
});
