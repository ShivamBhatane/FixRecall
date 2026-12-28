import { describe, expect, it } from 'vitest';

import { EMPTY_FIX_FORM, formFromCapture, validateFixForm } from './form';

describe('validateFixForm', () => {
  it('returns a normalized draft for a valid form', () => {
    const result = validateFixForm({
      ...EMPTY_FIX_FORM,
      title: '  CORS error  ',
      errorText: '  Blocked by CORS policy  ',
      solutionText: '  Allow the origin  ',
      tagsInput: ' cors, #api ',
      sourceUrl: ' https://www.example.com/post ',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.draft.title).toBe('CORS error');
      expect(result.draft.errorText).toBe('Blocked by CORS policy');
      expect(result.draft.tags).toEqual(['cors', 'api']);
      expect(result.draft.sourceDomain).toBe('example.com');
    }
  });

  it('reports field errors for missing title and empty error/solution', () => {
    const result = validateFixForm({ ...EMPTY_FIX_FORM, title: ' ' });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.title).toBe('Add a short title');
      expect(result.errors.errorText).toBeTruthy();
    }
  });

  it('maps tag and URL validation errors to form fields', () => {
    const result = validateFixForm({
      ...EMPTY_FIX_FORM,
      title: 'Fix',
      solutionText: 'Solution',
      sourceUrl: 'not-a-url',
      tagsInput: Array.from({ length: 12 }, (_, index) => `tag-${index}`).join(','),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.sourceUrl).toBeTruthy();
      expect(result.errors.tagsInput).toBeTruthy();
    }
  });
});

describe('formFromCapture', () => {
  it('prefills the title, error text, and source URL', () => {
    const form = formFromCapture({
      title: 'Example page',
      errorText: 'Selected error text',
      sourceUrl: 'https://example.com',
      sourceDomain: 'example.com',
      capturedAt: new Date().toISOString(),
    });

    expect(form).toEqual({
      title: 'Example page',
      errorText: 'Selected error text',
      solutionText: '',
      note: '',
      tagsInput: '',
      sourceUrl: 'https://example.com',
    });
  });
});
