import { authenticateRequest } from '@/lib/api-auth';
import { createGeminiEmbeddingProvider } from '@/lib/embeddings';
import { createRateLimiter, type RateLimiter } from '@/lib/rate-limit';
import { createUserSupabaseClient } from '@/lib/supabase/user-client';

import type { FixesHandlerDeps } from './handlers';
import { createSupabaseFixesRepository } from './repository';
import { createFixesService } from './service';

const FIXES_RATE_LIMIT_PER_MINUTE = 60;

const globalRateLimit = globalThis as typeof globalThis & {
  __fixRecallFixesRateLimiter?: RateLimiter;
};

/**
 * Shared across route modules and preserved across dev hot reloads so
 * /api/fixes and /api/fixes/[id] count against one per-user limit.
 */
export const fixesRateLimiter =
  globalRateLimit.__fixRecallFixesRateLimiter ??
  createRateLimiter({
    limit: FIXES_RATE_LIMIT_PER_MINUTE,
    windowMs: 60_000,
  });

globalRateLimit.__fixRecallFixesRateLimiter = fixesRateLimiter;

export function createDefaultFixesDeps(): FixesHandlerDeps {
  return {
    authenticate: authenticateRequest,
    rateLimiter: fixesRateLimiter,
    createService(accessToken: string) {
      const client = createUserSupabaseClient(accessToken);
      const repository = createSupabaseFixesRepository(client);
      return createFixesService(repository, createGeminiEmbeddingProvider());
    },
  };
}
