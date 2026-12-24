import type { Fix, FixDraft } from '@fixrecall/shared';

import { EMBEDDING_DIMENSIONS } from '@/lib/embeddings';

/** Columns returned to API clients. The vector column is intentionally omitted. */
export const FIX_SELECT_COLUMNS =
  'id, title, error_text, solution_text, note, source_url, source_domain, tags, created_at, updated_at';

export interface DbFixRow {
  id: string;
  title: string;
  error_text: string;
  solution_text: string;
  note: string;
  source_url: string;
  source_domain: string;
  tags: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface DbFixInsert {
  user_id: string;
  title: string;
  error_text: string;
  solution_text: string;
  note: string;
  source_url: string;
  source_domain: string;
  tags: string[];
  embedding: string;
}

export type DbFixUpdate = Omit<DbFixInsert, 'user_id' | 'embedding'> & {
  embedding?: string;
};

export function mapDbFixRow(row: DbFixRow): Fix {
  return {
    id: row.id,
    title: row.title,
    errorText: row.error_text,
    solutionText: row.solution_text,
    note: row.note,
    sourceUrl: row.source_url,
    sourceDomain: row.source_domain,
    tags: row.tags ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * pgvector's text input format. Sending the vector as a string avoids
 * PostgREST/JSON type ambiguity for the custom vector column type.
 */
export function toPgVectorString(vector: readonly number[]): string {
  if (vector.length !== EMBEDDING_DIMENSIONS) {
    throw new Error(`Expected a ${EMBEDDING_DIMENSIONS}-dimensional embedding vector.`);
  }
  if (vector.some((value) => !Number.isFinite(value))) {
    throw new Error('Embedding vector must contain finite numbers only.');
  }
  return `[${vector.join(',')}]`;
}

export function mapDraftToDbInsert(
  userId: string,
  draft: FixDraft,
  embedding: readonly number[],
): DbFixInsert {
  return {
    user_id: userId,
    title: draft.title,
    error_text: draft.errorText,
    solution_text: draft.solutionText,
    note: draft.note,
    source_url: draft.sourceUrl,
    source_domain: draft.sourceDomain,
    tags: draft.tags,
    embedding: toPgVectorString(embedding),
  };
}

export function mapDraftToDbUpdate(draft: FixDraft, embedding?: readonly number[]): DbFixUpdate {
  const update: DbFixUpdate = {
    title: draft.title,
    error_text: draft.errorText,
    solution_text: draft.solutionText,
    note: draft.note,
    source_url: draft.sourceUrl,
    source_domain: draft.sourceDomain,
    tags: draft.tags,
  };

  if (embedding) {
    update.embedding = toPgVectorString(embedding);
  }

  return update;
}
