import type { Fix } from '@fixrecall/shared';

import { AlertCircleIcon, CheckIcon, ExternalLinkIcon, InboxIcon } from '../../../components/Icons';
import { formatSavedDate, getExcerpt, getSourceDomain } from '../../../lib/domain';

interface FixListProps {
  fixes: Fix[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

const STEP_CLASS =
  'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--fr-border)] bg-[var(--fr-raised)] font-mono text-[11px] font-medium tabular-nums text-[var(--fr-text)]';

function EmptyState() {
  return (
    <div className="rounded-xl border border-dashed border-[var(--fr-border-strong)] bg-[var(--fr-card)] px-4 py-6 text-center shadow-[var(--fr-shadow-card)]">
      <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--fr-border)] bg-[var(--fr-raised)] text-[var(--fr-text-secondary)]">
        <InboxIcon className="h-4 w-4" />
      </div>
      <h3 id="empty-fixes-heading" className="mt-3 text-sm font-medium text-[var(--fr-text)]">
        No fixes saved yet
      </h3>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-[var(--fr-text-secondary)]">
        Capture your first fix in either of these ways:
      </p>
      <ol className="mx-auto mt-3 max-w-[19rem] space-y-2 text-left text-xs leading-relaxed text-[var(--fr-text-secondary)]">
        <li className="flex items-start gap-2">
          <span aria-hidden="true" className={STEP_CLASS}>
            1
          </span>
          <span>
            Fill in the <span className="font-medium text-[var(--fr-text)]">Save a fix</span> form
            above, then select <span className="font-medium text-[var(--fr-text)]">Save fix</span>.
          </span>
        </li>
        <li className="flex items-start gap-2">
          <span aria-hidden="true" className={STEP_CLASS}>
            2
          </span>
          <span>
            Or highlight text on any page, right-click, and choose{' '}
            <span className="font-medium text-[var(--fr-text)]">Save to FixRecall</span> to prefill
            the form.
          </span>
        </li>
      </ol>
      <p className="mx-auto mt-3 max-w-xs text-[11px] leading-relaxed text-[var(--fr-text-muted)]">
        Saved fixes sync to your account and appear here on every device.
      </p>
    </div>
  );
}

function LoadErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-[var(--fr-danger-border)] bg-[var(--fr-danger-soft)] px-4 py-6 text-center"
    >
      <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--fr-danger-border)] bg-[var(--fr-card)] text-[var(--fr-danger-ink)]">
        <AlertCircleIcon className="h-4 w-4" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[var(--fr-danger-ink)]">
        Could not load your fixes
      </h3>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-[var(--fr-danger-ink)] opacity-90">
        {message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 inline-flex h-8 items-center justify-center rounded-lg bg-[var(--fr-danger)] px-3.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-[var(--fr-danger-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-danger)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fr-card)]"
      >
        Retry
      </button>
    </div>
  );
}

function FixCard({ fix }: { fix: Fix }) {
  const domain = fix.sourceDomain || getSourceDomain(fix.sourceUrl);

  return (
    <article className="rounded-xl border border-[var(--fr-border)] bg-[var(--fr-card)] p-3.5 shadow-[var(--fr-shadow-card)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--fr-border-strong)]">
      <h3 className="break-words text-[13.5px] font-semibold leading-snug text-[var(--fr-text)]">
        {fix.title}
      </h3>

      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] tabular-nums text-[var(--fr-text-muted)]">
        {fix.sourceUrl ? (
          <a
            href={fix.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-mono font-medium text-[var(--fr-accent-ink)] transition-colors duration-150 hover:text-[var(--fr-accent)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)]"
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
        <div className="mt-3 rounded-lg border border-[var(--fr-border)] border-l-2 border-l-[var(--fr-danger)] bg-[var(--fr-code)] px-2.5 py-2">
          <p className="text-[11px] font-medium text-[var(--fr-danger-ink)]">Error</p>
          <p
            className="mt-0.5 whitespace-pre-wrap break-words font-mono text-xs leading-relaxed text-[var(--fr-text)]"
            title={fix.errorText}
          >
            {getExcerpt(fix.errorText, 220)}
          </p>
        </div>
      ) : null}

      {fix.solutionText ? (
        <div className="mt-2 rounded-lg border border-[var(--fr-border)] border-l-2 border-l-[var(--fr-success)] bg-[var(--fr-raised)] px-2.5 py-2">
          <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--fr-success-ink)]">
            <CheckIcon className="h-3 w-3" />
            Fix
          </p>
          <p
            className="mt-0.5 whitespace-pre-wrap break-words text-xs leading-relaxed text-[var(--fr-text)]"
            title={fix.solutionText}
          >
            {getExcerpt(fix.solutionText, 260)}
          </p>
        </div>
      ) : null}

      {fix.note ? (
        <p className="mt-2 text-xs leading-relaxed text-[var(--fr-text-secondary)]">
          <span className="font-medium text-[var(--fr-text-muted)]">Note:</span> {fix.note}
        </p>
      ) : null}

      {fix.tags.length > 0 ? (
        <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Tags">
          {fix.tags.map((tag) => (
            <li
              key={tag}
              className="rounded-md border border-[var(--fr-border)] bg-[var(--fr-raised)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--fr-text-secondary)]"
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
          <h2 id="saved-fixes-heading" className="text-sm font-semibold text-[var(--fr-text)]">
            Saved fixes
          </h2>
          <p className="text-xs text-[var(--fr-text-muted)]">Synced to your Google account</p>
        </div>
        <span
          aria-label={`${fixes.length} saved ${fixes.length === 1 ? 'fix' : 'fixes'}`}
          className="font-mono text-xs font-medium tabular-nums text-[var(--fr-text-muted)]"
        >
          {fixes.length}
        </span>
      </div>

      {loading ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-center gap-2.5 rounded-lg border border-[var(--fr-border)] bg-[var(--fr-card)] px-4 py-5 text-xs text-[var(--fr-text-muted)]"
        >
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--fr-border-strong)] border-t-[var(--fr-accent)]"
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
