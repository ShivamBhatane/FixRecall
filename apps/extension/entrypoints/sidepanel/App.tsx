import type { Fix } from '@fixrecall/shared';
import { useEffect, useState } from 'react';
import { browser, type Browser } from 'wxt/browser';

import { LogoIcon } from '../../components/Icons';
import {
  EMPTY_FIX_FORM,
  formFromCapture,
  validateFixForm,
  type FixFormErrors,
  type FixFormField,
  type FixFormState,
} from '../../lib/form';
import {
  clearPendingCapture,
  createFix,
  getFixes,
  getPendingCapture,
  pendingCaptureSchema,
  STORAGE_KEYS,
  type PendingCapture,
} from '../../lib/storage';
import { FixList } from './components/FixList';
import { SaveForm, type SaveStatus } from './components/SaveForm';

export default function App() {
  const [fixes, setFixes] = useState<Fix[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState<FixFormState>(EMPTY_FIX_FORM);
  const [fieldErrors, setFieldErrors] = useState<FixFormErrors>({});
  const [captured, setCaptured] = useState<PendingCapture | null>(null);
  const [status, setStatus] = useState<SaveStatus | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const [storedFixes, pendingCapture] = await Promise.all([getFixes(), getPendingCapture()]);
        if (!active) return;

        setFixes(storedFixes);
        if (pendingCapture) {
          setForm(formFromCapture(pendingCapture));
          setCaptured(pendingCapture);
          void clearPendingCapture().catch((error) => {
            console.warn('[FixRecall] Could not clear pending capture.', error);
          });
        }
      } catch (error) {
        console.error('[FixRecall] Could not load local fixes.', error);
        if (active) setLoadError('Could not load saved fixes from this browser.');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    const handleStorageChange = (
      changes: Record<string, Browser.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName !== 'local') return;

      if (STORAGE_KEYS.pendingCapture in changes) {
        const newValue = changes[STORAGE_KEYS.pendingCapture]?.newValue;
        if (newValue !== undefined) {
          const parsed = pendingCaptureSchema.safeParse(newValue);
          if (parsed.success) {
            setForm(formFromCapture(parsed.data));
            setCaptured(parsed.data);
            setFieldErrors({});
            setStatus(null);
            void clearPendingCapture().catch((error) => {
              console.warn('[FixRecall] Could not clear pending capture.', error);
            });
          }
        }
      }

      if (STORAGE_KEYS.fixes in changes) {
        void getFixes()
          .then((nextFixes) => {
            if (active) setFixes(nextFixes);
          })
          .catch((error) => {
            console.warn('[FixRecall] Could not refresh saved fixes.', error);
          });
      }
    };

    browser.storage.onChanged.addListener(handleStorageChange);

    return () => {
      active = false;
      browser.storage.onChanged.removeListener(handleStorageChange);
    };
  }, []);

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
      setForm(EMPTY_FIX_FORM);
      setFieldErrors({});
      setCaptured(null);
      setStatus({
        kind: 'success',
        message: 'Saved locally. It will still be here after you restart Chrome.',
      });
    } catch (error) {
      console.error('[FixRecall] Could not save fix.', error);
      setStatus({ kind: 'error', message: 'Could not save this fix. Please try again.' });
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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="relative overflow-hidden bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600 px-4 pb-5 pt-4 text-white">
        <div
          className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-white/15 blur-2xl"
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
            Local
          </span>
        </div>
      </header>

      <main className="space-y-5 px-4 py-4">
        {loadError ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700"
          >
            {loadError}
          </div>
        ) : null}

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

        <FixList fixes={fixes} loading={loading} />
      </main>

      <footer className="px-4 pb-5 text-center text-[10px] text-slate-400">
        Phase 1 preview · fixes stay in Chrome local storage
      </footer>
    </div>
  );
}
