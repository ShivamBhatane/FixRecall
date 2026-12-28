import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { getSupabaseAdminConfig } from '@/lib/supabase/config';

export class AccountDeletionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AccountDeletionError';
  }
}

export interface AccountDeleter {
  deleteUser(userId: string): Promise<void>;
}

export type AdminClientFactory = () => SupabaseClient;

function createAdminClient(): SupabaseClient {
  const { url, secretKey } = getSupabaseAdminConfig();

  return createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

/**
 * Deletes a Supabase Auth user with the admin API. Deleting auth.users
 * cascades to fixes and search_events through their foreign keys.
 */
export function createSupabaseAccountDeleter(
  createAdmin: AdminClientFactory = createAdminClient,
): AccountDeleter {
  return {
    async deleteUser(userId: string): Promise<void> {
      const client = createAdmin();
      const { error } = await client.auth.admin.deleteUser(userId);
      if (error) throw new AccountDeletionError(error.message);
    },
  };
}
