import type { SearchResult } from '@fixrecall/shared';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';

import {
  AlertCircleIcon,
  CheckCircleIcon,
  CopyIcon,
  ExternalLinkIcon,
  SearchIcon,
  XIcon,
} from '../../../components/Icons';
import { formatSavedDate, getSourceDomain } from '../../../lib/domain';
import { splitHighlightedText } from '../../../lib/highlight';
import { getSearchCopyText, moveActiveIndex } from '../../../lib/search';

interface SearchPanelProps {
  query: string;
  activeQuery: string;
  results: SearchResult[];
  loading: boolean;
  error: string | null;
  onQueryChange: (value: string) => void;
  onRetry: () => void;
  onResultClick: (resultId: string) => void;
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  return (
    <>
      {splitHighlightedText(text, query).map((segment, index) =>
        segment.highlight ? (
          <mark
            // Segments are ordered and immutable for a given snippet.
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

function openSource(url: string) {
  if (!url) return;
  window.open(url, '_blank', 'noopener,noreferrer');
}

function SearchLoadingState() {
  return (
    <div
      className="flex items-center justify-center gap-2.5 rounded-lg border border-[var(--fr-border)] bg-[var(--fr-card)] px-4 py-6 text-xs text-[var(--fr-text-muted)]"
      role="status"
      aria-live="polite"
    >
      <span
        className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--fr-border-strong)] border-t-[var(--fr-accent)]"
        aria-hidden="true"
      />
      Searching your fixes…
    </div>
  );
}

function SearchErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-[var(--fr-danger-border)] bg-[var(--fr-danger-soft)] px-4 py-6 text-center"
    >
      <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--fr-danger-border)] bg-[var(--fr-card)] text-[var(--fr-danger-ink)]">
        <AlertCircleIcon className="h-4 w-4" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[var(--fr-danger-ink)]">
        Could not search your fixes
      </h3>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-[var(--fr-danger-ink)] opacity-90">
        {message}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 inline-flex h-8 items-center justify-center rounded-lg bg-[var(--fr-danger)] px-3.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-[var(--fr-danger-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-danger)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fr-card)]"
      >
        Retry
      </button>
    </div>
  );
}

function NoResultsState({ query }: { query: string }) {
  return (
    <div className="rounded-xl border border-dashed border-[var(--fr-border-strong)] bg-[var(--fr-card)] px-4 py-7 text-center">
      <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--fr-border)] bg-[var(--fr-raised)] text-[var(--fr-text-secondary)]">
        <SearchIcon className="h-4 w-4" />
      </div>
      <h3 className="mt-3 text-sm font-medium text-[var(--fr-text)]">No matching fixes</h3>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-[var(--fr-text-secondary)]">
        Nothing matched &quot;{query}&quot;. Try describing the problem in different words, or paste
        the exact error code you saved.
      </p>
    </div>
  );
}

interface ResultCardProps {
  result: SearchResult;
  query: string;
  active: boolean;
  index: number;
  copyLabel: string;
  onCopy: (result: SearchResult) => void;
  onResultClick: (resultId: string) => void;
}

