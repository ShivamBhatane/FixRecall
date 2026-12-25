import { AlertCircleIcon, GoogleIcon, LogoIcon } from '../../../components/Icons';

interface LoginScreenProps {
  error: string | null;
  signingIn: boolean;
  onSignIn: () => void;
}

export function LoginScreen({ error, signingIn, onSignIn }: LoginScreenProps) {
  return (
    <main className="px-4 py-6">
      <section className="rounded-2xl border border-secondary bg-card p-5 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-foreground">
            <LogoIcon className="h-7 w-7" />
          </div>
          <h2 className="mt-3 text-base font-semibold text-foreground">Sign in to FixRecall</h2>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-dim">
            Use your Google account to connect this extension. Your saved fixes sync to your account
            and appear wherever you sign in.
          </p>
        </div>

        <ul className="mt-4 space-y-2 rounded-xl bg-secondary px-3 py-2.5 text-[11px] text-dim">
          <li className="flex items-start gap-2">
            <span
              className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-secondary"
              aria-hidden="true"
            />
            One account across the extension and dashboard
          </li>
          <li className="flex items-start gap-2">
            <span
              className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-secondary"
              aria-hidden="true"
            />
            No passwords stored — Google handles sign-in
          </li>
          <li className="flex items-start gap-2">
            <span
              className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-secondary"
              aria-hidden="true"
            />
            Saved fixes stay private to your account
          </li>
        </ul>

        {error ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-secondary bg-secondary/40 px-3 py-2 text-xs text-foreground"
          >
            <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-dim" />
            <span>{error}</span>
          </div>
        ) : null}

        <button
          type="button"
          onClick={onSignIn}
          disabled={signingIn}
          className="mt-4 inline-flex w-full items-center justify-center gap-2.5 rounded-lg border border-secondary bg-card px-3 py-2.5 text-sm font-semibold text-dim shadow-sm transition hover:bg-secondary hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-dim focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <GoogleIcon className="h-4.5 w-4.5" />
          {signingIn ? 'Opening Google…' : 'Continue with Google'}
        </button>

        <p className="mt-3 text-center text-[10px] leading-relaxed text-dim">
          Google sign-in opens in a secure Chrome window and closes when finished.
        </p>
      </section>
    </main>
  );
}
