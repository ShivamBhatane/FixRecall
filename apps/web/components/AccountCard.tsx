import { SignOutButton } from '@/components/SignOutButton';

interface AccountCardProps {
  email: string;
  userId: string;
}

export function AccountCard({ email, userId }: AccountCardProps) {
  const initial = email.slice(0, 1).toUpperCase();

  return (
    <section
      aria-label="Signed-in account"
      className="flex flex-col gap-3 rounded-xl border border-[var(--fr-border)] bg-[var(--fr-card)] px-4 py-3 shadow-[var(--fr-shadow-card)] sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--fr-border)] bg-[var(--fr-raised)] text-[13px] font-semibold text-[var(--fr-text)]"
        >
          {initial}
        </span>
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <span className="text-[13px] text-[var(--fr-text-muted)]">Signed in as</span>
          <p className="truncate text-sm font-semibold text-[var(--fr-text)]">{email}</p>
          <p className="truncate font-mono text-xs tabular-nums text-[var(--fr-text-muted)]">
            Account ID {userId.slice(0, 8)}…{userId.slice(-4)}
          </p>
        </div>
      </div>
      <SignOutButton />
    </section>
  );
}
