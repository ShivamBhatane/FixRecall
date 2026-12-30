'use client';

import { useState, type FormEvent } from 'react';

import { MAX_TAG_LENGTH, MAX_TAGS, type Fix, type FixPatch } from '@fixrecall/shared';

import { ApiClientError, updateFix } from '@/lib/dashboard/client-api';
import { parseTagInput } from '@/lib/fixes/filter';

interface FixEditFormProps {
  fix: Fix;
  onCancel(): void;
  onSaved(fix: Fix): void;
}

const inputClass =
  'w-full rounded-lg border border-[var(--fr-border-strong)] bg-[var(--fr-page)] px-3 py-2 text-sm text-[var(--fr-text)] outline-none transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] placeholder:text-[var(--fr-text-muted)] focus:border-[var(--fr-accent)] focus:ring-2 focus:ring-[var(--fr-accent-soft)]';
const labelClass = 'block text-xs font-medium text-[var(--fr-text-secondary)]';
const hintClass = 'text-[11.5px] text-[var(--fr-text-muted)]';

function describeError(error: unknown): { message: string; details: string[] } {
  if (error instanceof ApiClientError) {
    return {
      message: error.message,
      details: error.details.map((detail) => `${detail.path}: ${detail.message}`),
    };
  }
  return { message: 'Could not save the fix. Please try again.', details: [] };
}

export function FixEditForm({ fix, onCancel, onSaved }: FixEditFormProps) {
  const [title, setTitle] = useState(fix.title);
  const [errorText, setErrorText] = useState(fix.errorText);
  const [solutionText, setSolutionText] = useState(fix.solutionText);
  const [note, setNote] = useState(fix.note);
  const [sourceUrl, setSourceUrl] = useState(fix.sourceUrl);
  const [tagsInput, setTagsInput] = useState(fix.tags.join(', '));
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorDetails, setErrorDetails] = useState<string[]>([]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setErrorMessage(null);
    setErrorDetails([]);

    const patch: FixPatch = {
      title,
      errorText,
      solutionText,
      note,
      sourceUrl,
      tags: parseTagInput(tagsInput),
    };

    try {
      const updated = await updateFix(fix.id, patch);
      onSaved(updated);
    } catch (error) {
      const described = describeError(error);
      setErrorMessage(described.message);
      setErrorDetails(described.details);
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      className="space-y-4"
      noValidate
      aria-label={`Edit ${fix.title}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--fr-text)]">
          Edit fix
        </h2>
        <span className="text-xs text-[var(--fr-text-muted)]">
          Changes are saved to your account
        </span>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-lg border border-[var(--fr-danger-border)] bg-[var(--fr-danger-soft)] px-3.5 py-3 text-xs leading-relaxed text-[var(--fr-danger-ink)]"
        >
          <p className="font-semibold">{errorMessage}</p>
          {errorDetails.length > 0 ? (
            <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
              {errorDetails.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div>
        <label htmlFor={`edit-title-${fix.id}`} className={labelClass}>
          Title
        </label>
        <input
          id={`edit-title-${fix.id}`}
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={200}
          required
          autoFocus
          className={`mt-1 ${inputClass}`}
        />
      </div>

      <div>
        <label htmlFor={`edit-error-${fix.id}`} className={labelClass}>
          Error text
        </label>
        <textarea
          id={`edit-error-${fix.id}`}
          value={errorText}
          onChange={(event) => setErrorText(event.target.value)}
          rows={3}
          maxLength={5000}
          className={`mt-1 resize-y font-mono text-[12.5px] ${inputClass}`}
        />
      </div>

      <div>
        <label htmlFor={`edit-solution-${fix.id}`} className={labelClass}>
          Solution
        </label>
        <textarea
          id={`edit-solution-${fix.id}`}
          value={solutionText}
          onChange={(event) => setSolutionText(event.target.value)}
          rows={4}
          maxLength={10000}
          className={`mt-1 resize-y ${inputClass}`}
        />
      </div>

      <div>
        <label htmlFor={`edit-note-${fix.id}`} className={labelClass}>
          Note
        </label>
        <textarea
          id={`edit-note-${fix.id}`}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={2}
          maxLength={2000}
          className={`mt-1 resize-y ${inputClass}`}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`edit-source-${fix.id}`} className={labelClass}>
            Source URL
          </label>
          <input
            id={`edit-source-${fix.id}`}
            type="url"
            value={sourceUrl}
            onChange={(event) => setSourceUrl(event.target.value)}
            placeholder="https://…"
            className={`mt-1 ${inputClass}`}
          />
        </div>
        <div>
          <label htmlFor={`edit-tags-${fix.id}`} className={labelClass}>
            Tags
          </label>
          <input
            id={`edit-tags-${fix.id}`}
            type="text"
            value={tagsInput}
            onChange={(event) => setTagsInput(event.target.value)}
            placeholder="cors, http, localhost"
            aria-describedby={`edit-tags-hint-${fix.id}`}
            className={`mt-1 font-mono text-[12.5px] ${inputClass}`}
          />
          <p id={`edit-tags-hint-${fix.id}`} className={`mt-1 ${hintClass}`}>
            Comma-separated, up to {MAX_TAGS} tags, {MAX_TAG_LENGTH} characters each.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="submit"
          disabled={saving}
          aria-busy={saving}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-[var(--fr-primary-bg)] px-4 text-[13px] font-medium text-[var(--fr-primary-fg)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[var(--fr-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fr-card)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="inline-flex h-9 items-center rounded-lg border border-[var(--fr-border)] bg-[var(--fr-card)] px-4 text-[13px] font-medium text-[var(--fr-text-secondary)] shadow-[var(--fr-shadow-card)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--fr-border-strong)] hover:bg-[var(--fr-raised)] hover:text-[var(--fr-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
