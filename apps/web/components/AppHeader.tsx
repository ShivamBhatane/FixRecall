import Link from 'next/link';

import { LogoIcon } from '@/components/Icons';
import { ThemeToggle } from '@/components/ThemeToggle';

interface AppHeaderProps {
  active: 'dashboard' | 'settings';
}

const NAV_ITEMS = [
  { key: 'dashboard', href: '/dashboard', label: 'Fixes' },
  { key: 'settings', href: '/settings', label: 'Settings' },
] as const;

export function AppHeader({ active }: AppHeaderProps) {
  return (
    <header className="border-b border-[var(--fr-border)] bg-[var(--fr-card)] dark:bg-[var(--fr-deep)]">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fr-card)]"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] bg-[var(--fr-primary-bg)] text-[var(--fr-primary-fg)]">
            <LogoIcon className="h-4 w-4" />
          </span>
          <span className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--fr-text)]">
            FixRecall
          </span>
          <span className="hidden text-sm text-[var(--fr-text-muted)] sm:inline" aria-hidden="true">
            /
          </span>
          <span className="hidden text-[13px] font-medium text-[var(--fr-text-secondary)] sm:inline">
            {active === 'settings' ? 'Settings' : 'Fixes'}
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <nav
            aria-label="Dashboard sections"
            className="flex items-center gap-0.5 rounded-[9px] border border-[var(--fr-border)] bg-[var(--fr-raised)] p-[3px]"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = item.key === active;
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`rounded-[6px] px-3 py-1 text-[13px] font-medium transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)] ${
                    isActive
                      ? 'bg-[var(--fr-card)] text-[var(--fr-text)] shadow-[var(--fr-shadow-card)] dark:shadow-[var(--fr-highlight-top)]'
                      : 'text-[var(--fr-text-secondary)] hover:text-[var(--fr-text)]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
