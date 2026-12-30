import { AlertCircleIcon, GoogleIcon, LogoIcon } from '../../../components/Icons';

interface LoginScreenProps {
  error: string | null;
  signingIn: boolean;
  onSignIn: () => void;
}

export function LoginScreen({ error, signingIn, onSignIn }: LoginScreenProps) {
  return (
    <main id="main-content" className="px-4 py-6">
      <section className="rounded-xl border border-[var(--fr-border)] bg-[var(--fr-card)] p-5 shadow-[var(--fr-shadow-card)]">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--fr-border)] bg-[var(--fr-raised)] text-[var(--fr-text)]">
            <LogoIcon className="h-5 w-5" />
          </div>
          <h2 className="mt-3 text-base font-medium tracking-[-0.01em] text-[var(--fr-text)]">
            Sign in to FixRecall
          </h2>
          <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[var(--fr-text-secondary)]">
            Use your Google account to connect this extension. Your saved fixes sync to your account
            and appear wherever you sign in.
          </p>
        </div>

        <ul className="mt-4 space-y-2 rounded-lg border border-[var(--fr-border)] bg-[var(--fr-raised)] px-3 py-2.5 text-xs leading-snug text-[var(--fr-text-secondary)]">
          <li className="flex items-start gap-2">
            <span
              className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-[var(--fr-text-muted)]"
              aria-hidden="true"
            />
            <span>One account across the extension and dashboard</span>
          </li>
          <li className="flex items-start gap-2">
            <span
              className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-[var(--fr-text-muted)]"
              aria-hidden="true"
            />
            <span>No passwords stored — Google handles sign-in</span>
          </li>
          <li className="flex items-start gap-2">
            <span
              className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-[var(--fr-text-muted)]"
              aria-hidden="true"
            />
            <span>Saved fixes stay private to your account</span>
          </li>
        </ul>

        {error ? (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-[var(--fr-danger-border)] bg-[var(--fr-danger-soft)] px-3 py-2 text-xs text-[var(--fr-danger-ink)]"
          >
            <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <button
          type="button"
          onClick={onSignIn}
          disabled={signingIn}
          aria-busy={signingIn}
          className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[var(--fr-border-strong)] bg-[var(--fr-card)] px-3 text-[13px] font-medium text-[var(--fr-text)] shadow-[var(--fr-shadow-card)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[var(--fr-raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fr-card)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <GoogleIcon className="h-4 w-4" />
          {signingIn ? 'Opening Google…' : 'Continue with Google'}
        </button>

        <p className="mt-3 text-center text-[11px] leading-relaxed text-[var(--fr-text-muted)]">
          Google sign-in opens in a Chrome window and closes when finished.
        </p>
      </section>
    </main>
  );
}
