import { describe, expect, it } from 'vitest';

import { buildSnippet } from './snippet';

const baseFix = {
  title: 'Fix CORS error',
  errorText: 'Blocked by CORS policy',
  solutionText: 'Add the origin to the API allowlist',
  note: '',
};

describe('buildSnippet', () => {
  it('uses the solution when it is short and relevant', () => {
    expect(buildSnippet(baseFix, 'CORS error')).toBe('Blocked by CORS policy');
    expect(buildSnippet(baseFix, 'origin allowlist')).toBe('Add the origin to the API allowlist');
  });

  it('prefers the field that matches the most query terms', () => {
    const fix = {
      ...baseFix,
      errorText: 'Access blocked by CORS policy when calling API',
      solutionText: 'Add the origin to the allowlist',
    };

    expect(buildSnippet(fix, 'CORS blocked API')).toBe(
      'Access blocked by CORS policy when calling API',
    );
  });

  it('falls back to the first non-empty field when there are no matching terms', () => {
    expect(buildSnippet(baseFix, 'nothing matches')).toBe('Add the origin to the API allowlist');
    expect(buildSnippet({ ...baseFix, solutionText: '' }, 'nothing matches')).toBe(
      'Blocked by CORS policy',
    );
    expect(buildSnippet({ ...baseFix, solutionText: '', errorText: '', note: '' }, 'x')).toBe(
      'Fix CORS error',
    );
    expect(buildSnippet({ title: '', errorText: '', solutionText: '', note: '' }, 'x')).toBe('');
  });

  it('creates a bounded excerpt centered around the first matching term', () => {
    const long = `${'prefix '.repeat(60)}CORS refused the API request ${'suffix '.repeat(60)}`;
    const snippet = buildSnippet({ ...baseFix, solutionText: long }, 'refused API', 120);

    expect(snippet.length).toBeLessThanOrEqual(120);
    expect(snippet).toContain('refused');
    expect(snippet.startsWith('…')).toBe(true);
    expect(snippet.endsWith('…')).toBe(true);
  });

  it('returns the full field when it fits within the max length', () => {
    expect(buildSnippet(baseFix, 'origin', 500)).toBe('Add the origin to the API allowlist');
  });
});
