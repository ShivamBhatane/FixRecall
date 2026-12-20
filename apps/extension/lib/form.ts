import { fixDraftSchema, type FixDraft } from '@fixrecall/shared';

import { getSourceDomain, parseTags } from './domain';
import type { PendingCapture } from './storage';

export interface FixFormState {
  title: string;
  errorText: string;
  solutionText: string;
  note: string;
  tagsInput: string;
  sourceUrl: string;
}

export type FixFormField = keyof FixFormState;
export type FixFormErrors = Partial<Record<FixFormField, string>>;

export const EMPTY_FIX_FORM: FixFormState = {
  title: '',
  errorText: '',
  solutionText: '',
  note: '',
  tagsInput: '',
  sourceUrl: '',
};

export function formFromCapture(capture: PendingCapture): FixFormState {
  return {
    title: capture.title,
    errorText: capture.errorText,
    solutionText: '',
    note: '',
    tagsInput: '',
    sourceUrl: capture.sourceUrl,
  };
}

type ValidationResult =
  { ok: true; draft: FixDraft } | { ok: false; errors: FixFormErrors; message: string };

export function validateFixForm(form: FixFormState): ValidationResult {
  const sourceUrl = form.sourceUrl.trim();
  const candidate = {
    title: form.title,
    errorText: form.errorText,
    solutionText: form.solutionText,
    note: form.note,
    sourceUrl,
    sourceDomain: getSourceDomain(sourceUrl),
    tags: parseTags(form.tagsInput),
  };

  const parsed = fixDraftSchema.safeParse(candidate);
  if (parsed.success) {
    return { ok: true, draft: parsed.data };
  }

  const errors: FixFormErrors = {};
  for (const issue of parsed.error.issues) {
    const pathKey = issue.path[0];
    if (pathKey === 'tags') {
      errors.tagsInput ??= issue.message;
    } else if (pathKey === 'sourceDomain') {
      errors.sourceUrl ??= issue.message;
    } else if (typeof pathKey === 'string' && pathKey in EMPTY_FIX_FORM) {
      const field = pathKey as FixFormField;
      errors[field] ??= issue.message;
    }
  }

  return {
    ok: false,
    errors,
    message: parsed.error.issues[0]?.message ?? 'Check the form and try again.',
  };
}
