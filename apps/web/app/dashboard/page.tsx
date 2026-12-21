import { redirect } from 'next/navigation';

import { ApiCheckCard } from '@/components/ApiCheckCard';
import { CloudIcon, DatabaseIcon, LogoIcon, ShieldIcon, SparkleIcon } from '@/components/Icons';
import { SignOutButton } from '@/components/SignOutButton';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Dashboard' };

const STATUS_CARDS = [
  {
    icon: ShieldIcon,
    eyebrow: 'Authentication',
    title: 'Google via Supabase Auth',
    body: 'The side panel and dashboard use the same Google account. Sessions are stored in cookies and verified on the server.',
    badge: 'Active',
    badgeClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    iconClass: 'bg-emerald-50 text-emerald-600',
  },
  {
    icon: DatabaseIcon,
    eyebrow: 'Database',
    title: 'Postgres + pgvector + RLS',
    body: 'Migrations create fixes and search_events, an HNSW vector index, a full-text index, and row policies for each owner.',
    badge: 'SQL ready',
    badgeClass: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
    iconClass: 'bg-indigo-50 text-indigo-600',
  },
  {
    icon: CloudIcon,
    eyebrow: 'Next up',
    title: 'Cloud sync in Phase 3',
    body: 'Saving fixes to the cloud, listing them across browsers, and generating Gemini embeddings arrive in the next phase.',
    badge: 'Phase 3',
    badgeClass: 'bg-slate-100 text-slate-600 ring-slate-200',
    iconClass: 'bg-slate-100 text-slate-600',
  },
] as const;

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
  const initial = email.slice(0, 1).toUpperCase();

  return (
    <div className="min-h-screen">
      <header className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white">
        <div
          className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-white/15 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/4 h-56 w-56 rounded-full bg-fuchsia-300/20 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative mx-auto flex max-w-5xl items-center gap-3 px-4 py-5 sm:px-6">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
            <LogoIcon className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="text-lg font-bold leading-tight tracking-tight">FixRecall</p>
            <p className="text-xs text-indigo-100">Dashboard</p>
          </div>
          <span className="ml-auto shrink-0 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ring-1 ring-white/25">
            Phase 2 · Account
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-base font-bold text-white shadow-sm">
              {initial}
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Signed in as
              </p>
              <p className="truncate text-base font-semibold text-slate-900">{email}</p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400">
                User ID {userId.slice(0, 8)}…{userId.slice(-4)}
              </p>
            </div>
          </div>
          <SignOutButton />
        </section>

        <section className="relative overflow-hidden rounded-2xl border border-indigo-100 bg-white p-6 shadow-sm sm:p-8">
          <div
            className="pointer-events-none absolute -right-10 -top-12 h-44 w-44 rounded-full bg-indigo-50"
            aria-hidden="true"
          />
          <div className="relative max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-indigo-700 ring-1 ring-indigo-100">
              <SparkleIcon className="h-3.5 w-3.5" />
              You&apos;re in
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Your account is connected.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Sign-in works end to end: Google returns to the dashboard, Supabase creates the
              session, and the server verifies your token before rendering this page. The signed-in
              email in the extension side panel should match the email shown above.
            </p>
            <div className="mt-5 flex flex-wrap gap-2 text-xs">
              <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 font-medium text-slate-600">
                1 · Create two test Google accounts
              </span>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 font-medium text-slate-600">
                2 · Run the SQL migrations
              </span>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 font-medium text-slate-600">
                3 · Run the RLS isolation test
              </span>
            </div>
          </div>
        </section>

        <div className="grid gap-4 md:grid-cols-3">
          {STATUS_CARDS.map((card) => (
            <section
              key={card.eyebrow}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.iconClass}`}
                >
                  <card.icon className="h-5 w-5" />
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ${card.badgeClass}`}
                >
                  {card.badge}
                </span>
              </div>
              <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {card.eyebrow}
              </p>
              <h2 className="mt-1 text-sm font-semibold text-slate-900">{card.title}</h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">{card.body}</p>
            </section>
          ))}
        </div>

        <ApiCheckCard />

        <footer className="pb-4 text-center text-xs text-slate-400">
          FixRecall dashboard · fixes remain in Chrome local storage until Phase 3
        </footer>
      </main>
    </div>
  );
}
