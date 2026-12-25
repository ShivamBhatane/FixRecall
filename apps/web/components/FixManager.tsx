'use client';

import { useEffect, useMemo, useState } from 'react';

import type { Fix } from '@fixrecall/shared';

import { FixCard } from '@/components/FixCard';
import { ApiClientError, deleteFix, fetchFixes } from '@/lib/dashboard/client-api';
import { collectDomainOptions, collectTagOptions, filterFixes } from '@/lib/fixes/filter';

type LoadStatus = 'loading' | 'ready' | 'error';

const selectClass =
  'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 shadow-sm outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 sm:w-44';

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
        className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm"
        aria-busy="true"
        aria-live="polite"
      >
        <p className="text-sm font-medium text-slate-600">Loading your fixes…</p>
        <p className="mt-1 text-xs text-slate-400">Fetching them from your FixRecall account.</p>
      </section>
    );
  }

  if (status === 'error') {
    return (
      <section
        role="alert"
        className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800 shadow-sm"
      >
        <p className="text-sm font-semibold">Could not load your fixes</p>
        <p className="mt-1 text-xs leading-relaxed text-rose-700">{loadError}</p>
        <button
          type="button"
          onClick={() => setReloadToken((token) => token + 1)}
          className="mt-4 inline-flex items-center rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2"
        >
          Retry
        </button>
      </section>
    );
  }

  if (fixes.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
        <h1 className="text-lg font-bold tracking-tight text-slate-900">No saved fixes yet</h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500">
          Open the FixRecall side panel in Chrome and save a fix. It will show up here, ready to
          filter, edit, or delete.
        </p>
      </section>
    );
  }

  const summary = hasFilters
    ? `Showing ${visibleFixes.length} of ${fixes.length} ${fixes.length === 1 ? 'fix' : 'fixes'}`
    : `${fixes.length} saved ${fixes.length === 1 ? 'fix' : 'fixes'}`;

  return (
    <section className="space-y-4" aria-label="Saved fixes">
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Your fixes</h1>
          <p className="mt-1 text-sm text-slate-500" role="status">
            {summary}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label
            htmlFor="filter-tag"
            className="text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Tag
            <select
              id="filter-tag"
              value={tagFilter}
              onChange={(event) => setTagFilter(event.target.value)}
              className={`block ${selectClass}`}
            >
              <option value="">All tags</option>
              {tagOptions.map((tag) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
            </select>
          </label>

          <label
            htmlFor="filter-domain"
            className="text-[11px] font-semibold uppercase tracking-wider text-slate-400"
          >
            Domain
            <select
              id="filter-domain"
              value={domainFilter}
              onChange={(event) => setDomainFilter(event.target.value)}
              className={`block ${selectClass}`}
            >
              <option value="">All domains</option>
              {domainOptions.map((domain) => (
                <option key={domain} value={domain}>
                  {domain}
                </option>
              ))}
            </select>
          </label>

          {hasFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </div>

      {notice ? (
        <p
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
        >
          {notice}
        </p>
      ) : null}

      {actionError ? (
        <p
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
        >
          {actionError}
        </p>
      ) : null}

      {visibleFixes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm">
          <p className="text-sm font-medium text-slate-700">No fixes match these filters.</p>
          <p className="mt-1 text-xs text-slate-400">Try a different tag or domain.</p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-4 inline-flex items-center rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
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
    </section>
  );
}
