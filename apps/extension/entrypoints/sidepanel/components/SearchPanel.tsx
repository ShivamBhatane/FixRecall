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
            className="rounded bg-secondary px-0.5 text-foreground"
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
      className="flex items-center justify-center gap-2.5 rounded-xl border border-secondary bg-card px-4 py-6 text-xs text-dim"
      role="status"
    >
      <span
        className="h-4 w-4 animate-spin rounded-full border-2 border-dim border-t-foreground"
        aria-hidden="true"
      />
      Searching your fixes...
    </div>
  );
}

function SearchErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-secondary bg-secondary/40 px-4 py-6 text-center"
    >
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-foreground">
        <AlertCircleIcon className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-foreground">Could not search your fixes</h3>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-dim/90">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 inline-flex items-center justify-center rounded-lg bg-secondary px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-sm transition hover:bg-dim focus:outline-none focus-visible:ring-2 focus-visible:ring-dim focus-visible:ring-offset-2"
      >
        Retry
      </button>
    </div>
  );
}

function NoResultsState({ query }: { query: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-secondary bg-card/50 px-4 py-7 text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-foreground">
        <SearchIcon className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-foreground">No matching fixes</h3>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-dim">
        Nothing matched &quot;{query}&quot;. Try different words, or search for an exact error code
        you saved.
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

  return (
    <article
      id={`search-result-${index}`}
      aria-current={active ? 'true' : undefined}
      className={`rounded-xl border bg-card p-3.5 shadow-sm transition ${
        active
          ? 'border-dim ring-1 ring-foreground'
          : 'border-secondary hover:border-dim hover:shadow-md'
      }`}
    >
      <h3 className="text-sm font-semibold leading-snug text-foreground">{result.title}</h3>

      <p className="mt-1 text-[11px] text-dim">
        {result.sourceUrl ? domain || 'Source' : 'Manual entry'}
        {result.sourceUrl ? <span aria-hidden="true"> · </span> : null}
        <time dateTime={result.createdAt}>{formatSavedDate(result.createdAt)}</time>
      </p>

      {result.snippet ? (
        <p className="mt-2.5 whitespace-pre-wrap break-words rounded-lg bg-secondary/30 px-2.5 py-2 text-xs leading-relaxed text-foreground">
          <HighlightedText text={result.snippet} query={query} />
        </p>
      ) : null}

      {result.tags.length > 0 ? (
        <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Tags">
          {result.tags.map((tag) => (
            <li
              key={tag}
              className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-foreground ring-1 ring-dim/50"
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
          className="inline-flex items-center gap-1.5 rounded-lg border border-secondary bg-card px-2.5 py-1.5 text-[11px] font-semibold text-dim transition hover:bg-secondary hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-dim"
        >
          {copyLabel === 'Copied' ? (
            <CheckCircleIcon className="h-3.5 w-3.5 text-foreground" />
          ) : (
            <CopyIcon className="h-3.5 w-3.5" />
          )}
          {copyLabel}
        </button>

        {result.sourceUrl ? (
          <a
            href={result.sourceUrl}
            target="_blank"
            rel="noreferrer"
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-secondary bg-card px-2.5 py-1.5 text-[11px] font-semibold text-dim transition hover:bg-secondary/50 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-dim"
          >
            Open source
            <ExternalLinkIcon className="h-3.5 w-3.5" />
          </a>
        ) : (
          <span className="text-[11px] text-dim">No source link</span>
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
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-dim" />
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search by meaning or exact error code"
          aria-label="Search saved fixes"
          className="w-full rounded-xl border border-secondary bg-card py-2.5 pl-9 pr-9 text-sm text-foreground shadow-sm outline-none transition placeholder:text-dim/60 focus:border-dim focus:ring-2 focus:ring-dim/20"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onQueryChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-dim transition hover:bg-secondary hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-dim"
          >
            <XIcon className="h-4 w-4" />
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
                <h2 className="text-sm font-semibold text-foreground">Search results</h2>
                <p className="text-xs text-dim">Ranked by meaning and exact words.</p>
              </div>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-foreground">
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

            <p className="px-0.5 text-center text-[10px] text-dim">
              Arrow keys to move · Enter to open source · Esc to clear
            </p>
          </div>
        )
      ) : null}
    </section>
  );
}
