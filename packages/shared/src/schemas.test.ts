import { describe, expect, it } from 'vitest';

import { fixDraftSchema, fixSchema, searchResultSchema } from './index';

const validDraft = {
  title: 'Fix CORS error on localhost',
  errorText: 'Access to fetch has been blocked by CORS policy',
  solutionText: 'Add the origin to the API allowlist',
  note: 'Happened with the local frontend',
  sourceUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS',
  sourceDomain: 'developer.mozilla.org',
  tags: ['cors', 'http'],
};

describe('fixDraftSchema', () => {
  it('accepts and trims a valid fix draft', () => {
    const result = fixDraftSchema.parse({
      ...validDraft,
      title: '  Fix CORS error  ',
      tags: [' cors ', 'http'],
    });

    expect(result.title).toBe('Fix CORS error');
    expect(result.tags).toEqual(['cors', 'http']);
  });

  it('requires a title', () => {
    const result = fixDraftSchema.safeParse({ ...validDraft, title: '   ' });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe('Add a short title');
    }
  });

  it('requires an error or a solution', () => {
    const result = fixDraftSchema.safeParse({
      ...validDraft,
      errorText: '',
      solutionText: '',
    });

    expect(result.success).toBe(false);
  });

  it('rejects invalid source URLs and too many tags', () => {
    expect(fixDraftSchema.safeParse({ ...validDraft, sourceUrl: 'not-a-url' }).success).toBe(false);
    expect(
      fixDraftSchema.safeParse({
        ...validDraft,
        tags: Array.from({ length: 11 }, (_, index) => `tag-${index}`),
      }).success,
    ).toBe(false);
  });

  it('allows an empty source URL for manual saves', () => {
    const result = fixDraftSchema.safeParse({ ...validDraft, sourceUrl: '' });

    expect(result.success).toBe(true);
  });
});

describe('fixSchema', () => {
  it('validates a stored fix', () => {
    const now = new Date().toISOString();
    const result = fixSchema.safeParse({
      ...validDraft,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    });

    expect(result.success).toBe(true);
  });
});

describe('searchResultSchema', () => {
  it('validates a search result', () => {
    const result = searchResultSchema.safeParse({
      id: crypto.randomUUID(),
      title: 'Fix CORS error',
      snippet: 'Add the origin to the API allowlist',
      sourceDomain: 'developer.mozilla.org',
      sourceUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS',
      tags: ['cors'],
      createdAt: new Date().toISOString(),
      score: 0.82,
    });

    expect(result.success).toBe(true);
  });
});
