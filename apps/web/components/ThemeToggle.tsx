'use client';

import { useEffect, useState } from 'react';

import { MoonIcon, SunIcon } from '@/components/Icons';
import { THEME_STORAGE_KEY, applyTheme, nextTheme, resolveTheme, type Theme } from '@/lib/theme';

export function ThemeToggle() {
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
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--fr-border)] bg-[var(--fr-card)] text-[var(--fr-text-secondary)] shadow-[var(--fr-shadow-card)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--fr-border-strong)] hover:bg-[var(--fr-raised)] hover:text-[var(--fr-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fr-page)]"
    >
      {theme === 'dark' ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
    </button>
  );
}
