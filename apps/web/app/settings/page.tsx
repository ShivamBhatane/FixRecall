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
      <AppHeader active="settings" />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <AccountCard email={email} userId={userId} />
        <SettingsPanel />

        <footer className="pb-4 text-center text-xs text-slate-400">
          FixRecall settings — export your data or delete your account
        </footer>
      </main>
    </div>
  );
}
