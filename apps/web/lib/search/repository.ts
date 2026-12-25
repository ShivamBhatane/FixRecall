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
  recordSearch(userId: string, query: string, resultIds: readonly string[]): Promise<string>;
  recordClick(userId: string, searchId: string, clickedId: string): Promise<boolean>;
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

    async recordSearch(
      userId: string,
      query: string,
      resultIds: readonly string[],
    ): Promise<string> {
      const { data, error } = await client
        .from('search_events')
        .insert({ user_id: userId, query, result_ids: [...resultIds] })
        .select('id')
        .single();

      if (error) throw searchError('event insert', error.message);
      const id = (data as { id?: unknown } | null)?.id;
      if (typeof id !== 'string') throw searchError('event insert', 'no row returned');
      return id;
    },

    async recordClick(userId: string, searchId: string, clickedId: string): Promise<boolean> {
      // Only record a click when the clicked fix was actually part of this
      // user's own search results.
      const { data, error } = await client
        .from('search_events')
        .update({ clicked_id: clickedId })
        .eq('user_id', userId)
        .eq('id', searchId)
        .contains('result_ids', [clickedId])
        .select('id');

      if (error) throw searchError('click update', error.message);
      return ((data ?? []) as unknown[]).length > 0;
    },
  };
}
