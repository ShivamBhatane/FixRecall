import { authenticateRequest } from '@/lib/api-auth';
import { createGeminiEmbeddingProvider } from '@/lib/embeddings';
import { fixesRateLimiter } from '@/lib/fixes/defaults';
import { createUserSupabaseClient } from '@/lib/supabase/user-client';

import type { SearchHandlerDeps } from './handlers';
import { createCachedQueryEmbedder } from './query-embedding-cache';
import { createSupabaseSearchRepository } from './repository';
import { createSearchService } from './service';

const globalSearch = globalThis as typeof globalThis & {
  __fixRecallQueryEmbedder?: (text: string) => Promise<number[]>;
};

/**
 * Shared across requests and preserved across dev hot reloads. Only the query
 * embedding is cached; retrieved fixes are always fetched fresh.
 */
export const cachedQueryEmbedder =
  globalSearch.__fixRecallQueryEmbedder ??
  createCachedQueryEmbedder({
    embedQuery: (text) => createGeminiEmbeddingProvider().embedQuery(text),
  });

globalSearch.__fixRecallQueryEmbedder = cachedQueryEmbedder;

export function createDefaultSearchDeps(): SearchHandlerDeps {
  return {
    authenticate: authenticateRequest,
    rateLimiter: fixesRateLimiter,
    createService(accessToken: string) {
      const client = createUserSupabaseClient(accessToken);
      const repository = createSupabaseSearchRepository(client);
      return createSearchService(repository, { embedQuery: cachedQueryEmbedder });
    },
  };
}
