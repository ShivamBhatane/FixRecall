import type { Fix } from '@fixrecall/shared';

import { AlertCircleIcon, ExternalLinkIcon, InboxIcon } from '../../../components/Icons';
import { formatSavedDate, getExcerpt, getSourceDomain } from '../../../lib/domain';

interface FixListProps {
  fixes: Fix[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

function EmptyState() {
  return (
    <div className="rounded-2xl border border-dashed border-secondary bg-card/50 px-4 py-7 text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-foreground">
        <InboxIcon className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-foreground">No fixes saved yet</h3>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-dim">
        Highlight text on any page, right-click it, and choose &quot;Save to FixRecall&quot;. Or
        fill in the form above anytime. Fixes you save are synced to your account.
      </p>
    </div>
  );
}

function LoadErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-secondary bg-secondary/40 px-4 py-6 text-center"
    >
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-foreground">
        <AlertCircleIcon className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-foreground">Could not load your fixes</h3>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-dim/90">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 inline-flex items-center justify-center rounded-lg bg-secondary px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-sm transition hover:bg-dim focus:outline-none focus-visible:ring-2 focus-visible:ring-dim focus-visible:ring-offset-2"
      >
        Retry
      </button>
    </div>
  );
}

function FixCard({ fix }: { fix: Fix }) {
  const domain = fix.sourceDomain || getSourceDomain(fix.sourceUrl);

  return (
    <article className="rounded-xl border border-secondary bg-card p-3.5 shadow-sm transition hover:border-dim hover:shadow-md">
      <h3 className="text-sm font-semibold leading-snug text-foreground">{fix.title}</h3>

      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-dim">
        {fix.sourceUrl ? (
          <a
            href={fix.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-medium text-dim hover:text-foreground hover:underline"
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
        <div className="mt-3 rounded-lg bg-secondary/40 px-2.5 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-dim">Error</p>
          <p
            className="mt-0.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground"
            title={fix.errorText}
          >
            {getExcerpt(fix.errorText, 220)}
          </p>
        </div>
      ) : null}

      {fix.solutionText ? (
        <div className="mt-2 rounded-lg bg-secondary/40 px-2.5 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-dim">Fix</p>
          <p
            className="mt-0.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground"
            title={fix.solutionText}
          >
            {getExcerpt(fix.solutionText, 260)}
          </p>
        </div>
      ) : null}

      {fix.note ? (
        <p className="mt-2 text-xs leading-relaxed text-dim/90">
          <span className="font-semibold text-dim">Note:</span> {fix.note}
        </p>
      ) : null}

      {fix.tags.length > 0 ? (
        <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Tags">
          {fix.tags.map((tag) => (
            <li
              key={tag}
              className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-foreground ring-1 ring-dim/50"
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
          <h2 id="saved-fixes-heading" className="text-sm font-semibold text-foreground">
            Saved fixes
          </h2>
          <p className="text-xs text-dim">Synced to your Google account.</p>
        </div>
        <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-foreground">
          {fixes.length}
        </span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2.5 rounded-xl border border-secondary bg-card px-4 py-5 text-xs text-dim">
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-dim border-t-foreground"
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
