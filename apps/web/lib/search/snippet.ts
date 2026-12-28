import { extractSearchTerms } from '@fixrecall/shared';

export const DEFAULT_SNIPPET_LENGTH = 220;

export interface SnippetSource {
  title: string;
  errorText: string;
  solutionText: string;
  note: string;
}

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function scoreCandidate(candidate: string, terms: readonly string[]): number {
  if (terms.length === 0) return 0;
  const lower = candidate.toLowerCase();
  return terms.reduce((score, term) => score + (lower.includes(term) ? 1 : 0), 0);
}

function findFirstTermIndex(text: string, terms: readonly string[]): number {
  const lower = text.toLowerCase();
  let first = -1;
  for (const term of terms) {
    const index = lower.indexOf(term);
    if (index >= 0 && (first === -1 || index < first)) first = index;
  }
  return first;
}

function excerptAroundTerms(text: string, terms: readonly string[], maxLength: number): string {
  const clean = normalizeWhitespace(text);
  if (clean.length <= maxLength) return clean;

  const ellipsis = '…';
  const budget = Math.max(1, maxLength - ellipsis.length * 2);
  const matchIndex = findFirstTermIndex(clean, terms);
  let start = 0;

  if (matchIndex >= 0) {
    start = Math.max(0, matchIndex - Math.floor(budget / 3));
    if (start + budget > clean.length) {
      start = Math.max(0, clean.length - budget);
    }
  }

  const end = Math.min(clean.length, start + budget);
  let snippet = clean.slice(start, end).trim();
  if (start > 0) snippet = `${ellipsis}${snippet}`;
  if (end < clean.length) snippet = `${snippet}${ellipsis}`;
  return snippet;
}

/**
 * Picks the most query-relevant field from a fix and returns a short excerpt
 * centered around the first matching term. Falls back to the fix's first
 * non-empty field when nothing matches.
 */
export function buildSnippet(
  fix: SnippetSource,
  query: string,
  maxLength = DEFAULT_SNIPPET_LENGTH,
): string {
  const terms = extractSearchTerms(query);
  // The title is already shown on the result card, so prefer the body fields
  // for the snippet and only fall back to the title when they are all empty.
  const bodyCandidates = [fix.solutionText, fix.errorText, fix.note]
    .map(normalizeWhitespace)
    .filter((candidate) => candidate.length > 0);
  const candidates =
    bodyCandidates.length > 0
      ? bodyCandidates
      : [normalizeWhitespace(fix.title)].filter((candidate) => candidate.length > 0);

  if (candidates.length === 0) return '';

  let best = candidates[0] ?? '';
  let bestScore = -1;
  for (const candidate of candidates) {
    const score = scoreCandidate(candidate, terms);
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
    }
  }

  return excerptAroundTerms(best, terms, maxLength);
}
