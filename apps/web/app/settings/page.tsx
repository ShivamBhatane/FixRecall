import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AccountCard } from '@/components/AccountCard';
import { AppHeader } from '@/components/AppHeader';
import { SettingsPanel } from '@/components/SettingsPanel';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Settings' };

export default async function SettingsPage() {
  if (!isSupabaseConfigured()) {
    redirect('/login?error=config_missing');
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const userId = typeof claims?.sub === 'string' ? claims.sub : null;

  if (error || !userId) {
    redirect('/login?next=/settings');
  }

  const email = typeof claims?.email === 'string' ? claims.email : 'Google account';

  return (
    <div className="min-h-screen bg-[var(--fr-page)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:border focus:border-[var(--fr-border-strong)] focus:bg-[var(--fr-card)] focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--fr-text)] focus:shadow-[var(--fr-shadow-elevated)]"
      >
        Skip to main content
      </a>
      <AppHeader active="settings" />

      <main id="main-content" className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
        <AccountCard email={email} userId={userId} />
        <SettingsPanel />

        <footer className="pb-4 pt-2 text-center text-xs text-[var(--fr-text-muted)]">
          FixRecall settings · export your data or delete your account ·{' '}
          <Link
            href="/privacy"
            className="rounded underline-offset-2 transition-colors duration-150 hover:text-[var(--fr-text)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)]"
          >
            Privacy policy
          </Link>
        </footer>
      </main>
    </div>
  );
}
