import { describe, expect, it } from 'vitest';

import { splitHighlightedText } from './highlight';

function highlighted(query: string, text: string): string[] {
  return splitHighlightedText(text, query)
    .filter((segment) => segment.highlight)
    .map((segment) => segment.text);
}

function joined(query: string, text: string): string {
  return splitHighlightedText(text, query)
    .map((segment) => segment.text)
    .join('');
}

describe('splitHighlightedText', () => {
  it('highlights matching words case-insensitively and preserves all text', () => {
    const text = 'Blocked by CORS policy when calling the API';
    const segments = splitHighlightedText(text, 'cors api');

    expect(highlighted('cors api', text)).toEqual(['CORS', 'API']);
    expect(joined('cors api', text)).toBe(text);
    expect(segments.some((segment) => !segment.highlight)).toBe(true);
  });

  it('keeps exact error codes with underscores intact', () => {
    const text = 'Chrome shows ERR_CONNECTION_REFUSED on localhost';
    expect(highlighted('ERR_CONNECTION_REFUSED', text)).toEqual(['ERR_CONNECTION_REFUSED']);
    expect(joined('ERR_CONNECTION_REFUSED', text)).toBe(text);
  });

  it('ignores punctuation in the query instead of treating it as a pattern', () => {
    const text = 'Error: [CORS] (blocked) + retry?';
    const query = '[cors] (blocked) + retry?';
    expect(highlighted(query, text)).toEqual(['CORS', 'blocked', 'retry']);
    expect(joined(query, text)).toBe(text);
  });

  it('prefers the longest matching term and searches for the query', () => {
    const text = 'cors error and cors preflight';
    expect(highlighted('cors cors preflight', text)).toEqual(['cors', 'cors', 'preflight']);
  });

  it('returns plain text for an empty query, stop-word-only query, or empty text', () => {
    expect(splitHighlightedText('Some text', '')).toEqual([
      { text: 'Some text', highlight: false },
    ]);
    expect(splitHighlightedText('Some text', 'the and with')).toEqual([
      { text: 'Some text', highlight: false },
    ]);
    expect(splitHighlightedText('', 'cors')).toEqual([]);
  });
});
