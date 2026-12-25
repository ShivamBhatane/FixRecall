import type { Fix } from '@fixrecall/shared';

import { AlertCircleIcon, ExternalLinkIcon, InboxIcon } from '../../../components/Icons';
import { formatSavedDate, getExcerpt, getSourceDomain } from '../../../lib/domain';

interface FixListProps {
  fixes: Fix[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

const STEP_CLASS =
  'flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[10px] font-semibold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300';

function EmptyState() {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-4 py-6 text-center dark:border-slate-700 dark:bg-slate-900/70">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 text-indigo-500 dark:bg-indigo-500/15 dark:text-indigo-300">
        <InboxIcon className="h-5 w-5" />
      </div>
      <h3
        id="empty-fixes-heading"
        className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-100"
      >
        No fixes saved yet
      </h3>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        Capture your first fix in either of these ways:
      </p>
      <ol className="mx-auto mt-3 max-w-[19rem] space-y-2 text-left text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        <li className="flex gap-2">
          <span aria-hidden="true" className={STEP_CLASS}>
            1
          </span>
          Fill in the <span className="font-semibold">Save a fix</span> form above, then select{' '}
          <span className="font-semibold">Save fix</span>.
        </li>
        <li className="flex gap-2">
          <span aria-hidden="true" className={STEP_CLASS}>
            2
          </span>
          Or highlight text on any page, right-click, and choose{' '}
          <span className="font-semibold">Save to FixRecall</span> to prefill the form.
        </li>
      </ol>
      <p className="mx-auto mt-3 max-w-xs text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
        Saved fixes sync to your account and appear here on every device.
      </p>
    </div>
  );
}

function LoadErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-6 text-center dark:border-rose-900/60 dark:bg-rose-950/40"
    >
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 text-rose-500 dark:bg-rose-500/15 dark:text-rose-300">
        <AlertCircleIcon className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-rose-800 dark:text-rose-200">
        Could not load your fixes
      </h3>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-rose-600 dark:text-rose-300">
        {message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 inline-flex items-center justify-center rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
      >
        Retry
      </button>
    </div>
  );
}

function FixCard({ fix }: { fix: Fix }) {
  const domain = fix.sourceDomain || getSourceDomain(fix.sourceUrl);

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:border-indigo-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/40">
      <h3 className="break-words text-sm font-semibold leading-snug text-slate-900 dark:text-white">
        {fix.title}
      </h3>

      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
        {fix.sourceUrl ? (
          <a
            href={fix.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-indigo-300 dark:hover:text-indigo-200"
          >
            {domain || 'Source'}
            <ExternalLinkIcon className="h-3 w-3" />
          </a>
        ) : (
          <span>Manual entry</span>
        )}
        <span aria-hidden="true">·</span>
        <time dateTime={fix.createdAt}>{formatSavedDate(fix.createdAt)}</time>
      </div>

      {fix.errorText ? (
        <div className="mt-3 rounded-lg bg-rose-50/70 px-2.5 py-2 dark:bg-rose-950/30">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-rose-500 dark:text-rose-300">
            Error
          </p>
          <p
            className="mt-0.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-700 dark:text-slate-200"
            title={fix.errorText}
          >
            {getExcerpt(fix.errorText, 220)}
          </p>
        </div>
      ) : null}

      {fix.solutionText ? (
        <div className="mt-2 rounded-lg bg-emerald-50/70 px-2.5 py-2 dark:bg-emerald-950/25">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-300">
            Fix
          </p>
          <p
            className="mt-0.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-700 dark:text-slate-200"
            title={fix.solutionText}
          >
            {getExcerpt(fix.solutionText, 260)}
          </p>
        </div>
      ) : null}

      {fix.note ? (
        <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <span className="font-semibold text-slate-700 dark:text-slate-200">Note:</span> {fix.note}
        </p>
      ) : null}

      {fix.tags.length > 0 ? (
        <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Tags">
          {fix.tags.map((tag) => (
            <li
              key={tag}
              className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
            >
              #{tag}
            </li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

export function FixList({ fixes, loading, error, onRetry }: FixListProps) {
  return (
    <section aria-labelledby="saved-fixes-heading" className="space-y-3">
      <div className="flex items-end justify-between gap-2 px-0.5">
        <div>
          <h2
            id="saved-fixes-heading"
            className="text-sm font-semibold text-slate-900 dark:text-white"
          >
            Saved fixes
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Synced to your Google account.
          </p>
        </div>
        <span
          aria-label={`${fixes.length} saved ${fixes.length === 1 ? 'fix' : 'fixes'}`}
          className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          {fixes.length}
        </span>
      </div>

      {loading ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
        >
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600 dark:border-indigo-500/30 dark:border-t-indigo-400"
            aria-hidden="true"
          />
          Loading saved fixes…
        </div>
      ) : error ? (
        <LoadErrorState message={error} onRetry={onRetry} />
      ) : fixes.length === 0 ? (
        <EmptyState />
      ) : (
        <ul className="space-y-2.5">
          {fixes.map((fix) => (
            <li key={fix.id}>
              <FixCard fix={fix} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
