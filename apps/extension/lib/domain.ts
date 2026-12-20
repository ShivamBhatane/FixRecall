export interface CaptureSource {
  selectionText?: string | undefined;
  pageTitle?: string | undefined;
  pageUrl?: string | undefined;
}

export function getSourceDomain(url: string): string {
  if (!url) return '';

  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];

  for (const rawTag of input.split(',')) {
    const tag = rawTag.trim().replace(/^#+/, '');
    if (!tag) continue;

    const key = tag.toLowerCase();
    if (seen.has(key)) continue;

    seen.add(key);
    tags.push(tag);
  }

  return tags;
}

export function buildPendingCapture(source: CaptureSource): {
  title: string;
  errorText: string;
  sourceUrl: string;
  sourceDomain: string;
  capturedAt: string;
} {
  const sourceUrl = source.pageUrl?.trim() ?? '';
  const sourceDomain = getSourceDomain(sourceUrl);
  const errorText = source.selectionText?.trim() ?? '';
  const pageTitle = source.pageTitle?.trim() ?? '';
  const fallbackTitle = sourceDomain ? `Fix from ${sourceDomain}` : 'Untitled fix';
  const title = (pageTitle || fallbackTitle).slice(0, 200);

  return {
    title,
    errorText,
    sourceUrl,
    sourceDomain,
    capturedAt: new Date().toISOString(),
  };
}

export function getExcerpt(text: string, maxLength = 180): string {
  const compact = text.replace(/\s+/g, ' ').trim();
  if (compact.length <= maxLength) return compact;

  return `${compact.slice(0, maxLength - 1).trimEnd()}…`;
}

export function formatSavedDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Unknown date';

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}
