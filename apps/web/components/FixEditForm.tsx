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
  'w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:ring-indigo-500/30';
const labelClass = 'block text-xs font-semibold text-slate-600 dark:text-slate-300';
const hintClass = 'text-[11px] text-slate-400 dark:text-slate-500';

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
        <h2 className="text-base font-semibold tracking-tight text-slate-900 dark:text-white">
          Edit fix
        </h2>
        <span className="text-xs text-slate-400 dark:text-slate-500">
          Changes are saved to your account
        </span>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs leading-relaxed text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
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
          className={`mt-1 resize-y font-mono text-xs ${inputClass}`}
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
            className={`mt-1 ${inputClass}`}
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
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:focus-visible:ring-offset-slate-900"
        >
          {saving ? 'Saving…' : 'Save changes'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="inline-flex items-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
