import { authenticateRequest } from '@/lib/api-auth';
import { createSupabaseFixesRepository } from '@/lib/fixes/repository';
import { createUserSupabaseClient } from '@/lib/supabase/user-client';

import { createSupabaseAccountDeleter } from './delete';
import type { AccountHandlerDeps } from './handlers';

export function createDefaultAccountDeps(): AccountHandlerDeps {
  return {
    authenticate: authenticateRequest,
    exportFixes(userId: string, accessToken: string) {
      const client = createUserSupabaseClient(accessToken);
      return createSupabaseFixesRepository(client).list(userId);
    },
    deleteAccount(userId: string) {
      return createSupabaseAccountDeleter().deleteUser(userId);
    },
  };
}
