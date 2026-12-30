import { extractSearchTerms, type SearchResult } from '@fixrecall/shared';

export const SEARCH_DEBOUNCE_MS = 350;

export function normalizeSearchQuery(query: string): string {
  return query.replace(/\s+/g, ' ').trim();
}

/** Text placed on the clipboard by a search result's Copy button. */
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

export interface HighlightSegment {
  text: string;
  highlight: boolean;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Splits text into plain and highlighted segments for every search term.
 * Matching is case-insensitive, longest term first, and safe for terms that
 * contain regex characters.
 */
export function splitHighlightedText(text: string, query: string): HighlightSegment[] {
  if (!text) return [];

  const terms = extractSearchTerms(query).sort((a, b) => b.length - a.length);
  if (terms.length === 0) return [{ text, highlight: false }];

  const matcher = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi');
  const termSet = new Set(terms);
  const segments: HighlightSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(matcher)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, index), highlight: false });
    }
    segments.push({ text: match[0], highlight: termSet.has(match[0].toLowerCase()) });
    lastIndex = index + match[0].length;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), highlight: false });
  }

  return segments.length > 0 ? segments : [{ text, highlight: false }];
}
