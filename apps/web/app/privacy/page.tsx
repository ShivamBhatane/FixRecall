import type { ReactNode } from 'react';
import Link from 'next/link';

import { LogoIcon } from '@/components/Icons';
import { ThemeToggle } from '@/components/ThemeToggle';
import { getSupportEmail, PRIVACY_POLICY_UPDATED } from '@/lib/privacy';

export const metadata = {
  title: 'Privacy Policy',
  description:
    'How FixRecall collects, uses, stores, and deletes your account data and saved fixes.',
};

const SECTION_HEADING = 'text-lg font-semibold tracking-tight text-slate-900 dark:text-white';
const BODY_TEXT = 'text-sm leading-relaxed text-slate-600 dark:text-slate-300';
const BULLET_LIST =
  'mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className={SECTION_HEADING}>{title}</h2>
      {children}
    </section>
  );
}

export default function PrivacyPage() {
  const supportEmail = getSupportEmail();

  return (
    <div className="min-h-screen">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-indigo-700 focus:shadow-lg dark:focus:bg-slate-900 dark:focus:text-indigo-300"
      >
        Skip to main content
      </a>

      <header className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 text-white dark:from-indigo-800 dark:via-violet-900 dark:to-slate-900">
        <div
          className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-white/15 blur-3xl dark:bg-indigo-400/10"
          aria-hidden="true"
        />
        <div className="relative mx-auto flex max-w-3xl flex-wrap items-center gap-3 px-4 py-5 sm:px-6">
          <Link
            href="/login"
            className="flex items-center gap-3 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
              <LogoIcon className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="text-lg font-bold leading-tight tracking-tight">FixRecall</p>
              <p className="text-xs text-indigo-100">Privacy Policy</p>
            </div>
          </Link>

          <nav aria-label="Privacy policy navigation" className="ml-auto flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-lg px-3 py-1.5 text-sm font-medium text-indigo-100 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            >
              Sign in
            </Link>
            <ThemeToggle onGradient />
          </nav>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <article className="rounded-3xl border border-slate-200/80 bg-white/80 p-6 shadow-xl shadow-slate-900/5 backdrop-blur dark:border-slate-800 dark:bg-slate-900/70 dark:shadow-black/30 sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
            FixRecall privacy policy
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Privacy Policy
          </h1>
          <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
            Last updated: {PRIVACY_POLICY_UPDATED}
          </p>

          <div className="mt-8 space-y-8">
            <Section title="Overview">
              <p className={BODY_TEXT}>
                FixRecall is a Chrome extension and web dashboard that help you save fixes you find
                while working on the web and find them again later. This policy explains what
                information FixRecall processes, why we process it, where it is stored, and how you
                can export or delete it.
              </p>
            </Section>

            <Section title="Information we collect">
              <ul className={BULLET_LIST}>
                <li>
                  <strong className="font-semibold text-slate-800 dark:text-slate-100">
                    Account information.
                  </strong>{' '}
                  When you sign in with Google, Supabase Auth shares your email address and a unique
                  account ID with FixRecall. We do not receive or store your Google password.
                  Sign-in uses Google OAuth through Supabase Auth.
                </li>
                <li>
                  <strong className="font-semibold text-slate-800 dark:text-slate-100">
                    Fixes you save.
                  </strong>{' '}
                  The title, error text, solution, note, tags, source URL, source domain, and
                  timestamps you enter or capture in the extension. We also store a generated
                  numerical embedding (a list of numbers representing the meaning of the text).
                </li>
                <li>
                  <strong className="font-semibold text-slate-800 dark:text-slate-100">
                    Search activity.
                  </strong>{' '}
                  The text of searches you run in the side panel, the IDs of the results shown, and
                  the result you clicked (if any). This is used to evaluate and improve search
                  quality.
                </li>
                <li>
                  <strong className="font-semibold text-slate-800 dark:text-slate-100">
                    Local browser data.
                  </strong>{' '}
                  The extension stores your Supabase session, a pending right-click capture, and
                  your theme choice in Chrome storage for the extension. The dashboard stores a
                  Supabase session cookie and your theme choice in local storage. The extension only
                  reads page text that you select and the page title/URL when you choose &quot;Save
                  to FixRecall&quot;.
                </li>
                <li>
                  <strong className="font-semibold text-slate-800 dark:text-slate-100">
                    Service logs.
                  </strong>{' '}
                  Our database and hosting providers (Supabase and, when deployed, Vercel) may
                  process standard technical data such as IP address, browser metadata, and request
                  timestamps to operate and secure the service.
                </li>
              </ul>
              <p className={BODY_TEXT}>
                FixRecall does not use advertising trackers, analytics scripts, or sell your data.
              </p>
            </Section>

            <Section title="How we use information">
              <ul className={BULLET_LIST}>
                <li>To sign you in and keep your session active on the extension and dashboard.</li>
                <li>To save, sync, list, edit, delete, search, and export your fixes.</li>
                <li>To generate embeddings so fixes can be found by meaning.</li>
                <li>To record search clicks and measure search quality.</li>
                <li>To rate-limit and secure API requests and prevent abuse.</li>
                <li>To delete your account and all associated data when you ask us to.</li>
              </ul>
            </Section>

            <Section title="Google Gemini and embeddings">
              <p className={BODY_TEXT}>
                FixRecall uses Google&apos;s Gemini API (the{' '}
                <code className="rounded bg-slate-100 px-1 py-0.5 text-xs dark:bg-slate-800">
                  gemini-embedding-001
                </code>{' '}
                embedding model) to turn fix text and search queries into numerical vectors. When
                you save, edit, or search for a fix, the relevant title, error, solution, note, or
                search query is sent from our server to Google&apos;s Gemini API for that purpose.
                The Gemini API key is kept only on our server and is never included in the
                extension.
              </p>
              <p className={BODY_TEXT}>
                FixRecall uses the free tier of the Gemini API. Under Google&apos;s terms for that
                tier, the content sent to the API may be used by Google to improve its products and
                models. Please do not save passwords, API keys, access tokens, or other sensitive
                secrets in your fixes or search queries.
              </p>
            </Section>

            <Section title="Storage and security">
              <p className={BODY_TEXT}>
                Your account data, fixes, embeddings, and search events are stored in a Supabase
                PostgreSQL database. Row Level Security policies tie every row to your account, and
                our API verifies your Supabase access token on every request before reading or
                writing data. Only the account-deletion endpoint uses a server-side admin key so it
                can remove your Supabase Auth account. Data is transmitted over HTTPS.
              </p>
            </Section>

            <Section title="Sharing">
              <p className={BODY_TEXT}>
                We do not sell your personal information. We share data only with service providers
                that help run FixRecall:
              </p>
              <ul className={BULLET_LIST}>
                <li>
                  <strong className="font-semibold text-slate-800 dark:text-slate-100">
                    Supabase
                  </strong>{' '}
                  for authentication, database storage, and vector search.
                </li>
                <li>
                  <strong className="font-semibold text-slate-800 dark:text-slate-100">
                    Google
                  </strong>{' '}
                  for Google sign-in and Gemini embeddings.
                </li>
                <li>
                  <strong className="font-semibold text-slate-800 dark:text-slate-100">
                    Vercel
                  </strong>{' '}
                  for hosting the dashboard and API when deployed.
                </li>
              </ul>
              <p className={BODY_TEXT}>
                We may also disclose information if required by law or to protect the service and
                its users.
              </p>
            </Section>

            <Section title="Retention and deletion">
              <p className={BODY_TEXT}>
                We keep your account information, fixes, embeddings, and search events until you
                delete your account. You can delete your account from the dashboard&apos;s Settings
                page by typing <strong className="font-semibold">DELETE</strong> to confirm.
                Deleting your account permanently removes your Supabase Auth account and cascades to
                your fixes and search events. You can download a JSON export of all your fixes first
                from the same page.
              </p>
              <p className={BODY_TEXT}>
                Browser-local data remains in Chrome until you sign out, clear extension data, or
                uninstall the extension. Signing out removes the session from extension storage.
                Uninstalling the extension removes its stored data from that browser.
              </p>
            </Section>

            <Section title="Your choices and rights">
              <ul className={BULLET_LIST}>
                <li>Export all of your saved fixes as a JSON file from Settings.</li>
                <li>Delete individual fixes in the dashboard, or delete your whole account.</li>
                <li>Sign out of the extension or dashboard at any time.</li>
                <li>
                  Contact us at{' '}
                  <a
                    href={`mailto:${supportEmail}`}
                    className="font-medium text-indigo-600 underline decoration-indigo-300 underline-offset-2 hover:text-indigo-700 dark:text-indigo-300 dark:decoration-indigo-500/60 dark:hover:text-indigo-200"
                  >
                    {supportEmail}
                  </a>{' '}
                  with questions or requests about your data.
                </li>
              </ul>
            </Section>

            <Section title="Children's privacy">
              <p className={BODY_TEXT}>
                FixRecall is intended for developers and is not directed to children under 13. We do
                not knowingly collect personal information from children.
              </p>
            </Section>

            <Section title="Changes to this policy">
              <p className={BODY_TEXT}>
                We may update this policy as the service changes. When we do, we will update the
                &quot;Last updated&quot; date on this page. Material changes will be noted on this
                page before they take effect.
              </p>
            </Section>

            <Section title="Contact">
              <p className={BODY_TEXT}>
                Questions about this policy or your data? Email{' '}
                <a
                  href={`mailto:${supportEmail}`}
                  className="font-medium text-indigo-600 underline decoration-indigo-300 underline-offset-2 hover:text-indigo-700 dark:text-indigo-300 dark:decoration-indigo-500/60 dark:hover:text-indigo-200"
                >
                  {supportEmail}
                </a>
                .
              </p>
            </Section>
          </div>

          <div className="mt-10 border-t border-slate-100 pt-6 dark:border-slate-800">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-indigo-300 dark:hover:text-indigo-200"
            >
              ← Back to sign in
            </Link>
          </div>
        </article>
      </main>
    </div>
  );
}