function ResultCard({
  result,
  query,
  active,
  index,
  copyLabel,
  onCopy,
  onResultClick,
}: ResultCardProps) {
  const domain = result.sourceDomain || getSourceDomain(result.sourceUrl);
  const titleId = `search-result-title-${index}`;

  return (
    <article
      id={`search-result-${index}`}
      aria-labelledby={titleId}
      aria-current={active ? 'true' : undefined}
      className={`rounded-xl border bg-[var(--fr-card)] p-3.5 shadow-[var(--fr-shadow-card)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        active
          ? 'border-[var(--fr-accent)] ring-2 ring-[var(--fr-accent-soft)]'
          : 'border-[var(--fr-border)] hover:border-[var(--fr-border-strong)]'
      }`}
    >
      <h3
        id={titleId}
        className="break-words text-[13.5px] font-semibold leading-snug text-[var(--fr-text)]"
      >
        {result.title}
      </h3>

      <p className="mt-1 text-[11.5px] tabular-nums text-[var(--fr-text-muted)]">
        <span className={result.sourceUrl ? 'font-mono' : undefined}>
          {result.sourceUrl ? domain || 'Source' : 'Manual entry'}
        </span>
        <span aria-hidden="true"> · </span>
        <time dateTime={result.createdAt}>{formatSavedDate(result.createdAt)}</time>
      </p>

      {result.snippet ? (
        <p className="mt-2.5 whitespace-pre-wrap break-words rounded-lg border border-[var(--fr-border)] border-l-2 border-l-[var(--fr-success)] bg-[var(--fr-code)] px-2.5 py-2 text-xs leading-relaxed text-[var(--fr-text-secondary)]">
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
          onClick={() => onCopy(result)}
          aria-label={copyLabel === 'Copy' ? `Copy solution for ${result.title}` : undefined}
          className="inline-flex h-7 items-center gap-1.5 rounded-[7px] border border-[var(--fr-border)] bg-[var(--fr-raised)] px-2.5 text-xs font-medium text-[var(--fr-text)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--fr-border-strong)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)]"
        >
          {copyLabel === 'Copied' ? (
            <CheckCircleIcon className="h-3.5 w-3.5 text-[var(--fr-success-ink)]" />
          ) : (
            <CopyIcon className="h-3.5 w-3.5 text-[var(--fr-text-secondary)]" />
          )}
          {copyLabel}
        </button>

        {result.sourceUrl ? (
          <a
            href={result.sourceUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open source for ${result.title}`}
            onClick={(event) => {
              event.stopPropagation();
              if (
                result.sourceUrl.startsWith('http://') ||
                result.sourceUrl.startsWith('https://')
              ) {
                event.preventDefault();
                openSource(result.sourceUrl);
              }
              onResultClick(result.id);
            }}
            className="inline-flex h-7 items-center gap-1.5 rounded-[7px] border border-[var(--fr-border)] bg-[var(--fr-card)] px-2.5 text-xs font-medium text-[var(--fr-accent-ink)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--fr-border-strong)] hover:bg-[var(--fr-raised)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)]"
          >
            Open source
            <ExternalLinkIcon className="h-3.5 w-3.5" />
          </a>
        ) : (
          <span className="text-[11px] text-[var(--fr-text-muted)]">No source link</span>
        )}
      </div>
    </article>
  );
}

export function SearchPanel({
  query,
  activeQuery,
  results,
  loading,
  error,
  onQueryChange,
  onRetry,
  onResultClick,
}: SearchPanelProps) {
  const [activeIndex, setActiveIndex] = useState(-1);
  const [copyFeedback, setCopyFeedback] = useState<{ id: string; copied: boolean } | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setActiveIndex(-1);
  }, [results, activeQuery]);

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  useEffect(() => {
    if (activeIndex < 0) return;
    const element = document.getElementById(`search-result-${activeIndex}`);
    if (element && typeof element.scrollIntoView === 'function') {
      element.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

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

  function activateResult(result: SearchResult) {
    if (result.sourceUrl) {
      openSource(result.sourceUrl);
      onResultClick(result.id);
    } else {
      void copyResult(result);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onQueryChange('');
      return;
    }

    if (!activeQuery || loading || error) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => moveActiveIndex(current, 1, results.length));
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => moveActiveIndex(current, -1, results.length));
      return;
    }

    if (event.key === 'Enter') {
      const target = event.target as HTMLElement | null;
      if (target?.closest('button, a')) return;

      const active = activeIndex >= 0 ? results[activeIndex] : undefined;
      if (!active) return;

      event.preventDefault();
      activateResult(active);
    }
  }

  function copyLabelFor(result: SearchResult): string {
    if (!copyFeedback || copyFeedback.id !== result.id) return 'Copy';
    return copyFeedback.copied ? 'Copied' : 'Copy failed';
  }

  return (
    <section aria-label="Search your fixes" className="space-y-3" onKeyDown={handleKeyDown}>
      <div className="relative">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fr-text-muted)]" />
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search fixes or error codes"
          aria-label="Search saved fixes"
          aria-describedby="search-keyboard-hint"
          className="h-[38px] w-full rounded-lg border border-[var(--fr-border-strong)] bg-[var(--fr-card)] pl-9 pr-9 text-[13px] text-[var(--fr-text)] shadow-[var(--fr-shadow-card)] outline-none transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] placeholder:text-[var(--fr-text-muted)] focus:border-[var(--fr-accent)] focus:ring-2 focus:ring-[var(--fr-accent-soft)]"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onQueryChange('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--fr-text-muted)] transition-colors duration-150 hover:bg-[var(--fr-raised)] hover:text-[var(--fr-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)]"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </div>

      {activeQuery ? (
        loading ? (
          <SearchLoadingState />
        ) : error ? (
          <SearchErrorState message={error} onRetry={onRetry} />
        ) : results.length === 0 ? (
          <NoResultsState query={activeQuery} />
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-end justify-between gap-2 px-0.5">
              <div>
                <h2 className="text-sm font-semibold text-[var(--fr-text)]">Search results</h2>
                <p className="text-xs text-[var(--fr-text-muted)]">
                  Ranked by meaning and exact words
                </p>
              </div>
              <span
                aria-label={`${results.length} matching ${results.length === 1 ? 'fix' : 'fixes'}`}
                className="font-mono text-xs font-medium tabular-nums text-[var(--fr-text-muted)]"
              >
                {results.length}
              </span>
            </div>

            <ul className="space-y-2.5" aria-label="Search results">
              {results.map((result, index) => (
                <li key={result.id}>
                  <ResultCard
                    result={result}
                    query={activeQuery}
                    active={index === activeIndex}
                    index={index}
                    copyLabel={copyLabelFor(result)}
                    onCopy={(item) => {
                      void copyResult(item);
                    }}
                    onResultClick={onResultClick}
                  />
                </li>
              ))}
            </ul>

            <p
              id="search-keyboard-hint"
              className="px-0.5 text-center text-[11px] text-[var(--fr-text-muted)]"
            >
              Arrow keys to move · Enter to open source · Esc to clear
            </p>
          </div>
        )
      ) : null}
    </section>
  );
}
