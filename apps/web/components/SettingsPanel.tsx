'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { AlertCircleIcon, DownloadIcon, TrashIcon } from '@/components/Icons';
import { ApiClientError, deleteAccount, exportFixes } from '@/lib/dashboard/client-api';
import { createClient } from '@/lib/supabase/client';

const CONFIRMATION_WORD = 'DELETE';

interface ExportMessage {
  kind: 'success' | 'error';
  text: string;
}

export function SettingsPanel() {
  const router = useRouter();
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<ExportMessage | null>(null);
  const [confirmation, setConfirmation] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleExport() {
    setExporting(true);
    setExportMessage(null);

    try {
      const { data, filename } = await exportFixes();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      const count = data.fixes.length;
      setExportMessage({
        kind: 'success',
        text: `Downloaded ${count} ${count === 1 ? 'fix' : 'fixes'} as ${filename}.`,
      });
    } catch (error) {
      setExportMessage({
        kind: 'error',
        text:
          error instanceof ApiClientError
            ? error.message
            : 'Could not export your fixes. Please try again.',
      });
    } finally {
      setExporting(false);
    }
  }

  async function handleDeleteAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (confirmation !== CONFIRMATION_WORD) return;

    setDeleting(true);
    setDeleteError(null);

    try {
      await deleteAccount();
      try {
        await createClient().auth.signOut({ scope: 'local' });
      } catch {
        // The account is already gone; clearing the local session is best effort.
      }
      router.replace('/login?deleted=1');
      router.refresh();
    } catch (error) {
      setDeleteError(
        error instanceof ApiClientError
          ? error.message
          : 'Could not delete your account. Please try again.',
      );
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <section
        aria-labelledby="export-heading"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"
          >
            <DownloadIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1
              id="export-heading"
              className="text-base font-semibold tracking-tight text-slate-900 dark:text-white"
            >
              Export your data
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              Download every fix saved to your account as a JSON file, including titles, error text,
              solutions, notes, sources, and tags. Your data is always yours to keep.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => {
              void handleExport();
            }}
            disabled={exporting}
            aria-busy={exporting}
            className="inline-flex w-fit items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:focus-visible:ring-offset-slate-900"
          >
            <DownloadIcon className="h-4 w-4" />
            {exporting ? 'Preparing export…' : 'Download JSON export'}
          </button>
        </div>

        {exportMessage ? (
          <p
            role={exportMessage.kind === 'error' ? 'alert' : 'status'}
            className={`mt-3 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
              exportMessage.kind === 'error'
                ? 'border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
                : 'border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
            }`}
          >
            {exportMessage.text}
          </p>
        ) : null}
      </section>

      <section
        aria-labelledby="delete-account-heading"
        className="rounded-2xl border border-rose-200 bg-white p-5 shadow-sm dark:border-rose-900/60 dark:bg-slate-900 sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"
          >
            <TrashIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-500 dark:text-rose-400">
              Danger zone
            </p>
            <h2
              id="delete-account-heading"
              className="mt-0.5 text-base font-semibold tracking-tight text-slate-900 dark:text-white"
            >
              Delete account
            </h2>
            <p
              id="delete-account-description"
              className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-500 dark:text-slate-400"
            >
              Permanently delete your FixRecall account, all saved fixes, and search history. You
              will be signed out everywhere and this cannot be undone. Consider downloading an
              export first.
            </p>
          </div>
        </div>

        <form
          onSubmit={(event) => void handleDeleteAccount(event)}
          className="mt-4 space-y-3"
          noValidate
          aria-describedby="delete-account-description"
        >
          <label
            htmlFor="delete-confirmation"
            className="block text-xs font-semibold text-slate-600 dark:text-slate-300"
          >
            Type{' '}
            <span className="font-mono text-rose-700 dark:text-rose-400">{CONFIRMATION_WORD}</span>{' '}
            to confirm
          </label>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              id="delete-confirmation"
              type="text"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              disabled={deleting}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-rose-400 focus:ring-2 focus:ring-rose-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-rose-500/30 sm:w-56"
            />
            <button
              type="submit"
              disabled={confirmation !== CONFIRMATION_WORD || deleting}
              aria-busy={deleting}
              className="inline-flex w-fit shrink-0 items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-offset-slate-900"
            >
              <TrashIcon className="h-4 w-4" />
              {deleting ? 'Deleting account…' : 'Delete my account'}
            </button>
          </div>
        </form>

        {deleteError ? (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{deleteError}</span>
          </div>
        ) : null}
      </section>
    </div>
  );
}
