import { redirect } from 'next/navigation';

import { AccountCard } from '@/components/AccountCard';
import { AppHeader } from '@/components/AppHeader';
import { FixManager } from '@/components/FixManager';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  if (!isSupabaseConfigured()) {
    redirect('/login?error=config_missing');
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const userId = typeof claims?.sub === 'string' ? claims.sub : null;

  if (error || !userId) {
    redirect('/login?next=/dashboard');
  }

  const email = typeof claims?.email === 'string' ? claims.email : 'Google account';

  return (
    <div className="min-h-screen">
      <AppHeader active="dashboard" />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <AccountCard email={email} userId={userId} />
        <FixManager />

        <footer className="pb-4 text-center text-xs text-slate-400">
          FixRecall dashboard — manage the fixes saved from the extension
        </footer>
      </main>
    </div>
  );
}
