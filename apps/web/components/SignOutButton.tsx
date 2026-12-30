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
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => {
          void handleSignOut();
        }}
        disabled={pending}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--fr-border)] bg-[var(--fr-card)] px-3 text-[13px] font-medium text-[var(--fr-text-secondary)] shadow-[var(--fr-shadow-card)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--fr-border-strong)] hover:bg-[var(--fr-raised)] hover:text-[var(--fr-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fr-card)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <LogOutIcon className="h-4 w-4" />
        {pending ? 'Signing out…' : 'Sign out'}
      </button>
      {error ? (
        <p role="alert" className="text-xs text-[var(--fr-danger-ink)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
