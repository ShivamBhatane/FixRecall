import Link from 'next/link';

import { LogoIcon } from '@/components/Icons';

interface AppHeaderProps {
  active: 'dashboard' | 'settings';
}

const NAV_ITEMS = [
  { key: 'dashboard', href: '/dashboard', label: 'Fixes' },
  { key: 'settings', href: '/settings', label: 'Settings' },
] as const;

export function AppHeader({ active }: AppHeaderProps) {
  return (
    <header className="relative overflow-hidden bg-background text-foreground">
      <div
        className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-secondary/20 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 left-1/4 h-56 w-56 rounded-full bg-dim/20 blur-3xl"
        aria-hidden="true"
      />
      <div className="relative mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-5 sm:px-6">
        <Link
          href="/dashboard"
          className="flex items-center gap-3 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-dim"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-card border border-secondary">
            <LogoIcon className="h-6 w-6 text-foreground" />
          </div>
          <div className="min-w-0">
            <p className="text-lg font-bold leading-tight tracking-tight text-foreground">
              FixRecall
            </p>
            <p className="text-xs text-dim">{active === 'settings' ? 'Settings' : 'Dashboard'}</p>
          </div>
        </Link>

        <nav
          aria-label="Dashboard sections"
          className="ml-auto flex items-center gap-1 rounded-xl bg-card/50 border border-secondary p-1"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = item.key === active;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-dim ${
                  isActive
                    ? 'bg-secondary text-foreground shadow-sm'
                    : 'text-dim hover:bg-secondary/50 hover:text-foreground'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
