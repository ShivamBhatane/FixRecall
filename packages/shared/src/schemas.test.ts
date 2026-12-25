import { describe, expect, it } from 'vitest';

import {
  apiErrorResponseSchema,
  exportResponseSchema,
  extractSearchTerms,
  fixDraftSchema,
  fixListResponseSchema,
  fixPatchSchema,
  fixResponseSchema,
  fixSchema,
  searchClickRequestSchema,
  searchRequestSchema,
  searchResponseSchema,
  searchResultSchema,
} from './index';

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

  it('accepts Postgres timestamptz offsets returned by Supabase', () => {
    const fix = {
      ...validDraft,
      id: crypto.randomUUID(),
      createdAt: '2026-12-24T10:00:00.123456+00:00',
      updatedAt: '2026-12-24T10:00:00.123456+00:00',
    };

    expect(fixSchema.safeParse(fix).success).toBe(true);
    expect(fixResponseSchema.safeParse({ fix }).success).toBe(true);
    expect(fixListResponseSchema.safeParse({ fixes: [fix] }).success).toBe(true);
  });
});

describe('searchResultSchema', () => {
  const validSearchResult = {
    id: crypto.randomUUID(),
    title: 'Fix CORS error',
    snippet: 'Add the origin to the API allowlist',
    errorText: 'Blocked by CORS policy',
    solutionText: 'Add the origin to the API allowlist',
    sourceDomain: 'developer.mozilla.org',
    sourceUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS',
    tags: ['cors'],
    createdAt: new Date().toISOString(),
    score: 0.82,
  };

  it('validates a search result', () => {
    const result = searchResultSchema.safeParse(validSearchResult);

    expect(result.success).toBe(true);
  });

  it('accepts Postgres timestamptz offsets in search results', () => {
    const result = searchResultSchema.safeParse({
      ...validSearchResult,
      createdAt: '2026-12-24T10:00:00.123456+00:00',
    });

    expect(result.success).toBe(true);
  });
});

describe('searchRequestSchema', () => {
  it('trims the query and applies default limit and hybrid mode', () => {
    const parsed = searchRequestSchema.parse({ query: '  browser refuses API call  ' });

    expect(parsed).toEqual({
      query: 'browser refuses API call',
      limit: 10,
      mode: 'hybrid',
    });
  });

  it('allows keyword/vector modes and a custom limit', () => {
    expect(searchRequestSchema.parse({ query: 'CORS', limit: 5, mode: 'keyword' })).toEqual({
      query: 'CORS',
      limit: 5,
      mode: 'keyword',
    });
    expect(searchRequestSchema.parse({ query: 'CORS', mode: 'vector' }).mode).toBe('vector');
  });

  it('rejects empty, too-long, or out-of-range queries', () => {
    expect(searchRequestSchema.safeParse({ query: '   ' }).success).toBe(false);
    expect(searchRequestSchema.safeParse({ query: 'x'.repeat(501) }).success).toBe(false);
    expect(searchRequestSchema.safeParse({ query: 'CORS', limit: 0 }).success).toBe(false);
    expect(searchRequestSchema.safeParse({ query: 'CORS', limit: 26 }).success).toBe(false);
    expect(searchRequestSchema.safeParse({ query: 'CORS', mode: 'fuzzy' }).success).toBe(false);
  });
});

describe('searchResponseSchema', () => {
  it('validates a list of search results', () => {
    const result = {
      id: crypto.randomUUID(),
      title: 'Fix CORS error',
      snippet: 'Add the origin to the API allowlist',
      errorText: 'Blocked by CORS policy',
      solutionText: 'Add the origin to the API allowlist',
      sourceDomain: 'developer.mozilla.org',
      sourceUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS',
      tags: ['cors'],
      createdAt: '2026-12-24T10:00:00.123456+00:00',
      score: 0.032,
    };

    const searchId = crypto.randomUUID();

    expect(searchResponseSchema.safeParse({ results: [result], searchId }).success).toBe(true);
    expect(searchResponseSchema.safeParse({ results: [result], searchId: null }).success).toBe(
      true,
    );
    expect(searchResponseSchema.safeParse({ results: [result] }).success).toBe(false);
    expect(searchResponseSchema.safeParse({ results: [{ broken: true }], searchId }).success).toBe(
      false,
    );
    expect(searchResponseSchema.safeParse({ results: [], searchId: 'not-a-uuid' }).success).toBe(
      false,
    );
  });
});

describe('searchClickRequestSchema', () => {
  it('requires a search id and a clicked fix id', () => {
    const ids = { searchId: crypto.randomUUID(), clickedId: crypto.randomUUID() };

    expect(searchClickRequestSchema.parse(ids)).toEqual(ids);
    expect(searchClickRequestSchema.safeParse({ ...ids, searchId: 'nope' }).success).toBe(false);
    expect(searchClickRequestSchema.safeParse({ searchId: ids.searchId }).success).toBe(false);
  });
});

describe('extractSearchTerms', () => {
  it('lowercases, deduplicates, keeps error-code underscores, and drops stop words', () => {
    expect(extractSearchTerms('Browser refuses my API call with login')).toEqual([
      'browser',
      'refuses',
      'api',
      'call',
      'login',
    ]);
    expect(extractSearchTerms('ERR_CONNECTION_REFUSED ERR_CONNECTION_REFUSED')).toEqual([
      'err_connection_refused',
    ]);
    expect(extractSearchTerms('the and with a')).toEqual([]);
  });
});

describe('fixPatchSchema', () => {
  it('keeps omitted fields undefined instead of filling defaults', () => {
    const result = fixPatchSchema.parse({ title: '  New title  ' });

    expect(result).toEqual({ title: 'New title' });
  });

  it('rejects an empty patch and invalid values', () => {
    expect(fixPatchSchema.safeParse({}).success).toBe(false);
    expect(fixPatchSchema.safeParse({ title: '   ' }).success).toBe(false);
    expect(fixPatchSchema.safeParse({ sourceUrl: 'not-a-url' }).success).toBe(false);
    expect(fixPatchSchema.safeParse({ unknown: 'value' }).success).toBe(false);
  });
});

describe('API response schemas', () => {
  it('validates fix and list envelopes', () => {
    const now = new Date().toISOString();
    const fix = {
      ...validDraft,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now,
    };

    expect(fixResponseSchema.safeParse({ fix }).success).toBe(true);
    expect(fixListResponseSchema.safeParse({ fixes: [fix] }).success).toBe(true);
    expect(fixListResponseSchema.safeParse({ fixes: [{ broken: true }] }).success).toBe(false);
  });

  it('validates the export envelope', () => {
    const now = new Date().toISOString();
    const fix = { ...validDraft, id: crypto.randomUUID(), createdAt: now, updatedAt: now };

    expect(exportResponseSchema.safeParse({ exportedAt: now, fixes: [fix] }).success).toBe(true);
    expect(exportResponseSchema.safeParse({ exportedAt: 'yesterday', fixes: [fix] }).success).toBe(
      false,
    );
    expect(
      exportResponseSchema.safeParse({ exportedAt: now, fixes: [{ broken: true }] }).success,
    ).toBe(false);
  });

  it('validates the shared error envelope', () => {
    expect(
      apiErrorResponseSchema.safeParse({
        error: {
          code: 'validation_error',
          message: 'Check the form and try again.',
          details: [{ path: 'title', message: 'Add a short title' }],
        },
      }).success,
    ).toBe(true);
    expect(apiErrorResponseSchema.safeParse({ error: { code: 'x' } }).success).toBe(false);
  });
});
