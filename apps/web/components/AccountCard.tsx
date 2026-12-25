import { SignOutButton } from '@/components/SignOutButton';

interface AccountCardProps {
  email: string;
  userId: string;
}

export function AccountCard({ email, userId }: AccountCardProps) {
  const initial = email.slice(0, 1).toUpperCase();

  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-secondary bg-card p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="flex min-w-0 items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-secondary text-foreground text-base font-bold shadow-sm">
          {initial}
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-dim">
            Signed in as
          </p>
          <p className="truncate text-base font-semibold text-foreground">{email}</p>
          <p className="mt-0.5 truncate font-mono text-[11px] text-dim">
            User ID {userId.slice(0, 8)}…{userId.slice(-4)}
          </p>
        </div>
      </div>
      <SignOutButton />
    </section>
  );
}
