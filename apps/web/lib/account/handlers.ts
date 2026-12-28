import type { Fix } from '@fixrecall/shared';

import type { ApiAuthResult } from '@/lib/api-auth';
import { apiError, jsonResponse } from '@/lib/api/errors';
import { FixesRepositoryError } from '@/lib/fixes/repository';
import { SupabaseAdminConfigError, SupabaseConfigError } from '@/lib/supabase/config';

import { AccountDeletionError } from './delete';

export interface AccountHandlerDeps {
  authenticate: (request: Request) => Promise<ApiAuthResult>;
  exportFixes: (userId: string, accessToken: string) => Promise<Fix[]>;
  deleteAccount: (userId: string) => Promise<void>;
  now?: () => Date;
}

function handleExportError(error: unknown): Response {
  if (error instanceof SupabaseConfigError) {
    console.error('[FixRecall] Export API is missing Supabase configuration.', error.message);
    return apiError(500, 'server_not_configured', 'Supabase is not configured on the server.');
  }

  if (error instanceof FixesRepositoryError) {
    console.error('[FixRecall] Export database request failed.', error.message);
    return apiError(
      503,
      'database_unavailable',
      'Could not reach the fixes database right now. Please try again.',
    );
  }

  console.error('[FixRecall] Unexpected error while exporting fixes.', error);
  return apiError(
    500,
    'internal_error',
    'Something went wrong while exporting your fixes. Please try again.',
  );
}

function handleDeleteAccountError(error: unknown): Response {
  if (error instanceof SupabaseAdminConfigError) {
    console.error('[FixRecall] Account deletion is missing admin configuration.', error.message);
    return apiError(
      500,
      'server_not_configured',
      'Account deletion is not configured on the server. Add SUPABASE_SECRET_KEY to apps/web/.env.local and restart the dashboard.',
    );
  }

  if (error instanceof SupabaseConfigError) {
    console.error('[FixRecall] Account API is missing Supabase configuration.', error.message);
    return apiError(500, 'server_not_configured', 'Supabase is not configured on the server.');
  }

  if (error instanceof AccountDeletionError) {
    console.error('[FixRecall] Account deletion failed.', error.message);
    return apiError(
      503,
      'account_deletion_failed',
      'Could not delete your account right now. Please try again in a moment.',
    );
  }

  console.error('[FixRecall] Unexpected error while deleting the account.', error);
  return apiError(
    500,
    'internal_error',
    'Something went wrong while deleting your account. Please try again.',
  );
}

export function createAccountHandlers(deps: AccountHandlerDeps) {
  const now = deps.now ?? (() => new Date());

  return {
    async exportData(request: Request): Promise<Response> {
      const auth = await deps.authenticate(request);
      if (!auth.ok) return auth.response;

      try {
        const fixes = await deps.exportFixes(auth.user.id, auth.token);
        const exportedAt = now().toISOString();
        const filename = `fixrecall-export-${exportedAt.slice(0, 10)}.json`;

        return jsonResponse({ exportedAt, fixes }, 200, {
          'Content-Disposition': `attachment; filename="${filename}"`,
        });
      } catch (error) {
        return handleExportError(error);
      }
    },

    async deleteAccount(request: Request): Promise<Response> {
      const auth = await deps.authenticate(request);
      if (!auth.ok) return auth.response;

      try {
        await deps.deleteAccount(auth.user.id);
        return new Response(null, {
          status: 204,
          headers: { 'Cache-Control': 'no-store' },
        });
      } catch (error) {
        return handleDeleteAccountError(error);
      }
    },
  };
}
