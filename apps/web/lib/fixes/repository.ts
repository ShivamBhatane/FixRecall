import type { Fix, FixDraft } from '@fixrecall/shared';
import type { SupabaseClient } from '@supabase/supabase-js';

import {
  FIX_SELECT_COLUMNS,
  mapDbFixRow,
  mapDraftToDbInsert,
  mapDraftToDbUpdate,
  type DbFixRow,
} from './map';

export class FixesRepositoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FixesRepositoryError';
  }
}

export interface FixesRepository {
  list(userId: string): Promise<Fix[]>;
  findById(userId: string, id: string): Promise<Fix | null>;
  create(userId: string, draft: FixDraft, embedding: readonly number[]): Promise<Fix>;
  update(
    userId: string,
    id: string,
    draft: FixDraft,
    embedding?: readonly number[],
  ): Promise<Fix | null>;
  remove(userId: string, id: string): Promise<boolean>;
}

function databaseError(operation: string, message: string | undefined): FixesRepositoryError {
  return new FixesRepositoryError(`Database ${operation} failed${message ? `: ${message}` : '.'}`);
}

/**
 * Supabase-backed repository. Every query filters by user_id in addition to
 * RLS, so an accidental filter bug still cannot cross accounts.
 */
export function createSupabaseFixesRepository(client: SupabaseClient): FixesRepository {
  return {
    async list(userId: string): Promise<Fix[]> {
      const { data, error } = await client
        .from('fixes')
        .select(FIX_SELECT_COLUMNS)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw databaseError('list', error.message);
      return ((data ?? []) as unknown as DbFixRow[]).map(mapDbFixRow);
    },

    async findById(userId: string, id: string): Promise<Fix | null> {
      const { data, error } = await client
        .from('fixes')
        .select(FIX_SELECT_COLUMNS)
        .eq('user_id', userId)
        .eq('id', id)
        .maybeSingle();

      if (error) throw databaseError('lookup', error.message);
      return data ? mapDbFixRow(data as unknown as DbFixRow) : null;
    },

    async create(userId: string, draft: FixDraft, embedding: readonly number[]): Promise<Fix> {
      const { data, error } = await client
        .from('fixes')
        .insert(mapDraftToDbInsert(userId, draft, embedding))
        .select(FIX_SELECT_COLUMNS)
        .single();

      if (error) throw databaseError('insert', error.message);
      if (!data) throw databaseError('insert', 'no row returned');
      return mapDbFixRow(data as unknown as DbFixRow);
    },

    async update(
      userId: string,
      id: string,
      draft: FixDraft,
      embedding?: readonly number[],
    ): Promise<Fix | null> {
      const { data, error } = await client
        .from('fixes')
        .update(mapDraftToDbUpdate(draft, embedding))
        .eq('user_id', userId)
        .eq('id', id)
        .select(FIX_SELECT_COLUMNS)
        .maybeSingle();

      if (error) throw databaseError('update', error.message);
      return data ? mapDbFixRow(data as unknown as DbFixRow) : null;
    },

    async remove(userId: string, id: string): Promise<boolean> {
      const { data, error } = await client
        .from('fixes')
        .delete()
        .eq('user_id', userId)
        .eq('id', id)
        .select('id');

      if (error) throw databaseError('delete', error.message);
      return ((data ?? []) as unknown[]).length > 0;
    },
  };
}
