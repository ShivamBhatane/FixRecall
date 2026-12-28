import Link from 'next/link';
import { redirect } from 'next/navigation';

import { LoginPanel } from '@/components/LoginPanel';
import { ThemeToggle } from '@/components/ThemeToggle';
import { describeLoginError } from '@/lib/auth/errors';
import { getSafeRedirectPath } from '@/lib/auth/redirect';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

interface LoginPageProps {
  searchParams: Promise<{
    error?: string | string[];
    next?: string | string[];
    deleted?: string | string[];
  }>;
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const configured = isSupabaseConfigured();
  const nextPath = getSafeRedirectPath(first(params.next), '/dashboard');
  const errorCode = first(params.error);
  const notice =
    first(params.deleted) === '1'
      ? 'Your FixRecall account and saved data were deleted. Sign in again any time to start fresh.'
      : null;

  if (configured) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (data?.claims?.sub) {
      redirect(nextPath);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <div className="absolute right-4 top-4 z-20">
        <ThemeToggle />
      </div>
      <div
        className="pointer-events-none absolute -left-24 top-[-6rem] h-80 w-80 rounded-full bg-indigo-200/50 blur-3xl dark:bg-indigo-600/20"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -right-24 bottom-[-8rem] h-96 w-96 rounded-full bg-fuchsia-200/40 blur-3xl dark:bg-fuchsia-700/15"
        aria-hidden="true"
      />
      <div className="relative w-full max-w-5xl">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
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
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            FixRecall
          </span>
        </div>

        <div className="grid items-stretch gap-6 rounded-3xl border border-slate-200/80 bg-white/70 p-3 shadow-2xl shadow-slate-900/5 backdrop-blur dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-black/30 sm:p-4 lg:grid-cols-[1.05fr_1fr]">
          <section className="relative hidden overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 p-8 text-white dark:from-indigo-800 dark:via-violet-900 dark:to-slate-900 lg:flex lg:flex-col lg:justify-between">
            <div
              className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/15 blur-2xl"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-20 -left-10 h-64 w-64 rounded-full bg-fuchsia-400/25 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative">
              <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ring-1 ring-white/25">
                FixRecall account
              </span>
              <h2 className="mt-5 text-3xl font-bold leading-tight tracking-tight">
                Remember every fix.
                <br />
                Find it when it matters.
              </h2>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-indigo-100">
                Save the error messages and solutions you run into while working on the web, then
                search them again in plain language.
              </p>
            </div>

            <div className="relative mt-10 space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
                  <span className="text-sm font-semibold">1</span>
                </div>
                <div>
                  <p className="text-sm font-semibold">Capture in the extension</p>
                  <p className="mt-0.5 text-xs text-indigo-100">
                    Highlight an error, right-click, and save the fix.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
                  <span className="text-sm font-semibold">2</span>
                </div>
                <div>
                  <p className="text-sm font-semibold">Keep one account</p>
                  <p className="mt-0.5 text-xs text-indigo-100">
                    The same Google login works in the side panel and here.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
                  <span className="text-sm font-semibold">3</span>
                </div>
                <div>
                  <p className="text-sm font-semibold">Private by default</p>
                  <p className="mt-0.5 text-xs text-indigo-100">
                    Database rules keep every row tied to its owner.
                  </p>
                </div>
              </div>
            </div>
          </section>

          <div className="flex items-center justify-center p-2 sm:p-6">
            <LoginPanel
              configured={configured}
              initialError={describeLoginError(errorCode)}
              initialNotice={notice}
              nextPath={nextPath}
            />
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400 dark:text-slate-500">
          FixRecall dashboard ·{' '}
          <Link
            href="/privacy"
            className="rounded underline-offset-2 hover:text-slate-600 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:hover:text-slate-300"
          >
            Privacy policy
          </Link>
        </p>
      </div>
    </main>
  );
}
