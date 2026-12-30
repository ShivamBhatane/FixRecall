import { useEffect, useState } from 'react';

import { MoonIcon, SunIcon } from '../../../components/Icons';
import {
  applyTheme,
  currentTheme,
  initTheme,
  nextTheme,
  writeStoredTheme,
  type Theme,
} from '../../../lib/theme';

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => currentTheme());

  useEffect(() => {
    setTheme(initTheme());
  }, []);

  function handleToggle() {
    const next = nextTheme(theme);
    applyTheme(next);
    writeStoredTheme(next);
    setTheme(next);
  }

  const label = `Switch to ${nextTheme(theme)} mode`;

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={label}
      title={label}
      aria-pressed={theme === 'dark'}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] border border-[var(--fr-border)] bg-[var(--fr-card)] text-[var(--fr-text-secondary)] shadow-[var(--fr-shadow-card)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--fr-border-strong)] hover:bg-[var(--fr-raised)] hover:text-[var(--fr-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fr-card)]"
    >
      {theme === 'dark' ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
    </button>
  );
}
