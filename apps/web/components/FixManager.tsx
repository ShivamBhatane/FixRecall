'use client';

import { useEffect, useMemo, useState } from 'react';

import type { Fix, SearchResult } from '@fixrecall/shared';

import { FixCard } from '@/components/FixCard';
import { FixSearchResults } from '@/components/FixSearchResults';
import { SearchIcon, XIcon } from '@/components/Icons';
import {
  ApiClientError,
  deleteFix,
  fetchFixes,
  searchFixes,
  trackSearchClick,
} from '@/lib/dashboard/client-api';
import { SEARCH_DEBOUNCE_MS, normalizeSearchQuery } from '@/lib/dashboard/search';
import { collectDomainOptions, collectTagOptions, filterFixes } from '@/lib/fixes/filter';

type LoadStatus = 'loading' | 'ready' | 'error';
type SearchStatus = 'idle' | 'loading' | 'ready' | 'error';

const selectClass =
  'block h-9 w-full rounded-lg border border-[var(--fr-border-strong)] bg-[var(--fr-card)] px-3 text-[13px] text-[var(--fr-text)] shadow-[var(--fr-shadow-card)] outline-none transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus:border-[var(--fr-accent)] focus:ring-2 focus:ring-[var(--fr-accent-soft)] sm:w-44';
const secondaryButtonClass =
  'inline-flex h-9 items-center justify-center rounded-lg border border-[var(--fr-border)] bg-[var(--fr-card)] px-3 text-[13px] font-medium text-[var(--fr-text-secondary)] shadow-[var(--fr-shadow-card)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--fr-border-strong)] hover:bg-[var(--fr-raised)] hover:text-[var(--fr-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)]';

function describeError(error: unknown, fallback: string): string {
  return error instanceof ApiClientError ? error.message : fallback;
}

