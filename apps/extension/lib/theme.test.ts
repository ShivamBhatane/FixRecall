import { describe, expect, it } from 'vitest';

import {
  THEME_STORAGE_KEY,
  applyTheme,
  currentTheme,
  initTheme,
  isTheme,
  nextTheme,
  readStoredTheme,
  resolveTheme,
  writeStoredTheme,
} from './theme';

function fakeRoot(initialDark = false) {
  const classes = new Set<string>(initialDark ? ['dark'] : []);
  return {
    classList: {
      toggle(token: string, force?: boolean) {
        const next = force ?? !classes.has(token);
        if (next) classes.add(token);
        else classes.delete(token);
        return next;
      },
      contains(token: string) {
        return classes.has(token);
      },
    },
  };
}

function fakeStorage(initial: Record<string, string> = {}) {
  const values = { ...initial };
  return {
    values,
    getItem(key: string) {
      return values[key] ?? null;
    },
    setItem(key: string, value: string) {
      values[key] = value;
    },
  };
}

describe('theme helpers', () => {
  it('recognises only light and dark values', () => {
    expect(isTheme('light')).toBe(true);
    expect(isTheme('dark')).toBe(true);
    expect(isTheme('system')).toBe(false);
    expect(isTheme(undefined)).toBe(false);
  });

  it('prefers a saved theme and otherwise follows the OS preference', () => {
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

  it('applies the dark class to the root element', () => {
    const root = fakeRoot();
    applyTheme('dark', root);
    expect(currentTheme(root)).toBe('dark');
    applyTheme('light', root);
    expect(currentTheme(root)).toBe('light');
  });

  it('reads and writes the saved theme under the shared key', () => {
    const storage = fakeStorage();
    expect(readStoredTheme(storage)).toBeNull();
    writeStoredTheme('dark', storage);
    expect(storage.values[THEME_STORAGE_KEY]).toBe('dark');
    expect(readStoredTheme(storage)).toBe('dark');
  });

  it('ignores storage failures and falls back to the OS preference', () => {
    const brokenStorage = {
      getItem() {
        throw new Error('blocked');
      },
      setItem() {
        throw new Error('blocked');
      },
    };
    const root = fakeRoot();
    expect(initTheme(root, brokenStorage, true)).toBe('dark');
    expect(currentTheme(root)).toBe('dark');
    expect(() => writeStoredTheme('light', brokenStorage)).not.toThrow();
  });

  it('initialises from a saved theme over the OS preference', () => {
    const root = fakeRoot();
    const storage = fakeStorage({ [THEME_STORAGE_KEY]: 'light' });
    expect(initTheme(root, storage, true)).toBe('light');
    expect(currentTheme(root)).toBe('light');
  });
});
