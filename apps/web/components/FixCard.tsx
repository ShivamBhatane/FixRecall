'use client';

import type { Fix } from '@fixrecall/shared';

import { FixEditForm } from '@/components/FixEditForm';
import { PencilIcon, TrashIcon } from '@/components/Icons';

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
      <article className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm dark:border-indigo-500/40 dark:bg-slate-900">
        <FixEditForm fix={fix} onCancel={onCancelEdit} onSaved={onSaved} />
      </article>
    );
  }

  const titleId = `fix-title-${fix.id}`;
  const confirmId = `delete-confirm-${fix.id}`;

  return (
    <article
      aria-labelledby={titleId}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id={titleId}
            className="break-words text-base font-semibold tracking-tight text-slate-900 dark:text-white"
          >
            {fix.title}
          </h2>
          <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
            Saved {formatDate(fix.createdAt)}
            {fix.sourceDomain ? ` · ${fix.sourceDomain}` : ''}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onEdit}
            disabled={pendingDelete || deleting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <PencilIcon className="h-3.5 w-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={onRequestDelete}
            disabled={pendingDelete || deleting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-rose-800 dark:hover:bg-rose-950/40 dark:hover:text-rose-200"
          >
            <TrashIcon className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      </div>

      {fix.tags.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Tags">
          {fix.tags.map((tag) => (
            <li
              key={tag}
              className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:ring-indigo-500/20"
            >
              #{tag}
            </li>
          ))}
        </ul>
      ) : null}

      {fix.errorText ? (
        <section className="mt-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Error
          </h3>
          <p className="mt-1.5 whitespace-pre-wrap break-words rounded-xl bg-rose-50/70 p-3 font-mono text-xs leading-relaxed text-rose-900 dark:bg-rose-950/30 dark:text-rose-100">
            {fix.errorText}
          </p>
        </section>
      ) : null}

      {fix.solutionText ? (
        <section className="mt-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Solution
          </h3>
          <p className="mt-1.5 whitespace-pre-wrap break-words rounded-xl bg-emerald-50/60 p-3 text-sm leading-relaxed text-slate-800 dark:bg-emerald-950/25 dark:text-slate-100">
            {fix.solutionText}
          </p>
        </section>
      ) : null}

      {fix.note ? (
        <section className="mt-4">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Note
          </h3>
          <p className="mt-1.5 whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-3 text-sm leading-relaxed text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
            {fix.note}
          </p>
        </section>
      ) : null}

      {fix.sourceUrl ? (
        <div className="mt-4">
          <a
            href={fix.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-indigo-600 underline-offset-2 hover:text-indigo-800 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 dark:text-indigo-300 dark:hover:text-indigo-200"
          >
            Open source ↗
          </a>
        </div>
      ) : null}

      {pendingDelete ? (
        <div
          role="alertdialog"
          aria-labelledby={confirmId}
          className="mt-4 flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-900/60 dark:bg-rose-950/40 sm:flex-row sm:items-center sm:justify-between"
        >
          <p id={confirmId} className="text-sm text-rose-800 dark:text-rose-200">
            Delete &ldquo;{fix.title}&rdquo;? This cannot be undone.
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onCancelDelete}
              disabled={deleting}
              autoFocus
              className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:cursor-not-allowed disabled:opacity-60 dark:border-rose-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-rose-950/40"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirmDelete}
              disabled={deleting}
              aria-busy={deleting}
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-offset-slate-900"
            >
              {deleting ? 'Deleting…' : 'Delete fix'}
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}