export function FixManager() {
  const [fixes, setFixes] = useState<Fix[]>([]);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [tagFilter, setTagFilter] = useState('');
  const [domainFilter, setDomainFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchId, setSearchId] = useState<string | null>(null);
  const [searchStatus, setSearchStatus] = useState<SearchStatus>('idle');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchReloadToken, setSearchReloadToken] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setStatus('loading');
    setLoadError(null);

    fetchFixes()
      .then((data) => {
        if (!active) return;
        setFixes(data);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLoadError(
          describeError(error, 'Could not load your fixes right now. Please try again.'),
        );
        setStatus('error');
      });

    return () => {
      active = false;
    };
  }, [reloadToken]);

  const normalizedSearchQuery = normalizeSearchQuery(searchQuery);
  const searching = normalizedSearchQuery.length > 0;
  const searchMatchesInput = activeSearchQuery === normalizedSearchQuery;

  useEffect(() => {
    if (!normalizedSearchQuery) {
      setActiveSearchQuery('');
      setSearchResults([]);
      setSearchId(null);
      setSearchStatus('idle');
      setSearchError(null);
      return;
    }

    const timer = setTimeout(() => {
      setActiveSearchQuery(normalizedSearchQuery);
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [normalizedSearchQuery]);

  useEffect(() => {
    if (!activeSearchQuery) return;

    let active = true;
    setSearchStatus('loading');
    setSearchError(null);

    searchFixes(activeSearchQuery)
      .then((response) => {
        if (!active) return;
        setSearchResults(response.results);
        setSearchId(response.searchId);
        setSearchStatus('ready');
      })
      .catch((error: unknown) => {
        if (!active) return;
        setSearchResults([]);
        setSearchId(null);
        setSearchError(
          describeError(error, 'Could not search your fixes right now. Please try again.'),
        );
        setSearchStatus('error');
      });

    return () => {
      active = false;
    };
  }, [activeSearchQuery, searchReloadToken]);

  const tagOptions = useMemo(() => collectTagOptions(fixes), [fixes]);
  const domainOptions = useMemo(() => collectDomainOptions(fixes), [fixes]);
  const visibleFixes = useMemo(
    () => filterFixes(fixes, { tag: tagFilter, domain: domainFilter }),
    [fixes, tagFilter, domainFilter],
  );
  const hasFilters = tagFilter !== '' || domainFilter !== '';

  // If an edit or delete removes the last fix with the selected tag/domain,
  // fall back to "All" instead of showing a stale, empty filter.
  useEffect(() => {
    if (tagFilter && !tagOptions.includes(tagFilter)) setTagFilter('');
  }, [tagFilter, tagOptions]);

  useEffect(() => {
    if (domainFilter && !domainOptions.includes(domainFilter)) setDomainFilter('');
  }, [domainFilter, domainOptions]);

  function clearFilters() {
    setTagFilter('');
    setDomainFilter('');
  }

  function handleSearchResultClick(resultId: string) {
    if (!searchId) return;
    void trackSearchClick(searchId, resultId).catch((error: unknown) => {
      console.warn('[FixRecall] Could not record the search click.', error);
    });
  }

  function handleSaved(updated: Fix) {
    setFixes((current) => current.map((fix) => (fix.id === updated.id ? updated : fix)));
    setEditingId(null);
    setActionError(null);
    setNotice('Fix updated.');
  }

  function handleEdit(id: string) {
    setEditingId(id);
    setPendingDeleteId(null);
    setActionError(null);
    setNotice(null);
  }

  function handleCancelEdit() {
    setEditingId(null);
    setActionError(null);
  }

  function handleRequestDelete(id: string) {
    setPendingDeleteId(id);
    if (editingId === id) setEditingId(null);
    setActionError(null);
    setNotice(null);
  }

  async function handleConfirmDelete(id: string) {
    setDeletingId(id);
    setActionError(null);
    setNotice(null);

    try {
      await deleteFix(id);
      setFixes((current) => current.filter((fix) => fix.id !== id));
      setPendingDeleteId(null);
      if (editingId === id) setEditingId(null);
      setNotice('Fix deleted.');
    } catch (error) {
      setActionError(describeError(error, 'Could not delete the fix. Please try again.'));
    } finally {
      setDeletingId(null);
    }
  }

  if (status === 'loading') {
    return (
      <section
        className="rounded-xl border border-[var(--fr-border)] bg-[var(--fr-card)] p-8 text-center shadow-[var(--fr-shadow-card)]"
        role="status"
        aria-busy="true"
        aria-live="polite"
      >
        <span
          className="mx-auto block h-5 w-5 animate-spin rounded-full border-2 border-[var(--fr-border-strong)] border-t-[var(--fr-accent)]"
          aria-hidden="true"
        />
        <p className="mt-3 text-sm font-medium text-[var(--fr-text-secondary)]">
          Loading your fixes…
        </p>
        <p className="mt-1 text-xs text-[var(--fr-text-muted)]">
          Fetching entries from your FixRecall account.
        </p>
      </section>
    );
  }

  if (status === 'error') {
    return (
      <section
        role="alert"
        className="rounded-xl border border-[var(--fr-danger-border)] bg-[var(--fr-danger-soft)] p-6 text-[var(--fr-danger-ink)]"
      >
        <p className="text-sm font-semibold">Could not load your fixes</p>
        <p className="mt-1 text-xs leading-relaxed opacity-90">{loadError}</p>
        <button
          type="button"
          onClick={() => setReloadToken((token) => token + 1)}
          className="mt-4 inline-flex h-8 items-center rounded-lg bg-[var(--fr-danger)] px-3.5 text-xs font-medium text-white transition-colors duration-150 hover:bg-[var(--fr-danger-hover)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-danger)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--fr-page)]"
        >
          Retry
        </button>
      </section>
    );
  }

  if (fixes.length === 0) {
    return (
      <section
        aria-labelledby="empty-fixes-heading"
        className="rounded-xl border border-dashed border-[var(--fr-border-strong)] bg-[var(--fr-card)] p-8 text-center shadow-[var(--fr-shadow-card)] sm:p-10"
      >
        <h1
          id="empty-fixes-heading"
          className="text-lg font-medium tracking-[-0.015em] text-[var(--fr-text)]"
        >
          No fixes saved yet
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--fr-text-secondary)]">
          Save your first fix from the FixRecall side panel in Chrome. It will appear here, ready to
          filter, edit, or delete.
        </p>
        <ol className="mx-auto mt-5 max-w-sm space-y-2.5 text-left text-xs leading-relaxed text-[var(--fr-text-secondary)]">
          <li className="flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--fr-border)] bg-[var(--fr-raised)] font-mono text-[11px] font-medium tabular-nums text-[var(--fr-text)]"
            >
              1
            </span>
            <span>Open the FixRecall extension side panel on any page.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--fr-border)] bg-[var(--fr-raised)] font-mono text-[11px] font-medium tabular-nums text-[var(--fr-text)]"
            >
              2
            </span>
            <span>Describe the error and the solution that fixed it.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--fr-border)] bg-[var(--fr-raised)] font-mono text-[11px] font-medium tabular-nums text-[var(--fr-text)]"
            >
              3
            </span>
            <span>
              Select <span className="font-medium text-[var(--fr-text)]">Save fix</span> to sync it
              to this dashboard.
            </span>
          </li>
        </ol>
      </section>
    );
  }

  const summary = searching
    ? `Searching across ${fixes.length} saved ${fixes.length === 1 ? 'fix' : 'fixes'}`
    : hasFilters
      ? `Showing ${visibleFixes.length} of ${fixes.length} ${fixes.length === 1 ? 'fix' : 'fixes'}`
      : `${fixes.length} saved ${fixes.length === 1 ? 'fix' : 'fixes'} synced across Chrome and web`;

  return (
    <section className="space-y-4" aria-label="Saved fixes">
      <div className="py-1">
        <h1 className="text-[26px] font-medium leading-[1.15] tracking-[-0.02em] text-[var(--fr-text)]">
          Your fixes
        </h1>
        <p className="mt-1 text-[13px] tabular-nums text-[var(--fr-text-secondary)]" role="status">
          {summary}
        </p>
      </div>

      <div>
        <label htmlFor="search-fixes" className="sr-only">
          Search your fixes
        </label>
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fr-text-muted)]" />
          <input
            id="search-fixes"
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.preventDefault();
                setSearchQuery('');
              }
            }}
            maxLength={500}
            placeholder="Search fixes by meaning or exact error code"
            className="h-[42px] w-full rounded-lg border border-[var(--fr-border-strong)] bg-[var(--fr-card)] pl-9 pr-10 text-[13px] text-[var(--fr-text)] shadow-[var(--fr-shadow-card)] outline-none transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] placeholder:text-[var(--fr-text-muted)] focus:border-[var(--fr-accent)] focus:ring-2 focus:ring-[var(--fr-accent-soft)]"
          />
          {searchQuery ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--fr-text-muted)] transition-colors duration-150 hover:bg-[var(--fr-raised)] hover:text-[var(--fr-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)]"
            >
              <XIcon className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>

      {notice ? (
        <p
          role="status"
          className="rounded-lg border border-[var(--fr-success-border)] bg-[var(--fr-success-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--fr-success-ink)]"
        >
          {notice}
        </p>
      ) : null}

      {actionError ? (
        <p
          role="alert"
          className="rounded-lg border border-[var(--fr-danger-border)] bg-[var(--fr-danger-soft)] px-3.5 py-2.5 text-xs font-medium text-[var(--fr-danger-ink)]"
        >
          {actionError}
        </p>
      ) : null}

      {searching ? (
        <FixSearchResults
          query={searchMatchesInput ? activeSearchQuery : normalizedSearchQuery}
          results={searchMatchesInput && searchStatus === 'ready' ? searchResults : []}
          loading={!searchMatchesInput || searchStatus === 'loading' || searchStatus === 'idle'}
          error={searchMatchesInput && searchStatus === 'error' ? searchError : null}
          onRetry={() => setSearchReloadToken((token) => token + 1)}
          onResultClick={handleSearchResultClick}
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-end">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="filter-tag"
                className="text-xs font-medium text-[var(--fr-text-muted)]"
              >
                Tag
              </label>
              <select
                id="filter-tag"
                value={tagFilter}
                onChange={(event) => setTagFilter(event.target.value)}
                className={selectClass}
              >
                <option value="">All tags</option>
                {tagOptions.map((tag) => (
                  <option key={tag} value={tag}>
                    #{tag}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="filter-domain"
                className="text-xs font-medium text-[var(--fr-text-muted)]"
              >
                Domain
              </label>
              <select
                id="filter-domain"
                value={domainFilter}
                onChange={(event) => setDomainFilter(event.target.value)}
                className={selectClass}
              >
                <option value="">All domains</option>
                {domainOptions.map((domain) => (
                  <option key={domain} value={domain}>
                    {domain}
                  </option>
                ))}
              </select>
            </div>

            {hasFilters ? (
              <button type="button" onClick={clearFilters} className={secondaryButtonClass}>
                Clear filters
              </button>
            ) : null}
          </div>

          {visibleFixes.length === 0 ? (
            <div
              role="status"
              className="rounded-xl border border-dashed border-[var(--fr-border-strong)] bg-[var(--fr-card)] p-8 text-center shadow-[var(--fr-shadow-card)]"
            >
              <p className="text-sm font-medium text-[var(--fr-text)]">
                No fixes match these filters
              </p>
              <p className="mt-1 text-xs text-[var(--fr-text-muted)]">
                Try clearing a filter or choosing a different tag or domain.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className={`mt-4 ${secondaryButtonClass}`}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <ul className="space-y-4">
              {visibleFixes.map((fix) => (
                <li key={fix.id}>
                  <FixCard
                    fix={fix}
                    editing={editingId === fix.id}
                    pendingDelete={pendingDeleteId === fix.id}
                    deleting={deletingId === fix.id}
                    onEdit={() => handleEdit(fix.id)}
                    onCancelEdit={handleCancelEdit}
                    onSaved={handleSaved}
                    onRequestDelete={() => handleRequestDelete(fix.id)}
                    onCancelDelete={() => setPendingDeleteId(null)}
                    onConfirmDelete={() => {
                      void handleConfirmDelete(fix.id);
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
