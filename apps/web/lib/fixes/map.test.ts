import { describe, expect, it } from 'vitest';

import { EMBEDDING_DIMENSIONS } from '@/lib/embeddings';

import {
  mapDbFixRow,
  mapDraftToDbInsert,
  mapDraftToDbUpdate,
  toPgVectorString,
  type DbFixRow,
} from './map';

const draft = {
  title: 'Fix CORS error',
  errorText: 'Blocked by CORS policy',
  solutionText: 'Add the origin to the allowlist',
  note: 'Happened on localhost',
  sourceUrl: 'https://example.com/cors',
  sourceDomain: 'example.com',
  tags: ['cors', 'http'],
};

function vector(): number[] {
  const values = new Array<number>(EMBEDDING_DIMENSIONS).fill(0.1);
  values[0] = 1;
  return values;
}

const row: DbFixRow = {
  id: '00000000-0000-4000-8000-000000000001',
  title: draft.title,
  error_text: draft.errorText,
  solution_text: draft.solutionText,
  note: draft.note,
  source_url: draft.sourceUrl,
  source_domain: draft.sourceDomain,
  tags: draft.tags,
  created_at: '2026-12-24T10:00:00.000Z',
  updated_at: '2026-12-24T10:05:00.000Z',
};

describe('mapDbFixRow', () => {
  it('maps snake_case database columns to the shared camelCase fix shape', () => {
    expect(mapDbFixRow(row)).toEqual({
      id: row.id,
      title: draft.title,
      errorText: draft.errorText,
      solutionText: draft.solutionText,
      note: draft.note,
      sourceUrl: draft.sourceUrl,
      sourceDomain: draft.sourceDomain,
      tags: draft.tags,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  });

  it('treats null tags as an empty array', () => {
    expect(mapDbFixRow({ ...row, tags: null }).tags).toEqual([]);
  });
});

describe('toPgVectorString', () => {
  it('formats a 768-dimension vector as pgvector text', () => {
    const formatted = toPgVectorString(vector());

    expect(formatted.startsWith('[1,0.1,0.1')).toBe(true);
    expect(formatted.endsWith(']')).toBe(true);
    expect(formatted.slice(1, -1).split(',')).toHaveLength(EMBEDDING_DIMENSIONS);
  });

  it('rejects wrong dimensions and non-finite values', () => {
    expect(() => toPgVectorString([1, 2, 3])).toThrow();
    const bad = vector();
    bad[10] = Number.NaN;
    expect(() => toPgVectorString(bad)).toThrow();
  });
});

describe('draft mapping', () => {
  it('maps a create payload with user id and vector', () => {
    const insert = mapDraftToDbInsert('user-1', draft, vector());

    expect(insert).toMatchObject({
      user_id: 'user-1',
      title: draft.title,
      error_text: draft.errorText,
      solution_text: draft.solutionText,
      note: draft.note,
      source_url: draft.sourceUrl,
      source_domain: draft.sourceDomain,
      tags: draft.tags,
    });
    expect(insert.embedding).toBe(toPgVectorString(vector()));
  });

  it('only includes embedding on update when a new vector is supplied', () => {
    const withoutEmbedding = mapDraftToDbUpdate(draft);
    expect('embedding' in withoutEmbedding).toBe(false);
    expect(withoutEmbedding.title).toBe(draft.title);

    const withEmbedding = mapDraftToDbUpdate(draft, vector());
    expect(withEmbedding.embedding).toBe(toPgVectorString(vector()));
  });
});
