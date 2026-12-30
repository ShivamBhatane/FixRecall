'use client';

import type { Fix } from '@fixrecall/shared';

import { FixEditForm } from '@/components/FixEditForm';
import { CheckIcon, ExternalLinkIcon, PencilIcon, TrashIcon } from '@/components/Icons';

interface FixCardProps {
  fix: Fix;
  editing: boolean;
  pendingDelete: boolean;
  deleting: boolean;
  onEdit(): void;
  onCancelEdit(): void;
  onSaved(fix: Fix): void;
  onRequestDelete(): void;
  onCancelDelete(): void;
  onConfirmDelete(): void;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function FixCard({
  fix,
  editing,
  pendingDelete,
  deleting,
  onEdit,
  onCancelEdit,
  onSaved,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: FixCardProps) {
  if (editing) {
    return (
      <article className="rounded-xl border border-[var(--fr-accent)] bg-[var(--fr-card)] p-5 shadow-[var(--fr-shadow-card)]">
        <FixEditForm fix={fix} onCancel={onCancelEdit} onSaved={onSaved} />
      </article>
    );
  }

  const titleId = `fix-title-${fix.id}`;
  const confirmId = `delete-confirm-${fix.id}`;

  return (
    <article
      aria-labelledby={titleId}
      className="rounded-xl border border-[var(--fr-border)] bg-[var(--fr-card)] p-5 shadow-[var(--fr-shadow-card)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id={titleId}
            className="break-words text-[15px] font-semibold leading-snug tracking-[-0.01em] text-[var(--fr-text)]"
          >
            {fix.title}
          </h2>
          <p className="mt-1 text-xs tabular-nums text-[var(--fr-text-muted)]">
            Saved {formatDate(fix.createdAt)}
            {fix.sourceDomain ? (
              <>
                <span aria-hidden="true"> · </span>
                <span className="font-mono">{fix.sourceDomain}</span>
              </>
            ) : null}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onEdit}
            disabled={pendingDelete || deleting}
            className="inline-flex h-[30px] items-center gap-1.5 rounded-[7px] border border-[var(--fr-border)] bg-[var(--fr-card)] px-2.5 text-xs font-medium text-[var(--fr-text-secondary)] shadow-[var(--fr-shadow-card)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--fr-border-strong)] hover:bg-[var(--fr-raised)] hover:text-[var(--fr-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <PencilIcon className="h-3.5 w-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={onRequestDelete}
            disabled={pendingDelete || deleting}
            className="inline-flex h-[30px] items-center gap-1.5 rounded-[7px] border border-[var(--fr-border)] bg-[var(--fr-card)] px-2.5 text-xs font-medium text-[var(--fr-text-secondary)] shadow-[var(--fr-shadow-card)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--fr-danger-border)] hover:bg-[var(--fr-danger-soft)] hover:text-[var(--fr-danger-ink)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-danger)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <TrashIcon className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      </div>

      {fix.errorText || fix.solutionText ? (
        <div className="mt-3.5 space-y-2.5">
          {fix.errorText ? (
            <section className="rounded-lg border border-[var(--fr-border)] border-l-2 border-l-[var(--fr-danger)] bg-[var(--fr-code)] px-3 py-2.5">
              <h3 className="text-xs font-medium text-[var(--fr-danger-ink)]">Error</h3>
              <p className="mt-1 whitespace-pre-wrap break-words font-mono text-[12.5px] leading-relaxed text-[var(--fr-text)]">
                {fix.errorText}
              </p>
            </section>
          ) : null}

          {fix.solutionText ? (
            <section className="rounded-lg border border-[var(--fr-border)] border-l-2 border-l-[var(--fr-success)] bg-[var(--fr-raised)] px-3 py-2.5">
              <h3 className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fr-success-ink)]">
                <CheckIcon className="h-3.5 w-3.5" />
                Solution
              </h3>
              <p className="mt-1 whitespace-pre-wrap break-words text-[13.5px] leading-relaxed text-[var(--fr-text)]">
                {fix.solutionText}
              </p>
            </section>
          ) : null}
        </div>
      ) : null}

      {fix.note ? (
        <p className="mt-3 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-[var(--fr-text-secondary)]">
          <span className="font-medium text-[var(--fr-text-muted)]">Note:</span> {fix.note}
        </p>
      ) : null}

      {fix.tags.length > 0 || fix.sourceUrl ? (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--fr-border)] pt-3">
          {fix.tags.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
              {fix.tags.map((tag) => (
                <li
                  key={tag}
                  className="rounded-md border border-[var(--fr-border)] bg-[var(--fr-raised)] px-2 py-0.5 font-mono text-[11.5px] text-[var(--fr-text-secondary)]"
                >
                  #{tag}
                </li>
              ))}
            </ul>
          ) : (
            <span />
          )}

          {fix.sourceUrl ? (
            <a
              href={fix.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--fr-accent-ink)] underline-offset-2 transition-colors duration-150 hover:text-[var(--fr-accent)] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)]"
            >
              Open source
              <ExternalLinkIcon className="h-3.5 w-3.5" />
            </a>
          ) : null}
        </div>
      ) : null}

      {pendingDelete ? (
        <div
          role="alertdialog"
          aria-labelledby={confirmId}
          className="mt-4 flex flex-col gap-3 rounded-lg border border-[var(--fr-danger-border)] bg-[var(--fr-danger-soft)] p-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <p id={confirmId} className="text-[13px] text-[var(--fr-danger-ink)]">
            Delete &ldquo;{fix.title}&rdquo;? This cannot be undone.
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onCancelDelete}
              disabled={deleting}
              autoFocus
              className="inline-flex h-8 items-center rounded-lg border border-[var(--fr-border-strong)] bg-[var(--fr-card)] px-3 text-xs font-medium text-[var(--fr-text-secondary)] transition-colors duration-150 hover:bg-[var(--fr-raised)] hover:text-[var(--fr-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirmDelete}
              disabled={deleting}
              aria-busy={deleting}
              className="inline-flex h-8 items-center rounded-lg bg-[var(--fr-danger)] px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-[var(--fr-danger-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-danger)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fr-card)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {deleting ? 'Deleting…' : 'Delete fix'}
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}
