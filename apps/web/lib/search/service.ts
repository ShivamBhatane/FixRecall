import type { Fix, SearchRequest, SearchResponse, SearchResult } from '@fixrecall/shared';

import {
  EmbeddingUnavailableError,
  GeminiConfigError,
  type EmbeddingProvider,
} from '@/lib/embeddings';

import { reciprocalRankFusion } from './ranking';
import type { SearchRepository } from './repository';
import { buildSnippet } from './snippet';

const CANDIDATE_LIMIT_MIN = 20;
const CANDIDATE_LIMIT_MAX = 50;

export interface SearchService {
  search(userId: string, request: SearchRequest): Promise<SearchResponse>;
  recordClick(userId: string, searchId: string, clickedId: string): Promise<boolean>;
}

function isEmbeddingFallbackError(error: unknown): boolean {
  return error instanceof EmbeddingUnavailableError || error instanceof GeminiConfigError;
}

function candidateLimit(limit: number): number {
  return Math.min(CANDIDATE_LIMIT_MAX, Math.max(CANDIDATE_LIMIT_MIN, limit * 2));
}

function toSearchResults(
  fixes: readonly Fix[],
  rankedIds: readonly { id: string; score: number }[],
  query: string,
  limit: number,
): SearchResult[] {
  const byId = new Map(fixes.map((fix) => [fix.id, fix]));
  const results: SearchResult[] = [];

  for (const { id, score } of rankedIds) {
    if (results.length >= limit) break;
    const fix = byId.get(id);
    if (!fix) continue;

    results.push({
      id: fix.id,
      title: fix.title,
      snippet: buildSnippet(fix, query),
      errorText: fix.errorText,
      solutionText: fix.solutionText,
      sourceDomain: fix.sourceDomain,
      sourceUrl: fix.sourceUrl,
      tags: fix.tags,
      createdAt: fix.createdAt,
      score,
    });
  }

  return results;
}

async function runSearch(
  repository: SearchRepository,
  embedder: Pick<EmbeddingProvider, 'embedQuery'>,
  userId: string,
  request: SearchRequest,
): Promise<SearchResult[]> {
  const query = request.query;
  const limit = request.limit;
  const candidates = candidateLimit(limit);

  if (request.mode === 'keyword') {
    const keywordFixes = await repository.keywordSearch(userId, query, candidates);
    const ranked = reciprocalRankFusion(
      keywordFixes.map((fix) => fix.id),
      [],
    );
    return toSearchResults(keywordFixes, ranked, query, limit);
  }

  if (request.mode === 'vector') {
    const embedding = await embedder.embedQuery(query);
    const vectorFixes = await repository.vectorSearch(userId, embedding, candidates);
    const ranked = reciprocalRankFusion(
      [],
      vectorFixes.map((fix) => fix.id),
    );
    return toSearchResults(vectorFixes, ranked, query, limit);
  }

  const keywordPromise = repository.keywordSearch(userId, query, candidates);
  let keywordFixes: Fix[];
  let vectorFixes: Fix[] = [];

  try {
    const [keywordRows, embedding] = await Promise.all([
      keywordPromise,
      embedder.embedQuery(query),
    ]);
    keywordFixes = keywordRows;
    vectorFixes = await repository.vectorSearch(userId, embedding, candidates);
  } catch (error) {
    if (!isEmbeddingFallbackError(error)) throw error;
    console.warn(
      '[FixRecall] Query embedding failed; returning keyword-only search results.',
      error,
    );
    keywordFixes = await keywordPromise;
  }

  const fixes = [...keywordFixes, ...vectorFixes];
  const ranked = reciprocalRankFusion(
    keywordFixes.map((fix) => fix.id),
    vectorFixes.map((fix) => fix.id),
  );
  return toSearchResults(fixes, ranked, query, limit);
}

/**
 * Click logging is best effort: a search should still return its results if
 * the analytics insert fails, just without a searchId for later click tracking.
 */
async function recordSearchEvent(
  repository: SearchRepository,
  userId: string,
  query: string,
  results: readonly SearchResult[],
): Promise<string | null> {
  try {
    return await repository.recordSearch(
      userId,
      query,
      results.map((result) => result.id),
    );
  } catch (error) {
    console.warn('[FixRecall] Could not record the search event.', error);
    return null;
  }
}

export function createSearchService(
  repository: SearchRepository,
  embedder: Pick<EmbeddingProvider, 'embedQuery'>,
): SearchService {
  return {
    async search(userId: string, request: SearchRequest): Promise<SearchResponse> {
      const results = await runSearch(repository, embedder, userId, request);
      const searchId = await recordSearchEvent(repository, userId, request.query, results);
      return { results, searchId };
    },

    recordClick(userId: string, searchId: string, clickedId: string): Promise<boolean> {
      return repository.recordClick(userId, searchId, clickedId);
    },
  };
}
