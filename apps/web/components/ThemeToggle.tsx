'use client';

import { useEffect, useState } from 'react';

import { MoonIcon, SunIcon } from '@/components/Icons';
import { THEME_STORAGE_KEY, applyTheme, nextTheme, resolveTheme, type Theme } from '@/lib/theme';

interface ThemeToggleProps {
  /** Use the light-on-gradient colors when placed in the colored header. */
  onGradient?: boolean;
}

export function ThemeToggle({ onGradient = false }: ThemeToggleProps) {
  const [theme, setTheme] = useState<Theme>('light');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const initial = resolveTheme(saved, prefersDark);
    applyTheme(initial);
    setTheme(initial);
    setReady(true);
  }, []);

  function handleToggle() {
    const next = nextTheme(theme);
    applyTheme(next);
    setTheme(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Private browsing can block storage; the toggle still works for this page.
    }
  }

  const label = ready ? `Switch to ${nextTheme(theme)} mode` : 'Switch color theme';

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={label}
      title={label}
      aria-pressed={ready ? theme === 'dark' : undefined}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
        onGradient
          ? 'bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20 focus-visible:ring-white/70 focus-visible:ring-offset-transparent'
          : 'border border-slate-200 bg-white text-slate-600 shadow-sm hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:ring-indigo-400 focus-visible:ring-offset-white dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:hover:text-white dark:focus-visible:ring-offset-slate-950'
      }`}
    >
      {theme === 'dark' ? (
        <SunIcon className="h-4.5 w-4.5" />
      ) : (
        <MoonIcon className="h-4.5 w-4.5" />
      )}
    </button>
  );
}
