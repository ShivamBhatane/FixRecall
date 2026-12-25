import type { Fix } from '@fixrecall/shared';
import { describe, expect, it } from 'vitest';

import { collectDomainOptions, collectTagOptions, filterFixes, parseTagInput } from './filter';

function makeFix(n: number, overrides: Partial<Fix> = {}): Fix {
  return {
    id: `00000000-0000-4000-8000-00000000000${n}`,
    title: `Fix ${n}`,
    errorText: `Error ${n}`,
    solutionText: `Solution ${n}`,
    note: '',
    sourceUrl: `https://example.com/${n}`,
    sourceDomain: 'example.com',
    tags: [],
    createdAt: '2026-12-24T10:00:00.000Z',
    updatedAt: '2026-12-24T10:00:00.000Z',
    ...overrides,
  };
}

const fixes = [
  makeFix(1, { tags: ['cors', 'http'], sourceDomain: 'developer.mozilla.org' }),
  makeFix(2, { tags: ['postgres', 'cors'], sourceDomain: 'stackoverflow.com' }),
  makeFix(3, { tags: ['git'], sourceDomain: '' }),
];

describe('collectTagOptions', () => {
  it('returns unique sorted tags', () => {
    expect(collectTagOptions(fixes)).toEqual(['cors', 'git', 'http', 'postgres']);
  });

  it('handles no fixes', () => {
    expect(collectTagOptions([])).toEqual([]);
  });
});

describe('collectDomainOptions', () => {
  it('returns unique sorted non-empty domains', () => {
    expect(collectDomainOptions(fixes)).toEqual(['developer.mozilla.org', 'stackoverflow.com']);
  });
});

describe('filterFixes', () => {
  it('returns all fixes when no filters are set', () => {
    expect(filterFixes(fixes, { tag: '', domain: '' })).toHaveLength(3);
  });

  it('filters by tag', () => {
    expect(filterFixes(fixes, { tag: 'cors', domain: '' }).map((fix) => fix.id)).toEqual([
      fixes[0]?.id,
      fixes[1]?.id,
    ]);
  });

  it('filters by domain', () => {
    expect(
      filterFixes(fixes, { tag: '', domain: 'stackoverflow.com' }).map((fix) => fix.id),
    ).toEqual([fixes[1]?.id]);
  });

  it('combines tag and domain filters', () => {
    expect(
      filterFixes(fixes, { tag: 'cors', domain: 'developer.mozilla.org' }).map((fix) => fix.id),
    ).toEqual([fixes[0]?.id]);
    expect(filterFixes(fixes, { tag: 'git', domain: 'stackoverflow.com' })).toEqual([]);
  });
});

describe('parseTagInput', () => {
  it('splits on commas, trims, strips hashes, and removes duplicates', () => {
    expect(parseTagInput(' #cors , supabase, cors, , #http ')).toEqual([
      'cors',
      'supabase',
      'http',
    ]);
  });

  it('returns an empty list for blank input', () => {
    expect(parseTagInput('   ')).toEqual([]);
  });
});
