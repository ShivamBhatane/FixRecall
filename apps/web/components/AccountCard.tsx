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
      className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between sm:p-6"
    >
      <div className="flex min-w-0 items-center gap-4">
        <span
          aria-hidden="true"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-base font-bold text-white shadow-sm"
        >
          {initial}
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Signed in as
          </p>
          <p className="truncate text-base font-semibold text-slate-900 dark:text-white">{email}</p>
          <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400 dark:text-slate-500">
            Account ID {userId.slice(0, 8)}…{userId.slice(-4)}
          </p>
        </div>
      </div>
      <SignOutButton />
    </section>
  );
}
