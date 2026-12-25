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
            className="rounded bg-amber-200/70 px-0.5 text-slate-900"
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
      className="flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-6 text-xs text-slate-500"
      role="status"
    >
      <span
        className="h-4 w-4 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600"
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
      className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-6 text-center"
    >
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-rose-100 text-rose-500">
        <AlertCircleIcon className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-rose-800">Could not search your fixes</h3>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-rose-600">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 inline-flex items-center justify-center rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2"
      >
        Retry
      </button>
    </div>
  );
}

function NoResultsState({ query }: { query: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-4 py-7 text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 text-indigo-500">
        <SearchIcon className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-800">No matching fixes</h3>
      <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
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
      className={`rounded-xl border bg-white p-3.5 shadow-sm transition ${
        active
          ? 'border-indigo-400 ring-2 ring-indigo-200'
          : 'border-slate-200 hover:border-indigo-200 hover:shadow-md'
      }`}
    >
      <h3 className="text-sm font-semibold leading-snug text-slate-900">{result.title}</h3>

      <p className="mt-1 text-[11px] text-slate-500">
        {result.sourceUrl ? domain || 'Source' : 'Manual entry'}
        {result.sourceUrl ? <span aria-hidden="true"> · </span> : null}
        <time dateTime={result.createdAt}>{formatSavedDate(result.createdAt)}</time>
      </p>

      {result.snippet ? (
        <p className="mt-2.5 whitespace-pre-wrap break-words rounded-lg bg-slate-50 px-2.5 py-2 text-xs leading-relaxed text-slate-700">
          <HighlightedText text={result.snippet} query={query} />
        </p>
      ) : null}

      {result.tags.length > 0 ? (
        <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Tags">
          {result.tags.map((tag) => (
            <li
              key={tag}
              className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700"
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
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          {copyLabel === 'Copied' ? (
            <CheckCircleIcon className="h-3.5 w-3.5 text-emerald-600" />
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 transition hover:bg-indigo-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            Open source
            <ExternalLinkIcon className="h-3.5 w-3.5" />
          </a>
        ) : (
          <span className="text-[11px] text-slate-400">No source link</span>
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
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search by meaning or exact error code"
          aria-label="Search saved fixes"
          className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-9 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
        />
        {query ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onQueryChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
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
                <h2 className="text-sm font-semibold text-slate-900">Search results</h2>
                <p className="text-xs text-slate-500">Ranked by meaning and exact words.</p>
              </div>
              <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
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

            <p className="px-0.5 text-center text-[10px] text-slate-400">
              Arrow keys to move · Enter to open source · Esc to clear
            </p>
          </div>
        )
      ) : null}
    </section>
  );
}
