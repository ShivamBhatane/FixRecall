import Link from 'next/link';
import { redirect } from 'next/navigation';

import { LogoIcon } from '@/components/Icons';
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
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-[var(--fr-page)] px-4 py-12">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-[980px]">
        <div className="grid overflow-hidden rounded-[14px] border border-[var(--fr-border)] bg-[var(--fr-card)] shadow-[var(--fr-shadow-elevated)] lg:grid-cols-[1.08fr_1fr]">
          <section className="hidden flex-col justify-between gap-7 border-r border-[var(--fr-border)] bg-[#141415] p-9 text-[#ededed] dark:bg-[#0f0f10] lg:flex">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-[7px] bg-[#ededed] text-[#141415]">
                  <LogoIcon className="h-4 w-4" />
                </span>
                <span className="text-[15px] font-semibold tracking-[-0.01em]">FixRecall</span>
              </div>

              <h2 className="mt-7 text-[28px] font-medium leading-[1.15] tracking-[-0.025em] text-[#ededed]">
                Remember every fix.
                <br />
                Find it when it matters.
              </h2>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#a1a1a6]">
                Save the error messages and solutions you find while debugging, then recall them
                later in plain language.
              </p>
            </div>

            <div className="space-y-2.5 rounded-[10px] border border-white/10 bg-[#19191b] p-3.5">
              <div className="flex items-center justify-between font-mono text-xs text-[#85858b]">
                <span>pgvector operator missing</span>
                <span>#postgres</span>
              </div>
              <div className="rounded-md border border-white/10 border-l-2 border-l-[#e5484d] bg-[#131315] px-2.5 py-2 font-mono text-xs leading-relaxed text-[#a1a1a6]">
                ERROR: operator does not exist: vector &lt;=&gt; vector
              </div>
              <div className="border-l-2 border-[#4cc38a] py-0.5 pl-2.5 text-xs leading-relaxed text-[#ededed]">
                Qualify operator(extensions.&lt;=&gt;) when search_path is empty.
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 border-t border-white/10 pt-4 text-xs">
              <div>
                <p className="font-mono text-[11px] tabular-nums text-[#60a5fa]">01</p>
                <p className="mt-1 font-medium text-[#ededed]">Right-click capture</p>
              </div>
              <div>
                <p className="font-mono text-[11px] tabular-nums text-[#60a5fa]">02</p>
                <p className="mt-1 font-medium text-[#ededed]">Meaning search</p>
              </div>
              <div>
                <p className="font-mono text-[11px] tabular-nums text-[#60a5fa]">03</p>
                <p className="mt-1 font-medium text-[#ededed]">Private RLS rows</p>
              </div>
            </div>
          </section>

          <LoginPanel
            configured={configured}
            initialError={describeLoginError(errorCode)}
            initialNotice={notice}
            nextPath={nextPath}
          />
        </div>

        <p className="mt-6 text-center text-xs text-[var(--fr-text-muted)]">
          FixRecall dashboard ·{' '}
          <Link
            href="/privacy"
            className="rounded underline-offset-2 transition-colors duration-150 hover:text-[var(--fr-text)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)]"
          >
            Privacy policy
          </Link>
        </p>
      </div>
    </main>
  );
}
