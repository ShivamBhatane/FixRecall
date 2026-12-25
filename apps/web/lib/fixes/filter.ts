import type { Fix } from '@fixrecall/shared';

export const ALL_TAGS = '';
export const ALL_DOMAINS = '';

export interface FixFilters {
  tag: string;
  domain: string;
}

/** Unique tags across the loaded fixes, sorted alphabetically. */
export function collectTagOptions(fixes: readonly Fix[]): string[] {
  const tags = new Set<string>();
  for (const fix of fixes) {
    for (const tag of fix.tags) tags.add(tag);
  }
  return [...tags].sort((a, b) => a.localeCompare(b));
}

/** Unique non-empty source domains across the loaded fixes, sorted alphabetically. */
export function collectDomainOptions(fixes: readonly Fix[]): string[] {
  const domains = new Set<string>();
  for (const fix of fixes) {
    if (fix.sourceDomain) domains.add(fix.sourceDomain);
  }
  return [...domains].sort((a, b) => a.localeCompare(b));
}

export function filterFixes(fixes: readonly Fix[], filters: FixFilters): Fix[] {
  return fixes.filter((fix) => {
    if (filters.tag && !fix.tags.includes(filters.tag)) return false;
    if (filters.domain && fix.sourceDomain !== filters.domain) return false;
    return true;
  });
}

/**
 * Turns the comma-separated tag input into clean tag values: trims whitespace,
 * drops a leading "#", removes blanks, and de-duplicates while keeping order.
 */
export function parseTagInput(value: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];

  for (const raw of value.split(',')) {
    const tag = raw.trim().replace(/^#+/, '').trim();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    tags.push(tag);
  }

  return tags;
}
