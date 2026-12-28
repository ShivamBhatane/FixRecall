import { describe, expect, it } from 'vitest';

import { averageEmbeddings, buildEmbeddingText, chunkText, type EmbeddingTextFields } from './text';

const fields: EmbeddingTextFields = {
  title: 'Fix CORS error',
  errorText: 'Blocked by CORS policy',
  solutionText: 'Add the origin to the allowlist',
  note: 'Happened on localhost',
};

describe('buildEmbeddingText', () => {
  it('combines the fix fields with section labels', () => {
    expect(buildEmbeddingText(fields)).toBe(
      'Title: Fix CORS error\n\nError: Blocked by CORS policy\n\nSolution: Add the origin to the allowlist\n\nNote: Happened on localhost',
    );
  });

  it('omits empty sections and trims values', () => {
    expect(
      buildEmbeddingText({
        title: '  Manual fix  ',
        errorText: '   ',
        solutionText: '',
        note: '  remember this  ',
      }),
    ).toBe('Title: Manual fix\n\nNote: remember this');
  });
});

describe('chunkText', () => {
  it('returns an empty list for blank text and one chunk for short text', () => {
    expect(chunkText('   ')).toEqual([]);
    expect(chunkText('short text')).toEqual(['short text']);
  });

  it('splits long text into bounded overlapping chunks', () => {
    const words = Array.from({ length: 120 }, (_, index) => `word-${index}`).join(' ');
    const chunks = chunkText(words, 120, 20);

    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(120);
      expect(chunk.length).toBeGreaterThan(0);
    }
    expect(chunks[0]).toContain('word-0');
    expect(chunks.at(-1)).toContain('word-119');
  });

  it('hard-cuts text without whitespace and validates limits', () => {
    const chunks = chunkText('x'.repeat(25), 10, 2);
    expect(chunks.length).toBe(3);
    expect(chunks.every((chunk) => chunk.length <= 10)).toBe(true);
    expect(chunks.join('').replaceAll('x', '')).toBe('');

    expect(() => chunkText('abc', 0)).toThrow(RangeError);
    expect(() => chunkText('abc', 10, 10)).toThrow(RangeError);
    expect(() => chunkText('abc', 10, -1)).toThrow(RangeError);
  });
});

describe('averageEmbeddings', () => {
  it('averages vectors and normalizes the result to unit length', () => {
    const result = averageEmbeddings(
      [
        [1, 0, 0],
        [1, 0, 0],
      ],
      3,
    );

    expect(result).toEqual([1, 0, 0]);
  });

  it('averages then normalizes mixed directions', () => {
    const result = averageEmbeddings(
      [
        [1, 0],
        [0, 1],
      ],
      2,
    );

    const expected = 1 / Math.sqrt(2);
    expect(result[0]).toBeCloseTo(expected);
    expect(result[1]).toBeCloseTo(expected);
  });

  it('rejects empty, wrong-sized, non-finite, and zero-magnitude vectors', () => {
    expect(() => averageEmbeddings([])).toThrow();
    expect(() => averageEmbeddings([[1, 0]], 3)).toThrow();
    expect(() => averageEmbeddings([[1, Number.NaN]], 2)).toThrow();
    expect(() => averageEmbeddings([[0, 0]], 2)).toThrow();
  });
});
