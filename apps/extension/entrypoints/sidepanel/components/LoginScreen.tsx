import { AlertCircleIcon, GoogleIcon, LogoIcon } from '../../../components/Icons';

interface LoginScreenProps {
  error: string | null;
  signingIn: boolean;
  onSignIn: () => void;
}

export function LoginScreen({ error, signingIn, onSignIn }: LoginScreenProps) {
  return (
    <main className="px-4 py-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <LogoIcon className="h-7 w-7" />
          </div>
          <h2 className="mt-3 text-base font-semibold text-slate-900">Sign in to FixRecall</h2>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
            Use your Google account to connect this extension. In Phase 2 your saved fixes still
            stay locally in Chrome until cloud sync arrives next.
          </p>
        </div>

        <ul className="mt-4 space-y-2 rounded-xl bg-slate-50 px-3 py-2.5 text-[11px] text-slate-600">
          <li className="flex items-start gap-2">
            <span
              className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500"
              aria-hidden="true"
            />
            One account across the extension and dashboard
          </li>
          <li className="flex items-start gap-2">
            <span
              className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500"
              aria-hidden="true"
            />
            No passwords stored — Google handles sign-in
          </li>
          <li className="flex items-start gap-2">
            <span
              className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500"
              aria-hidden="true"
            />
            Your session stays in this browser profile
          </li>
        </ul>

        {error ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <button
          type="button"
          onClick={onSignIn}
          disabled={signingIn}
          className="mt-4 inline-flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <GoogleIcon className="h-4.5 w-4.5" />
          {signingIn ? 'Opening Google…' : 'Continue with Google'}
        </button>

        <p className="mt-3 text-center text-[10px] leading-relaxed text-slate-400">
          Google sign-in opens in a secure Chrome window and closes when finished.
        </p>
      </section>
    </main>
  );
}
