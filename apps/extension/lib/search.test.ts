import { describe, expect, it } from 'vitest';

import {
  clampActiveIndex,
  getSearchCopyText,
  moveActiveIndex,
  normalizeSearchQuery,
} from './search';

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

describe('active result index helpers', () => {
  it('clamps indexes to the available results', () => {
    expect(clampActiveIndex(-1, 3)).toBe(0);
    expect(clampActiveIndex(5, 3)).toBe(2);
    expect(clampActiveIndex(1, 3)).toBe(1);
    expect(clampActiveIndex(0, 0)).toBe(-1);
  });

  it('moves up and down with wrapping', () => {
    expect(moveActiveIndex(-1, 1, 3)).toBe(0);
    expect(moveActiveIndex(-1, -1, 3)).toBe(2);
    expect(moveActiveIndex(0, 1, 3)).toBe(1);
    expect(moveActiveIndex(2, 1, 3)).toBe(0);
    expect(moveActiveIndex(0, -1, 3)).toBe(2);
    expect(moveActiveIndex(0, 1, 0)).toBe(-1);
  });
});
