'use client';

import { useState } from 'react';

import { AlertCircleIcon, CheckCircleIcon, GoogleIcon, LogoIcon } from '@/components/Icons';
import { describeSignInError } from '@/lib/auth/errors';
import { createClient } from '@/lib/supabase/client';

interface LoginPanelProps {
  configured: boolean;
  initialError: string | null;
  initialNotice?: string | null;
  nextPath: string;
}

export function LoginPanel({
  configured,
  initialError,
  initialNotice = null,
  nextPath,
}: LoginPanelProps) {
  const [error, setError] = useState<string | null>(initialError);
  const [pending, setPending] = useState(false);

  async function handleGoogleSignIn() {
    setPending(true);
    setError(null);

    try {
      const supabase = createClient();
      const callbackUrl = new URL('/auth/callback', window.location.origin);
      callbackUrl.searchParams.set('next', nextPath);

      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: callbackUrl.toString(),
          queryParams: { prompt: 'select_account' },
        },
      });

      if (signInError) throw signInError;
    } catch (signInError) {
      console.error('[FixRecall] Could not start Google sign-in.', signInError);
      setError(describeSignInError(signInError));
      setPending(false);
    }
  }

  return (
    <div className="flex w-full flex-col justify-center p-8 sm:p-10">
      <div className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--fr-border)] bg-[var(--fr-raised)] text-[var(--fr-text)]">
        <LogoIcon className="h-5 w-5" />
      </div>

      <h1 className="mt-5 text-[22px] font-medium leading-tight tracking-[-0.015em] text-[var(--fr-text)]">
        Sign in to FixRecall
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-[var(--fr-text-secondary)]">
        Use the same Google account as the extension. One account keeps your fixes connected across
        the side panel and dashboard.
      </p>

      {!configured ? (
        <div
          role="alert"
          className="mt-6 rounded-lg border border-[var(--fr-warn-border)] bg-[var(--fr-warn-soft)] p-3.5 text-xs leading-relaxed text-[var(--fr-warn-ink)]"
        >
          <p className="font-semibold">Supabase is not configured yet</p>
          <p className="mt-1">
            Copy <code className="font-mono">apps/web/.env.example</code> to{' '}
            <code className="font-mono">apps/web/.env.local</code> and fill in{' '}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>, then restart
            the dashboard.
          </p>
        </div>
      ) : null}

      {initialNotice ? (
        <div
          role="status"
          className="mt-5 flex items-start gap-2.5 rounded-lg border border-[var(--fr-success-border)] bg-[var(--fr-success-soft)] px-3.5 py-3 text-xs leading-relaxed text-[var(--fr-success-ink)]"
        >
          <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{initialNotice}</span>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-lg border border-[var(--fr-danger-border)] bg-[var(--fr-danger-soft)] px-3.5 py-3 text-xs leading-relaxed text-[var(--fr-danger-ink)]"
        >
          <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => {
          void handleGoogleSignIn();
        }}
        disabled={pending || !configured}
        className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-[var(--fr-border-strong)] bg-[var(--fr-card)] px-4 text-sm font-medium text-[var(--fr-text)] shadow-[var(--fr-shadow-card)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[var(--fr-raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fr-card)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <GoogleIcon className="h-4 w-4" />
        {pending ? 'Opening Google…' : 'Continue with Google'}
      </button>

      <ul className="mt-6 space-y-2.5 border-t border-[var(--fr-border)] pt-5 text-[13px] leading-snug text-[var(--fr-text-secondary)]">
        <li className="flex items-start gap-2.5">
          <span
            className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[var(--fr-text-muted)]"
            aria-hidden="true"
          />
          <span>No passwords to remember — Google handles sign-in.</span>
        </li>
        <li className="flex items-start gap-2.5">
          <span
            className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[var(--fr-text-muted)]"
            aria-hidden="true"
          />
          <span>Your browser receives a Supabase session cookie verified on every request.</span>
        </li>
        <li className="flex items-start gap-2.5">
          <span
            className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-[var(--fr-text-muted)]"
            aria-hidden="true"
          />
          <span>Row Level Security ties every row strictly to its owner.</span>
        </li>
      </ul>
    </div>
  );
}
