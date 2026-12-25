import type { Fix } from '@fixrecall/shared';
import type { SupabaseClient } from '@supabase/supabase-js';

import { mapDbFixRow, toPgVectorString, type DbFixRow } from '@/lib/fixes/map';

export class SearchRepositoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SearchRepositoryError';
  }
}

export interface SearchRepository {
  keywordSearch(userId: string, query: string, limit: number): Promise<Fix[]>;
  vectorSearch(userId: string, embedding: readonly number[], limit: number): Promise<Fix[]>;
}

function searchError(operation: string, message: string | undefined): SearchRepositoryError {
  return new SearchRepositoryError(`Search ${operation} failed${message ? `: ${message}` : '.'}`);
}

export function createSupabaseSearchRepository(client: SupabaseClient): SearchRepository {
  return {
    async keywordSearch(userId: string, query: string, limit: number): Promise<Fix[]> {
      const { data, error } = await client.rpc('search_fixes_keyword', {
        p_user_id: userId,
        search_query: query,
        match_count: limit,
      });

      if (error) throw searchError('keyword query', error.message);
      return ((data ?? []) as unknown as DbFixRow[]).map(mapDbFixRow);
    },

    async vectorSearch(
      userId: string,
      embedding: readonly number[],
      limit: number,
    ): Promise<Fix[]> {
      const { data, error } = await client.rpc('search_fixes_vector', {
        p_user_id: userId,
        query_embedding_text: toPgVectorString(embedding),
        match_count: limit,
      });

      if (error) throw searchError('vector query', error.message);
      return ((data ?? []) as unknown as DbFixRow[]).map(mapDbFixRow);
    },
  };
}
