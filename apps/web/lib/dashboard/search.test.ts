import { describe, expect, it } from 'vitest';

import { getSearchCopyText, normalizeSearchQuery, splitHighlightedText } from './search';

describe('normalizeSearchQuery', () => {
  it('collapses whitespace and trims the query', () => {
    expect(normalizeSearchQuery('  browser   refuses  my API call  ')).toBe(
      'browser refuses my API call',
    );
    expect(normalizeSearchQuery('   ')).toBe('');
  });
});

describe('getSearchCopyText', () => {
  const base = {
    title: 'Fix CORS',
    errorText: 'Blocked by CORS',
    solutionText: 'Add the origin to the allowlist',
    snippet: 'Add the origin...',
  };

  it('prefers the solution, then error text, snippet, and title', () => {
    expect(getSearchCopyText(base)).toBe('Add the origin to the allowlist');
    expect(getSearchCopyText({ ...base, solutionText: '  ' })).toBe('Blocked by CORS');
    expect(getSearchCopyText({ ...base, solutionText: '', errorText: '' })).toBe(
      'Add the origin...',
    );
    expect(getSearchCopyText({ ...base, solutionText: '', errorText: '', snippet: '' })).toBe(
      'Fix CORS',
    );
  });
});

describe('splitHighlightedText', () => {
  it('highlights matching search terms case-insensitively', () => {
    expect(splitHighlightedText('CORS blocked the API call', 'cors api')).toEqual([
      { text: 'CORS', highlight: true },
      { text: ' blocked the ', highlight: false },
      { text: 'API', highlight: true },
      { text: ' call', highlight: false },
    ]);
  });

  it('returns plain text when there are no search terms', () => {
    expect(splitHighlightedText('Plain text', '')).toEqual([
      { text: 'Plain text', highlight: false },
    ]);
  });
});
