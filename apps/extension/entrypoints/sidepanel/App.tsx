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
    <div className="min-h-screen bg-[var(--fr-page)] text-[var(--fr-text)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:border focus:border-[var(--fr-border-strong)] focus:bg-[var(--fr-card)] focus:px-3 focus:py-2 focus:text-xs focus:font-medium focus:text-[var(--fr-text)]"
      >
        Skip to main content
      </a>

      <header className="border-b border-[var(--fr-border)] bg-[var(--fr-card)] dark:bg-[var(--fr-deep)]">
        <div className="flex h-[52px] items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[6px] bg-[var(--fr-primary-bg)] text-[var(--fr-primary-fg)]">
              <LogoIcon className="h-3.5 w-3.5" />
            </span>
            <h1 className="text-[14.5px] font-semibold tracking-[-0.01em] text-[var(--fr-text)]">
              FixRecall
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--fr-text-secondary)]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  user ? 'bg-[var(--fr-success)]' : 'bg-[var(--fr-text-muted)]'
                }`}
                aria-hidden="true"
              />
              {user ? 'Synced' : 'Sign in'}
            </span>
            <ThemeToggle />
          </div>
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
            className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--fr-border-strong)] border-t-[var(--fr-accent)]"
            aria-hidden="true"
          />
          <p className="text-xs text-[var(--fr-text-muted)]">Checking your session…</p>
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
        <main id="main-content" className="space-y-4 px-4 py-4">
          {authError ? (
            <div
              role="alert"
              className="rounded-lg border border-[var(--fr-danger-border)] bg-[var(--fr-danger-soft)] px-3 py-2.5 text-xs text-[var(--fr-danger-ink)]"
            >
              {authError}
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--fr-border)] bg-[var(--fr-card)] px-3 py-2 shadow-[var(--fr-shadow-card)]">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] border border-[var(--fr-border)] bg-[var(--fr-raised)] text-[11px] font-semibold text-[var(--fr-text)]">
                {initial}
              </span>
              <p className="truncate text-[12.5px] font-medium text-[var(--fr-text)]">{email}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                void handleSignOut();
              }}
              disabled={signingOut}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-[var(--fr-border)] bg-[var(--fr-card)] px-2 text-xs font-medium text-[var(--fr-text-secondary)] transition-colors duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[var(--fr-border-strong)] hover:bg-[var(--fr-raised)] hover:text-[var(--fr-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fr-accent)] disabled:cursor-not-allowed disabled:opacity-50"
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

      <footer className="px-4 pb-5 pt-1 text-center text-[11px] text-[var(--fr-text-muted)]">
        Search by meaning or exact error code
      </footer>
    </div>
  );
}
