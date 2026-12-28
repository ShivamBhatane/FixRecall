export const THEME_STORAGE_KEY = 'fixrecall-theme';

export type Theme = 'light' | 'dark';

export function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark';
}

/** Picks the saved theme when it is valid, otherwise follows the OS preference. */
export function resolveTheme(stored: string | null | undefined, prefersDark: boolean): Theme {
  if (isTheme(stored)) return stored;
  return prefersDark ? 'dark' : 'light';
}

export function nextTheme(theme: Theme): Theme {
  return theme === 'dark' ? 'light' : 'dark';
}

export function applyTheme(
  theme: Theme,
  root: {
    classList: { toggle(token: string, force?: boolean): boolean };
  } = document.documentElement,
) {
  root.classList.toggle('dark', theme === 'dark');
}

/**
 * Tiny inline script for the document head. It runs before React hydrates so
 * the first paint already uses the saved (or system) theme and never flashes.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var k=${JSON.stringify(
  THEME_STORAGE_KEY,
)};var s=localStorage.getItem(k);var d=s==='dark'||(s!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;
