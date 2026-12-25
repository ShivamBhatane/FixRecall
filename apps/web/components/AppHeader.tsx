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
    <header className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white dark:from-indigo-800 dark:via-violet-900 dark:to-slate-900">
      <div
        className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-white/15 blur-3xl dark:bg-indigo-400/10"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 left-1/4 h-56 w-56 rounded-full bg-fuchsia-300/20 blur-3xl dark:bg-fuchsia-500/10"
        aria-hidden="true"
      />
      <div className="relative mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-5 sm:px-6">
        <Link
          href="/dashboard"
          className="flex items-center gap-3 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
            <LogoIcon className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="text-lg font-bold leading-tight tracking-tight">FixRecall</p>
            <p className="text-xs text-indigo-100">
              {active === 'settings' ? 'Settings' : 'Dashboard'}
            </p>
          </div>
        </Link>

        <nav
          aria-label="Dashboard sections"
          className="ml-auto flex items-center gap-1 rounded-xl bg-white/10 p-1 ring-1 ring-white/20"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = item.key === active;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70 ${
                  isActive
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-indigo-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <ThemeToggle onGradient />
      </div>
    </header>
  );
}
