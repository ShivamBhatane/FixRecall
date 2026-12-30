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
        className="rounded-xl border border-[var(--fr-border)] bg-[var(--fr-card)] p-5 shadow-[var(--fr-shadow-card)] sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--fr-border)] bg-[var(--fr-raised)] text-[var(--fr-text-secondary)]"
          >
            <DownloadIcon className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h1
              id="export-heading"
              className="text-base font-semibold tracking-[-0.01em] text-[var(--fr-text)]"
            >
              Export your data
            </h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--fr-text-secondary)]">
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
            className="inline-flex h-9 w-fit items-center gap-2 rounded-lg bg-[var(--fr-primary-bg)] px-4 text-[13px] font-medium text-[var(--fr-primary-fg)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[var(--fr-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fr-card)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <DownloadIcon className="h-4 w-4" />
            {exporting ? 'Preparing export…' : 'Download JSON export'}
          </button>
        </div>

        {exportMessage ? (
          <p
            role={exportMessage.kind === 'error' ? 'alert' : 'status'}
            className={`mt-3 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
              exportMessage.kind === 'error'
                ? 'border-[var(--fr-danger-border)] bg-[var(--fr-danger-soft)] text-[var(--fr-danger-ink)]'
                : 'border-[var(--fr-success-border)] bg-[var(--fr-success-soft)] text-[var(--fr-success-ink)]'
            }`}
          >
            {exportMessage.text}
          </p>
        ) : null}
      </section>

      <section
        aria-labelledby="delete-account-heading"
        className="rounded-xl border border-[var(--fr-danger-border)] bg-[var(--fr-card)] p-5 shadow-[var(--fr-shadow-card)] sm:p-6"
      >
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--fr-danger-border)] bg-[var(--fr-danger-soft)] text-[var(--fr-danger-ink)]"
          >
            <TrashIcon className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--fr-danger-ink)]">Danger zone</p>
            <h2
              id="delete-account-heading"
              className="mt-0.5 text-base font-semibold tracking-[-0.01em] text-[var(--fr-text)]"
            >
              Delete account
            </h2>
            <p
              id="delete-account-description"
              className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--fr-text-secondary)]"
            >
              Permanently delete your FixRecall account, all saved fixes, and search history. You
              will be signed out everywhere and this cannot be undone. Consider downloading an
              export first.
            </p>
          </div>
        </div>

        <form
          onSubmit={(event) => void handleDeleteAccount(event)}
          className="mt-4 space-y-2.5"
          noValidate
          aria-describedby="delete-account-description"
        >
          <label
            htmlFor="delete-confirmation"
            className="block text-xs font-medium text-[var(--fr-text-secondary)]"
          >
            Type <span className="font-mono text-[var(--fr-danger-ink)]">{CONFIRMATION_WORD}</span>{' '}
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
              className="h-9 w-full rounded-lg border border-[var(--fr-border-strong)] bg-[var(--fr-page)] px-3 font-mono text-[13px] text-[var(--fr-text)] outline-none transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] placeholder:text-[var(--fr-text-muted)] focus:border-[var(--fr-danger)] focus:ring-2 focus:ring-[var(--fr-danger-soft)] disabled:cursor-not-allowed disabled:opacity-50 sm:w-56"
            />
            <button
              type="submit"
              disabled={confirmation !== CONFIRMATION_WORD || deleting}
              aria-busy={deleting}
              className="inline-flex h-9 w-fit shrink-0 items-center gap-2 rounded-lg bg-[var(--fr-danger)] px-4 text-[13px] font-medium text-white transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[var(--fr-danger-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-danger)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fr-card)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <TrashIcon className="h-4 w-4" />
              {deleting ? 'Deleting account…' : 'Delete my account'}
            </button>
          </div>
        </form>

        {deleteError ? (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2.5 rounded-lg border border-[var(--fr-danger-border)] bg-[var(--fr-danger-soft)] px-3.5 py-3 text-xs leading-relaxed text-[var(--fr-danger-ink)]"
          >
            <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{deleteError}</span>
          </div>
        ) : null}
      </section>
    </div>
  );
}
