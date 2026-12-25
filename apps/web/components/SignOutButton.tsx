'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { LogOutIcon } from '@/components/Icons';
import { createClient } from '@/lib/supabase/client';

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    setPending(true);
    setError(null);

    try {
      const supabase = createClient();
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;

      router.replace('/login');
      router.refresh();
    } catch (signOutError) {
      console.error('[FixRecall] Sign-out failed.', signOutError);
      setError('Could not sign out. Please try again.');
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <button
        type="button"
        onClick={() => {
          void handleSignOut();
        }}
        disabled={pending}
        className="inline-flex items-center gap-2 rounded-xl border border-secondary bg-card px-3.5 py-2 text-sm font-medium text-dim shadow-sm transition hover:border-dim hover:bg-secondary hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-dim disabled:cursor-not-allowed disabled:opacity-60"
      >
        <LogOutIcon className="h-4 w-4" />
        {pending ? 'Signing out…' : 'Sign out'}
      </button>
      {error ? (
        <p role="alert" className="text-xs text-dim">
          {error}
        </p>
      ) : null}
    </div>
  );
}
