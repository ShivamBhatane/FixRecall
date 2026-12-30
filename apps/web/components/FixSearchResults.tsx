'use client';

import { useEffect, useRef, useState } from 'react';

import type { SearchResult } from '@fixrecall/shared';

import { CheckCircleIcon, CopyIcon, ExternalLinkIcon, SearchIcon } from '@/components/Icons';
import { getSearchCopyText, splitHighlightedText } from '@/lib/dashboard/search';

interface FixSearchResultsProps {
  query: string;
  results: SearchResult[];
  loading: boolean;
  error: string | null;
  onRetry(): void;
  onResultClick(id: string): void;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  return (
    <>
      {splitHighlightedText(text, query).map((segment, index) =>
        segment.highlight ? (
          <mark
            key={`${index}-${segment.text}`}
            className="rounded bg-[var(--fr-mark-bg)] px-0.5 text-[var(--fr-text)]"
          >
            {segment.text}
          </mark>
        ) : (
          <span key={`${index}-${segment.text}`}>{segment.text}</span>
        ),
      )}
    </>
  );
}

async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (error) {
    console.warn('[FixRecall] Clipboard API failed, trying a fallback.', error);
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();

  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    textarea.remove();
  }
}

function SearchLoadingState() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2.5 rounded-xl border border-[var(--fr-border)] bg-[var(--fr-card)] px-4 py-8 text-xs text-[var(--fr-text-muted)] shadow-[var(--fr-shadow-card)]"
    >
      <span
        className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--fr-border-strong)] border-t-[var(--fr-accent)]"
        aria-hidden="true"
      />
      Searching your fixes...
    </div>
  );
}

function SearchErrorState({ message, onRetry }: { message: string; onRetry(): void }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-[var(--fr-danger-border)] bg-[var(--fr-danger-soft)] px-4 py-6 text-center text-[var(--fr-danger-ink)]"
    >
      <p className="text-sm font-semibold">Could not search your fixes</p>
      <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed opacity-90">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex h-8 items-center justify-center rounded-lg bg-[var(--fr-danger)] px-3.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-[var(--fr-danger-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-danger)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fr-page)]"
      >
        Retry
      </button>
    </div>
  );
}

function SearchEmptyState({ query }: { query: string }) {
  return (
    <div className="rounded-xl border border-dashed border-[var(--fr-border-strong)] bg-[var(--fr-card)] px-4 py-8 text-center shadow-[var(--fr-shadow-card)]">
      <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--fr-border)] bg-[var(--fr-raised)] text-[var(--fr-text-secondary)]">
        <SearchIcon className="h-4 w-4" />
      </div>
      <p className="mt-3 text-sm font-medium text-[var(--fr-text)]">No matching fixes</p>
      <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[var(--fr-text-secondary)]">
        Nothing matched &quot;{query}&quot;. Try describing the problem in different words, or paste
        the exact error code you saved.
      </p>
    </div>
  );
}

export function FixSearchResults({
  query,
  results,
  loading,
  error,
  onRetry,
  onResultClick,
}: FixSearchResultsProps) {
  const [copyFeedback, setCopyFeedback] = useState<{ id: string; copied: boolean } | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  function showCopyFeedback(id: string, copied: boolean) {
    setCopyFeedback({ id, copied });
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopyFeedback(null), 1500);
  }

  async function copyResult(result: SearchResult) {
    const copied = await writeClipboard(getSearchCopyText(result));
    showCopyFeedback(result.id, copied);
    if (copied) onResultClick(result.id);
  }

  if (loading) return <SearchLoadingState />;
  if (error) return <SearchErrorState message={error} onRetry={onRetry} />;
  if (results.length === 0) return <SearchEmptyState query={query} />;

  return (
    <div className="space-y-3" aria-label="Search results">
      <div className="flex items-end justify-between gap-2 px-0.5">
        <div>
          <h2 className="text-sm font-semibold text-[var(--fr-text)]">Search results</h2>
          <p className="text-xs text-[var(--fr-text-muted)]">Ranked by meaning and exact words</p>
        </div>
        <span
          aria-label={`${results.length} matching ${results.length === 1 ? 'fix' : 'fixes'}`}
          className="font-mono text-xs font-medium tabular-nums text-[var(--fr-text-muted)]"
        >
          {results.length}
        </span>
      </div>

      <ul className="space-y-3">
        {results.map((result) => {
          const titleId = `search-result-title-${result.id}`;
          const copied =
            copyFeedback?.id === result.id
              ? copyFeedback.copied
                ? 'Copied'
                : 'Copy failed'
              : 'Copy';

          return (
            <li key={result.id}>
              <article
                aria-labelledby={titleId}
                className="rounded-xl border border-[var(--fr-border)] bg-[var(--fr-card)] p-5 shadow-[var(--fr-shadow-card)]"
              >
                <h3
                  id={titleId}
                  className="break-words text-[15px] font-semibold leading-snug tracking-[-0.01em] text-[var(--fr-text)]"
                >
                  {result.title}
                </h3>

                <p className="mt-1 text-xs tabular-nums text-[var(--fr-text-muted)]">
                  <span className={result.sourceUrl ? 'font-mono' : undefined}>
                    {result.sourceUrl ? result.sourceDomain || 'Source' : 'Manual entry'}
                  </span>
                  <span aria-hidden="true"> &middot; </span>
                  <time dateTime={result.createdAt}>Saved {formatDate(result.createdAt)}</time>
                </p>

                {result.snippet ? (
                  <p className="mt-2.5 whitespace-pre-wrap break-words rounded-lg border border-[var(--fr-border)] border-l-2 border-l-[var(--fr-success)] bg-[var(--fr-code)] px-3 py-2 text-xs leading-relaxed text-[var(--fr-text-secondary)]">
                    <HighlightedText text={result.snippet} query={query} />
                  </p>
                ) : null}

                {result.tags.length > 0 ? (
                  <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Tags">
                    {result.tags.map((tag) => (
                      <li
                        key={tag}
                        className="rounded-md border border-[var(--fr-border)] bg-[var(--fr-raised)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--fr-text-secondary)]"
                      >
                        #{tag}
                      </li>
                    ))}
                  </ul>
                ) : null}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void copyResult(result);
                    }}
                    aria-label={copied === 'Copy' ? `Copy solution for ${result.title}` : undefined}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--fr-border)] bg-[var(--fr-raised)] px-2.5 text-xs font-medium text-[var(--fr-text)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--fr-border-strong)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)]"
                  >
                    {copied === 'Copied' ? (
                      <CheckCircleIcon className="h-3.5 w-3.5 text-[var(--fr-success-ink)]" />
                    ) : (
                      <CopyIcon className="h-3.5 w-3.5 text-[var(--fr-text-secondary)]" />
                    )}
                    {copied}
                  </button>

                  {result.sourceUrl ? (
                    <a
                      href={result.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open source for ${result.title}`}
                      onClick={() => onResultClick(result.id)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--fr-border)] bg-[var(--fr-card)] px-2.5 text-xs font-medium text-[var(--fr-accent-ink)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--fr-border-strong)] hover:bg-[var(--fr-raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)]"
                    >
                      Open source
                      <ExternalLinkIcon className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <span className="text-[11px] text-[var(--fr-text-muted)]">No source link</span>
                  )}
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
