'use client';

import { useState } from 'react';

import { AlertCircleIcon, CheckCircleIcon, GoogleIcon } from '@/components/Icons';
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
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/30 sm:p-8">
      <div className="flex flex-col items-center text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/20">
          <span className="sr-only">FixRecall</span>
          <svg viewBox="0 0 24 24" fill="none" className="h-7 w-7" aria-hidden="true">
            <path
              d="M7 4.75h7.25a2.5 2.5 0 0 1 2.5 2.5v11.5L12 15.6l-4.75 3.15V4.75Z"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="m9.25 10.25 1.85 1.85 3.65-3.85"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Sign in to FixRecall
        </h1>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          Use the same Google account as the extension. One account keeps your fixes connected
          across the side panel and dashboard.
        </p>
      </div>

      {!configured ? (
        <div
          role="alert"
          className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <p className="font-semibold">Supabase is not configured yet</p>
          <p className="mt-1">
            Copy{' '}
            <code className="rounded bg-amber-100 px-1 py-0.5 dark:bg-amber-900/50">
              apps/web/.env.example
            </code>{' '}
            to{' '}
            <code className="rounded bg-amber-100 px-1 py-0.5 dark:bg-amber-900/50">
              apps/web/.env.local
            </code>{' '}
            and fill in{' '}
            <code className="rounded bg-amber-100 px-1 py-0.5 dark:bg-amber-900/50">
              NEXT_PUBLIC_SUPABASE_URL
            </code>{' '}
            and{' '}
            <code className="rounded bg-amber-100 px-1 py-0.5 dark:bg-amber-900/50">
              NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
            </code>
            , then restart the dashboard.
          </p>
        </div>
      ) : null}

      {initialNotice ? (
        <div
          role="status"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs leading-relaxed text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{initialNotice}</span>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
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
        className="mt-6 inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:focus-visible:ring-offset-slate-900"
      >
        <GoogleIcon className="h-4.5 w-4.5" />
        {pending ? 'Opening Google…' : 'Continue with Google'}
      </button>

      <ul className="mt-6 space-y-2.5 border-t border-slate-100 pt-5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <li className="flex items-start gap-2.5">
          <span
            className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500"
            aria-hidden="true"
          />
          No passwords to remember — Google handles sign-in.
        </li>
        <li className="flex items-start gap-2.5">
          <span
            className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500"
            aria-hidden="true"
          />
          Your browser receives a Supabase session cookie; the server verifies it on every request.
        </li>
        <li className="flex items-start gap-2.5">
          <span
            className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500"
            aria-hidden="true"
          />
          Row Level Security means each account can only read its own rows.
        </li>
      </ul>
    </div>
  );
}
