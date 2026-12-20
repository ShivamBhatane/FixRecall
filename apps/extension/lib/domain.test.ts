import { describe, expect, it } from 'vitest';

import {
  buildPendingCapture,
  formatSavedDate,
  getExcerpt,
  getSourceDomain,
  parseTags,
} from './domain';

describe('getSourceDomain', () => {
  it('returns a clean hostname', () => {
    expect(getSourceDomain('https://www.stackoverflow.com/questions/123')).toBe(
      'stackoverflow.com',
    );
    expect(getSourceDomain('http://localhost:3000/page')).toBe('localhost');
  });

  it('handles empty and invalid URLs', () => {
    expect(getSourceDomain('')).toBe('');
    expect(getSourceDomain('not a url')).toBe('');
  });
});

describe('parseTags', () => {
  it('trims, removes hashes, and deduplicates case-insensitively', () => {
    expect(parseTags(' cors, #API, api,  http  ')).toEqual(['cors', 'API', 'http']);
  });

  it('ignores empty tags', () => {
    expect(parseTags(' , , cors, ')).toEqual(['cors']);
  });

  it('keeps all unique tags so validation can enforce the limit', () => {
    const tags = parseTags(Array.from({ length: 15 }, (_, index) => `tag-${index}`).join(','));

    expect(tags).toHaveLength(15);
  });
});

describe('buildPendingCapture', () => {
  it('builds a capture from a selection and page title', () => {
    const capture = buildPendingCapture({
      selectionText: '  CORS policy blocked my fetch  ',
      pageTitle: '  CORS errors explained  ',
      pageUrl: 'https://www.example.com/cors',
    });

    expect(capture.title).toBe('CORS errors explained');
    expect(capture.errorText).toBe('CORS policy blocked my fetch');
    expect(capture.sourceDomain).toBe('example.com');
    expect(capture.sourceUrl).toBe('https://www.example.com/cors');
    expect(Number.isNaN(new Date(capture.capturedAt).getTime())).toBe(false);
  });

  it('falls back to the domain when the page title is missing', () => {
    const capture = buildPendingCapture({
      selectionText: 'Error text',
      pageUrl: 'https://www.example.com/page',
    });

    expect(capture.title).toBe('Fix from example.com');
  });

  it('truncates long titles to the allowed length', () => {
    const capture = buildPendingCapture({
      selectionText: 'Error text',
      pageTitle: 'x'.repeat(300),
      pageUrl: 'https://example.com',
    });

    expect(capture.title).toHaveLength(200);
  });
});

describe('getExcerpt', () => {
  it('collapses whitespace and truncates long text', () => {
    expect(getExcerpt('  hello\n\nworld  ', 20)).toBe('hello world');
    expect(getExcerpt('abcdefghij', 5)).toBe('abcd…');
  });
});

describe('formatSavedDate', () => {
  it('handles invalid dates gracefully', () => {
    expect(formatSavedDate('not-a-date')).toBe('Unknown date');
  });
});
