'use client';

import { useEffect, useState } from 'react';

import { AlertCircleIcon, CheckCircleIcon } from '@/components/Icons';
import { createClient } from '@/lib/supabase/client';

type CheckState =
  { kind: 'checking' } | { kind: 'ok'; email: string | null } | { kind: 'error'; message: string };

/**
 * Fetches the current access token in the browser and sends it to /api/me.
 * This exercises the same Bearer-token helper every protected API route uses.
 */
export function ApiCheckCard() {
  const [state, setState] = useState<CheckState>({ kind: 'checking' });

  useEffect(() => {
    let active = true;

    async function run() {
      try {
        const supabase = createClient();
        const { data, error } = await supabase.auth.getSession();
        const token = data.session?.access_token;

        if (error || !token) {
          throw error ?? new Error('No active session token found.');
        }

        const response = await fetch('/api/me', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });

        const body: unknown = await response.json().catch(() => null);
        if (!active) return;

        if (!response.ok) {
          const message =
            body &&
            typeof body === 'object' &&
            'error' in body &&
            body.error &&
            typeof body.error === 'object' &&
            'message' in body.error &&
            typeof body.error.message === 'string'
              ? body.error.message
              : `Request failed with status ${response.status}.`;
          setState({ kind: 'error', message });
          return;
        }

        const email =
          body &&
          typeof body === 'object' &&
          'user' in body &&
          body.user &&
          typeof body.user === 'object' &&
          'email' in body.user &&
          typeof body.user.email === 'string'
            ? body.user.email
            : null;

        setState({ kind: 'ok', email });
      } catch (error) {
        if (!active) return;
        console.error('[FixRecall] API token check failed.', error);
        setState({
          kind: 'error',
          message: 'Could not verify your token with /api/me right now.',
        });
      }
    }

    void run();
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            API token helper
          </p>
          <h2 className="mt-1 text-sm font-semibold text-slate-900">Protected route check</h2>
        </div>
        {state.kind === 'ok' ? (
          <CheckCircleIcon className="h-5 w-5 shrink-0 text-emerald-500" />
        ) : state.kind === 'error' ? (
          <AlertCircleIcon className="h-5 w-5 shrink-0 text-rose-500" />
        ) : (
          <span
            className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600"
            aria-hidden="true"
          />
        )}
      </div>

      <p className="mt-3 text-xs leading-relaxed text-slate-500">
        Sends your Supabase access token to{' '}
        <code className="rounded bg-slate-100 px-1">/api/me</code> as a Bearer token. The route
        verifies it with <code className="rounded bg-slate-100 px-1">getClaims()</code> before
        returning your account.
      </p>

      <div className="mt-4 rounded-xl bg-slate-50 px-3 py-2.5 text-xs" aria-live="polite">
        {state.kind === 'checking' ? (
          <span className="text-slate-500">Checking token…</span>
        ) : state.kind === 'ok' ? (
          <span className="font-medium text-emerald-700">
            Token accepted{state.email ? ` for ${state.email}` : ''}.
          </span>
        ) : (
          <span className="font-medium text-rose-700">{state.message}</span>
        )}
      </div>
    </section>
  );
}
