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
  'w-full rounded-lg border px-3 py-2 text-[13px] text-[var(--fr-text)] outline-none transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] placeholder:text-[var(--fr-text-muted)]';

function fieldClass(hasError: boolean, surface = 'bg-[var(--fr-page)]'): string {
  return `${baseFieldClass} ${surface} ${
    hasError
      ? 'border-[var(--fr-danger)] focus:border-[var(--fr-danger)] focus:ring-2 focus:ring-[var(--fr-danger-soft)]'
      : 'border-[var(--fr-border-strong)] focus:border-[var(--fr-accent)] focus:ring-2 focus:ring-[var(--fr-accent-soft)]'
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
      <span className="text-xs font-medium text-[var(--fr-text-secondary)]">{children}</span>
      {hint ? (
        <span className="ml-1.5 text-[11px] font-normal text-[var(--fr-text-muted)]">{hint}</span>
      ) : null}
    </label>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;

  return (
    <p id={id} className="mt-1 text-[11px] font-medium text-[var(--fr-danger-ink)]">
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
      className="rounded-xl border border-[var(--fr-border)] bg-[var(--fr-card)] p-4 shadow-[var(--fr-shadow-card)]"
    >
      <div className="mb-3">
        <h2
          id="save-form-heading"
          className="text-sm font-semibold tracking-[-0.01em] text-[var(--fr-text)]"
        >
          Save a fix
        </h2>
        <p className="mt-0.5 text-xs text-[var(--fr-text-muted)]">Capture the error and solution</p>
      </div>

      {captured ? (
        <div className="mb-3.5 flex items-start justify-between gap-2 rounded-lg border border-[var(--fr-border)] border-l-2 border-l-[var(--fr-accent)] bg-[var(--fr-raised)] px-3 py-2 text-xs">
          <div className="min-w-0 flex-1">
            <p className="font-medium text-[var(--fr-text)]">Selection captured</p>
            <p className="mt-0.5 truncate font-mono text-[11.5px] text-[var(--fr-text-muted)]">
              {captured.sourceDomain || 'This page'} · prefilled below
            </p>
          </div>
          <button
            type="button"
            onClick={onDismissCapture}
            aria-label="Dismiss captured selection"
            className="rounded-md p-1 text-[var(--fr-text-muted)] transition-colors duration-150 hover:bg-[var(--fr-card)] hover:text-[var(--fr-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)]"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <div>
          <FieldLabel htmlFor="fix-title">Title</FieldLabel>
          <input
            id="fix-title"
            name="title"
            type="text"
            value={form.title}
            onChange={(event) => onChange('title', event.target.value)}
            placeholder="CORS error calling API from localhost"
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
            className={`mt-1 min-h-20 resize-y font-mono text-xs ${fieldClass(
              Boolean(errors.errorText),
              'bg-[var(--fr-code)]',
            )}`}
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
            placeholder="Optional context"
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
            className={`mt-1 font-mono text-xs ${fieldClass(Boolean(errors.tagsInput))}`}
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
            placeholder="https://…"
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
            aria-busy={saving}
            className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--fr-primary-bg)] px-3 text-[13px] font-medium text-[var(--fr-primary-fg)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-[var(--fr-primary-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fr-card)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <SaveIcon className="h-4 w-4" />
            {saving ? 'Saving…' : 'Save fix'}
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={saving}
            className="inline-flex h-9 items-center justify-center rounded-lg border border-[var(--fr-border)] bg-[var(--fr-card)] px-3.5 text-[13px] font-medium text-[var(--fr-text-secondary)] shadow-[var(--fr-shadow-card)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--fr-border-strong)] hover:bg-[var(--fr-raised)] hover:text-[var(--fr-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fr-card)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Clear
          </button>
        </div>

        {status ? (
          <div
            role={status.kind === 'error' ? 'alert' : 'status'}
            className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
              status.kind === 'success'
                ? 'border-[var(--fr-success-border)] bg-[var(--fr-success-soft)] text-[var(--fr-success-ink)]'
                : 'border-[var(--fr-danger-border)] bg-[var(--fr-danger-soft)] text-[var(--fr-danger-ink)]'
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
