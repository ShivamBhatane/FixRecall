export const THEME_STORAGE_KEY = 'fixrecall-theme';

export type Theme = 'light' | 'dark';

type ThemeStorage = Pick<Storage, 'getItem' | 'setItem'>;
type ThemeRoot = {
  classList: { toggle(token: string, force?: boolean): boolean; contains(token: string): boolean };
};

export function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark';
}

/** Saved choice wins; otherwise follow the OS color-scheme preference. */
export function resolveTheme(stored: string | null | undefined, prefersDark: boolean): Theme {
  if (isTheme(stored)) return stored;
  return prefersDark ? 'dark' : 'light';
}

export function nextTheme(theme: Theme): Theme {
  return theme === 'dark' ? 'light' : 'dark';
}

export function applyTheme(theme: Theme, root: ThemeRoot = document.documentElement): void {
  root.classList.toggle('dark', theme === 'dark');
}

export function readStoredTheme(storage: ThemeStorage = localStorage): string | null {
  try {
    return storage.getItem(THEME_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeStoredTheme(theme: Theme, storage: ThemeStorage = localStorage): void {
  try {
    storage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Locked-down storage should not stop the toggle from working for this session.
  }
}

export function currentTheme(root: ThemeRoot = document.documentElement): Theme {
  return root.classList.contains('dark') ? 'dark' : 'light';
}

/**
 * Applies the saved (or system) theme before the side panel's first React render,
 * so opening the panel in dark mode does not flash a light screen.
 */
export function initTheme(
  root: ThemeRoot = document.documentElement,
  storage: ThemeStorage = localStorage,
  prefersDark = typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches,
): Theme {
  const theme = resolveTheme(readStoredTheme(storage), prefersDark);
  applyTheme(theme, root);
  return theme;
}
