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
    <div className="min-h-screen">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-indigo-700 focus:shadow-lg dark:focus:bg-slate-900 dark:focus:text-indigo-300"
      >
        Skip to main content
      </a>
      <AppHeader active="settings" />

      <main id="main-content" className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <AccountCard email={email} userId={userId} />
        <SettingsPanel />

        <footer className="pb-4 text-center text-xs text-slate-400 dark:text-slate-500">
          FixRecall settings · export your data or delete your account ·{' '}
          <Link
            href="/privacy"
            className="rounded underline-offset-2 hover:text-slate-600 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:hover:text-slate-300"
          >
            Privacy policy
          </Link>
        </footer>
      </main>
    </div>
  );
}
