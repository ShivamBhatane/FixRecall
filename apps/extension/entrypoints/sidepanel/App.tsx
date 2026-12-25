import type { Fix, SearchResult } from '@fixrecall/shared';
import type { User } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { browser, type Browser } from 'wxt/browser';

import { LogoIcon, LogOutIcon } from '../../components/Icons';
import {
  createFix,
  describeApiError,
  listFixes,
  searchFixes,
  trackSearchClick,
} from '../../lib/api';
import { signInWithGoogle, signOutLocally } from '../../lib/auth';
import {
  EMPTY_FIX_FORM,
  formFromCapture,
  validateFixForm,
  type FixFormErrors,
  type FixFormField,
  type FixFormState,
} from '../../lib/form';
import { describeAuthError } from '../../lib/oauth';
import { normalizeSearchQuery, SEARCH_DEBOUNCE_MS } from '../../lib/search';
import { useDebouncedValue } from '../../lib/useDebouncedValue';
import {
  clearPendingCapture,
  getPendingCapture,
  pendingCaptureSchema,
  STORAGE_KEYS,
  type PendingCapture,
} from '../../lib/storage';
import { getSupabaseClient } from '../../lib/supabase';
import { FixList } from './components/FixList';
import { LoginScreen } from './components/LoginScreen';
import { SaveForm, type SaveStatus } from './components/SaveForm';
import { SearchPanel } from './components/SearchPanel';
import { ThemeToggle } from './components/ThemeToggle';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [fixes, setFixes] = useState<Fix[]>([]);
  const [fixesLoading, setFixesLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [form, setForm] = useState<FixFormState>(EMPTY_FIX_FORM);
  const [fieldErrors, setFieldErrors] = useState<FixFormErrors>({});
  const [captured, setCaptured] = useState<PendingCapture | null>(null);
  const [status, setStatus] = useState<SaveStatus | null>(null);
  const [saving, setSaving] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searchId, setSearchId] = useState<string | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchReloadKey, setSearchReloadKey] = useState(0);
  const [completedQuery, setCompletedQuery] = useState('');

  const userId = user?.id ?? null;
  const trimmedQuery = normalizeSearchQuery(searchInput);
  const debouncedQuery = useDebouncedValue(trimmedQuery, SEARCH_DEBOUNCE_MS);
  const searchActive = trimmedQuery.length > 0;
  const activeQuery = searchActive ? debouncedQuery || trimmedQuery : '';
  const searchPending =
    searchActive &&
    (searchLoading || debouncedQuery !== trimmedQuery || completedQuery !== debouncedQuery);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;

    try {
      const supabase = getSupabaseClient();

      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!active) return;
        setUser(session?.user ?? null);
        if (session?.user) setAuthError(null);
        setAuthLoading(false);
      });
      unsubscribe = () => data.subscription.unsubscribe();

      void supabase.auth
        .getSession()
        .then(({ data: sessionData, error }) => {
          if (!active) return;
          if (error) setAuthError(describeAuthError(error));
          setUser(sessionData.session?.user ?? null);
          setAuthLoading(false);
        })
        .catch((error: unknown) => {
          if (!active) return;
          setAuthError(describeAuthError(error));
          setAuthLoading(false);
        });
    } catch (error) {
      setAuthError(describeAuthError(error));
      setAuthLoading(false);
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    let active = true;

    void getPendingCapture()
      .then((pendingCapture) => {
        if (!active || !pendingCapture) return;

        setForm(formFromCapture(pendingCapture));
        setCaptured(pendingCapture);
        setFieldErrors({});
        setStatus(null);
        void clearPendingCapture().catch((error) => {
          console.warn('[FixRecall] Could not clear pending capture.', error);
        });
      })
      .catch((error: unknown) => {
        console.error('[FixRecall] Could not load the pending capture.', error);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleStorageChange = (
      changes: Record<string, Browser.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName !== 'local') return;
      if (!(STORAGE_KEYS.pendingCapture in changes)) return;

      const newValue = changes[STORAGE_KEYS.pendingCapture]?.newValue;
      if (newValue === undefined) return;

      const parsed = pendingCaptureSchema.safeParse(newValue);
      if (!parsed.success) return;

      setForm(formFromCapture(parsed.data));
      setCaptured(parsed.data);
      setFieldErrors({});
      setStatus(null);
      void clearPendingCapture().catch((error) => {
        console.warn('[FixRecall] Could not clear pending capture.', error);
      });
    };

    browser.storage.onChanged.addListener(handleStorageChange);

    return () => {
      browser.storage.onChanged.removeListener(handleStorageChange);
    };
  }, []);

  useEffect(() => {
    if (!userId) {
      setFixes([]);
      setFixesLoading(false);
      setLoadError(null);
      return;
    }

    let active = true;
    setFixes([]);
    setFixesLoading(true);
    setLoadError(null);

    void listFixes()
      .then((nextFixes) => {
        if (active) setFixes(nextFixes);
      })
      .catch((error: unknown) => {
        console.error('[FixRecall] Could not load cloud fixes.', error);
        if (active) {
          setLoadError(
            describeApiError(error, 'Could not load your saved fixes. Please try again.'),
          );
        }
      })
      .finally(() => {
        if (active) setFixesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId, reloadKey]);

  useEffect(() => {
    setSearchInput('');
    setSearchResults([]);
    setSearchId(null);
    setSearchLoading(false);
    setSearchError(null);
    setCompletedQuery('');
  }, [userId]);

  useEffect(() => {
    if (!userId || !searchActive || !debouncedQuery) {
      setSearchResults([]);
      setSearchId(null);
      setSearchError(null);
      setSearchLoading(false);
      setCompletedQuery('');
      return;
    }

    let active = true;
    setSearchLoading(true);
    setSearchError(null);
    setSearchId(null);

    void searchFixes(debouncedQuery)
      .then((response) => {
        if (!active) return;
        setSearchResults(response.results);
        setSearchId(response.searchId);
        setCompletedQuery(debouncedQuery);
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error('[FixRecall] Could not search cloud fixes.', error);
        setSearchError(describeApiError(error, 'Could not search your fixes. Please try again.'));
        setSearchResults([]);
        setSearchId(null);
        setCompletedQuery(debouncedQuery);
      })
      .finally(() => {
        if (active) setSearchLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId, searchActive, debouncedQuery, searchReloadKey]);

  function handleSearchRetry() {
    setSearchLoading(true);
    setSearchError(null);
    setSearchReloadKey((previous) => previous + 1);
  }

  function handleSearchResultClick(resultId: string) {
    if (!searchId) return;
    void trackSearchClick(searchId, resultId).catch((error: unknown) => {
      console.warn('[FixRecall] Could not record the search click.', error);
    });
  }

  function handleFieldChange(field: FixFormField, value: string) {
    setForm((previous) => ({ ...previous, [field]: value }));
    setFieldErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
    if (status) setStatus(null);
  }

  async function handleSubmit() {
    const result = validateFixForm(form);
    if (!result.ok) {
      setFieldErrors(result.errors);
      setStatus({ kind: 'error', message: result.message });
      return;
    }

    setSaving(true);
    setStatus(null);

    try {
      const fix = await createFix(result.draft);
      setFixes((previous) => [fix, ...previous.filter((item) => item.id !== fix.id)]);
      setLoadError(null);
      setForm(EMPTY_FIX_FORM);
      setFieldErrors({});
      setCaptured(null);
      setStatus({
        kind: 'success',
        message: 'Saved to your account. It will appear wherever you sign in.',
      });
    } catch (error) {
      console.error('[FixRecall] Could not save fix.', error);
      setStatus({
        kind: 'error',
        message: describeApiError(error, 'Could not save this fix. Please try again.'),
      });
    } finally {
      setSaving(false);
    }
  }

  function handleClear() {
    setForm(EMPTY_FIX_FORM);
    setFieldErrors({});
    setCaptured(null);
    setStatus(null);
  }

  async function handleGoogleSignIn() {
    setSigningIn(true);
    setAuthError(null);

    try {
      await signInWithGoogle();
    } catch (error) {
      console.error('[FixRecall] Google sign-in failed.', error);
      setAuthError(describeAuthError(error));
    } finally {
      setSigningIn(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    setAuthError(null);

    try {
      await signOutLocally();
      setFixes([]);
      setLoadError(null);
      setStatus(null);
      setSearchInput('');
      setSearchResults([]);
      setSearchId(null);
      setSearchLoading(false);
      setSearchError(null);
      setCompletedQuery('');
      setUser(null);
    } catch (error) {
      console.error('[FixRecall] Sign-out failed.', error);
      setAuthError(describeAuthError(error));
    } finally {
      setSigningOut(false);
    }
  }

  const email = user?.email ?? 'Google account';
  const initial = email.slice(0, 1).toUpperCase();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-indigo-700 focus:shadow-lg dark:focus:bg-slate-900 dark:focus:text-indigo-300"
      >
        Skip to main content
      </a>
      <header className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 px-4 pb-5 pt-4 text-white dark:from-indigo-800 dark:via-violet-900 dark:to-slate-900">
        <div
          className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-white/15 blur-2xl dark:bg-indigo-400/10"
          aria-hidden="true"
        />
        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
            <LogoIcon className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-bold tracking-tight">FixRecall</h1>
            <p className="text-xs text-indigo-100">Remember every fix.</p>
          </div>
          <span className="ml-auto shrink-0 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-white/20">
            {user ? 'Synced' : 'Sign in'}
          </span>
          <ThemeToggle onGradient />
        </div>
      </header>

      {authLoading ? (
        <main
          id="main-content"
          role="status"
          aria-live="polite"
          className="flex flex-col items-center justify-center gap-3 px-4 py-16 text-center"
        >
          <div
            className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600 dark:border-indigo-500/30 dark:border-t-indigo-400"
            aria-hidden="true"
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">Checking your session…</p>
        </main>
      ) : !user ? (
        <LoginScreen
          error={authError}
          signingIn={signingIn}
          onSignIn={() => {
            void handleGoogleSignIn();
          }}
        />
      ) : (
        <main id="main-content" className="space-y-5 px-4 py-4">
          {authError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
            >
              {authError}
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">
                {initial}
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                  Signed in
                </p>
                <p className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                  {email}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                void handleSignOut();
              }}
              disabled={signingOut}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <LogOutIcon className="h-3.5 w-3.5" />
              {signingOut ? 'Signing out…' : 'Sign out'}
            </button>
          </div>

          <SearchPanel
            query={searchInput}
            activeQuery={activeQuery}
            results={searchResults}
            loading={searchPending}
            error={searchError}
            onQueryChange={setSearchInput}
            onRetry={handleSearchRetry}
            onResultClick={handleSearchResultClick}
          />

          {searchActive ? null : (
            <>
              <SaveForm
                form={form}
                errors={fieldErrors}
                captured={captured}
                status={status}
                saving={saving}
                onChange={handleFieldChange}
                onSubmit={() => {
                  void handleSubmit();
                }}
                onClear={handleClear}
                onDismissCapture={() => setCaptured(null)}
              />

              <FixList
                fixes={fixes}
                loading={fixesLoading}
                error={loadError}
                onRetry={() => setReloadKey((previous) => previous + 1)}
              />
            </>
          )}
        </main>
      )}

      <footer className="px-4 pb-5 text-center text-[10px] text-slate-400 dark:text-slate-500">
        Search by meaning or exact error code
      </footer>
    </div>
  );
}
