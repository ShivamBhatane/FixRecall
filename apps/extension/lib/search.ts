import type { SearchResult } from '@fixrecall/shared';

export const SEARCH_DEBOUNCE_MS = 350;

export function normalizeSearchQuery(query: string): string {
  return query.replace(/\s+/g, ' ').trim();
}

/** Text put on the clipboard by a result card's Copy button. */
export function getSearchCopyText(
  result: Pick<SearchResult, 'title' | 'errorText' | 'solutionText' | 'snippet'>,
): string {
  return (
    result.solutionText.trim() ||
    result.errorText.trim() ||
    result.snippet.trim() ||
    result.title.trim()
  );
}

export function clampActiveIndex(index: number, count: number): number {
  if (count <= 0) return -1;
  return Math.min(Math.max(index, 0), count - 1);
}

/** Moves the active result index, wrapping around the ends of the list. */
export function moveActiveIndex(current: number, delta: number, count: number): number {
  if (count <= 0) return -1;
  if (current < 0) return clampActiveIndex(delta > 0 ? 0 : count - 1, count);
  return (((current + delta) % count) + count) % count;
}
