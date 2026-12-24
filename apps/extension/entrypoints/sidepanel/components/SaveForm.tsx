import type { FormEvent } from 'react';

import { AlertCircleIcon, CheckCircleIcon, SaveIcon, XIcon } from '../../../components/Icons';
import type { FixFormErrors, FixFormField, FixFormState } from '../../../lib/form';
import type { PendingCapture } from '../../../lib/storage';

export interface SaveStatus {
  kind: 'success' | 'error';
  message: string;
}

interface SaveFormProps {
  form: FixFormState;
  errors: FixFormErrors;
  captured: PendingCapture | null;
  status: SaveStatus | null;
  saving: boolean;
  onChange: (field: FixFormField, value: string) => void;
  onSubmit: () => void;
  onClear: () => void;
  onDismissCapture: () => void;
}

const baseFieldClass =
  'w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100';

function fieldClass(hasError: boolean): string {
  return `${baseFieldClass} ${
    hasError ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-100' : 'border-slate-200'
  }`;
}

interface FieldLabelProps {
  htmlFor: string;
  children: string;
  hint?: string;
}

function FieldLabel({ htmlFor, children, hint }: FieldLabelProps) {
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="text-xs font-semibold text-slate-700">{children}</span>
      {hint ? <span className="ml-1.5 text-[11px] font-normal text-slate-400">{hint}</span> : null}
    </label>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;

  return (
    <p id={id} className="mt-1 text-[11px] font-medium text-rose-600">
      {message}
    </p>
  );
}

export function SaveForm({
  form,
  errors,
  captured,
  status,
  saving,
  onChange,
  onSubmit,
  onClear,
  onDismissCapture,
}: SaveFormProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <section
      aria-labelledby="save-form-heading"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 id="save-form-heading" className="text-sm font-semibold text-slate-900">
            Save a fix
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Capture the error, the solution, and how you found it.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-indigo-600">
          Synced
        </span>
      </div>

      {captured ? (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2.5 text-xs text-indigo-900">
          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-indigo-500" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Selection captured</p>
            <p className="mt-0.5 truncate text-indigo-700">
              {captured.sourceDomain || 'This page'} · prefilled below
            </p>
          </div>
          <button
            type="button"
            onClick={onDismissCapture}
            aria-label="Dismiss captured selection"
            className="rounded-md p-1 text-indigo-500 transition hover:bg-indigo-100 hover:text-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        <div>
          <FieldLabel htmlFor="fix-title">Title</FieldLabel>
          <input
            id="fix-title"
            name="title"
            type="text"
            value={form.title}
            onChange={(event) => onChange('title', event.target.value)}
            placeholder="e.g. CORS error calling API from localhost"
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'fix-title-error' : undefined}
            className={`mt-1 ${fieldClass(Boolean(errors.title))}`}
          />
          <FieldError id="fix-title-error" message={errors.title} />
        </div>

        <div>
          <FieldLabel htmlFor="fix-error" hint="the error or problem">
            Error text
          </FieldLabel>
          <textarea
            id="fix-error"
            name="errorText"
            rows={3}
            value={form.errorText}
            onChange={(event) => onChange('errorText', event.target.value)}
            placeholder="Paste the error message or describe what went wrong"
            aria-invalid={Boolean(errors.errorText)}
            aria-describedby={errors.errorText ? 'fix-error-error' : undefined}
            className={`mt-1 min-h-20 resize-y ${fieldClass(Boolean(errors.errorText))}`}
          />
          <FieldError id="fix-error-error" message={errors.errorText} />
        </div>

        <div>
          <FieldLabel htmlFor="fix-solution" hint="what fixed it">
            Solution
          </FieldLabel>
          <textarea
            id="fix-solution"
            name="solutionText"
            rows={3}
            value={form.solutionText}
            onChange={(event) => onChange('solutionText', event.target.value)}
            placeholder="Write the fix in your own words"
            aria-invalid={Boolean(errors.solutionText)}
            aria-describedby={errors.solutionText ? 'fix-solution-error' : undefined}
            className={`mt-1 min-h-20 resize-y ${fieldClass(Boolean(errors.solutionText))}`}
          />
          <FieldError id="fix-solution-error" message={errors.solutionText} />
        </div>

        <div>
          <FieldLabel htmlFor="fix-note" hint="optional">
            Note
          </FieldLabel>
          <textarea
            id="fix-note"
            name="note"
            rows={2}
            value={form.note}
            onChange={(event) => onChange('note', event.target.value)}
            placeholder="Anything else worth remembering?"
            aria-invalid={Boolean(errors.note)}
            aria-describedby={errors.note ? 'fix-note-error' : undefined}
            className={`mt-1 resize-y ${fieldClass(Boolean(errors.note))}`}
          />
          <FieldError id="fix-note-error" message={errors.note} />
        </div>

        <div>
          <FieldLabel htmlFor="fix-tags" hint="comma separated, optional">
            Tags
          </FieldLabel>
          <input
            id="fix-tags"
            name="tags"
            type="text"
            value={form.tagsInput}
            onChange={(event) => onChange('tagsInput', event.target.value)}
            placeholder="cors, api, localhost"
            aria-invalid={Boolean(errors.tagsInput)}
            aria-describedby={errors.tagsInput ? 'fix-tags-error' : undefined}
            className={`mt-1 ${fieldClass(Boolean(errors.tagsInput))}`}
          />
          <FieldError id="fix-tags-error" message={errors.tagsInput} />
        </div>

        <div>
          <FieldLabel htmlFor="fix-source" hint="optional">
            Source URL
          </FieldLabel>
          <input
            id="fix-source"
            name="sourceUrl"
            type="url"
            inputMode="url"
            value={form.sourceUrl}
            onChange={(event) => onChange('sourceUrl', event.target.value)}
            placeholder="https://..."
            aria-invalid={Boolean(errors.sourceUrl)}
            aria-describedby={errors.sourceUrl ? 'fix-source-error' : undefined}
            className={`mt-1 ${fieldClass(Boolean(errors.sourceUrl))}`}
          />
          <FieldError id="fix-source-error" message={errors.sourceUrl} />
        </div>

        <div className="flex gap-2 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <SaveIcon className="h-4 w-4" />
            {saving ? 'Saving…' : 'Save fix'}
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={saving}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Clear
          </button>
        </div>

        {status ? (
          <div
            role={status.kind === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
              status.kind === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {status.kind === 'success' ? (
              <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{status.message}</span>
          </div>
        ) : null}
      </form>
    </section>
  );
}
