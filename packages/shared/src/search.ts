import { z } from 'zod';

import { sourceUrlSchema, tagSchema } from './fix';

export const MAX_SEARCH_QUERY_LENGTH = 500;
export const DEFAULT_SEARCH_LIMIT = 10;
export const MAX_SEARCH_LIMIT = 25;

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'for',
  'from',
  'how',
  'i',
  'in',
  'is',
  'it',
  'my',
  'of',
  'on',
  'or',
  'that',
  'the',
  'this',
  'to',
  'was',
  'what',
  'when',
  'where',
  'which',
  'who',
  'why',
  'will',
  'with',
]);

/**
 * Splits a search query into lowercase terms for highlighting and snippets.
 * Keeps underscores so exact error codes such as ERR_CONNECTION_REFUSED stay
 * intact, and drops short/common words that would make highlights noisy.
 */
export function extractSearchTerms(query: string): string[] {
  const tokens = query.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [];
  const seen = new Set<string>();
  const terms: string[] = [];

  for (const token of tokens) {
    if (token.length < 2 || STOP_WORDS.has(token) || seen.has(token)) continue;
    seen.add(token);
    terms.push(token);
  }

  return terms;
}

export const searchModeSchema = z.enum(['hybrid', 'keyword', 'vector']);

export const searchRequestSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, 'Enter something to search for')
    .max(
      MAX_SEARCH_QUERY_LENGTH,
      `Search query can be at most ${MAX_SEARCH_QUERY_LENGTH} characters`,
    ),
  limit: z.number().int().min(1).max(MAX_SEARCH_LIMIT).default(DEFAULT_SEARCH_LIMIT),
  mode: searchModeSchema.default('hybrid'),
});

export const searchResultSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  snippet: z.string(),
  errorText: z.string(),
  solutionText: z.string(),
  sourceDomain: z.string(),
  sourceUrl: sourceUrlSchema,
  tags: z.array(tagSchema),
  createdAt: z.iso.datetime({ offset: true }),
  score: z.number(),
});

export const searchResponseSchema = z.object({
  results: z.array(searchResultSchema),
  searchId: z.uuid().nullable(),
});

export const searchClickRequestSchema = z.object({
  searchId: z.uuid(),
  clickedId: z.uuid(),
});

export type SearchMode = z.infer<typeof searchModeSchema>;
export type SearchRequestInput = z.input<typeof searchRequestSchema>;
export type SearchRequest = z.output<typeof searchRequestSchema>;
export type SearchResult = z.infer<typeof searchResultSchema>;
export type SearchResponse = z.infer<typeof searchResponseSchema>;
export type SearchClickRequest = z.infer<typeof searchClickRequestSchema>;
