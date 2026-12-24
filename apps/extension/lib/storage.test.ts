import { fakeBrowser } from 'wxt/testing/fake-browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('wxt/browser', () => ({ browser: fakeBrowser }));

import { clearPendingCapture, getPendingCapture, setPendingCapture, STORAGE_KEYS } from './storage';

describe('local storage', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  it('starts with no pending capture', async () => {
    await expect(getPendingCapture()).resolves.toBeNull();
  });

  it('stores and clears a pending capture', async () => {
    const capture = {
      title: 'Example page',
      errorText: 'Selected text',
      sourceUrl: 'https://example.com',
      sourceDomain: 'example.com',
      capturedAt: new Date().toISOString(),
    };

    await setPendingCapture(capture);
    await expect(getPendingCapture()).resolves.toEqual(capture);
    expect(
      (await fakeBrowser.storage.local.get(STORAGE_KEYS.pendingCapture))[
        STORAGE_KEYS.pendingCapture
      ],
    ).toEqual(capture);

    await clearPendingCapture();
    await expect(getPendingCapture()).resolves.toBeNull();
  });

  it('ignores corrupted pending capture data', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await fakeBrowser.storage.local.set({
      [STORAGE_KEYS.pendingCapture]: { broken: true },
    });

    await expect(getPendingCapture()).resolves.toBeNull();
    expect(warn).toHaveBeenCalled();

    warn.mockRestore();
  });

  it('leaves old local-only fixes untouched', async () => {
    const legacyFixes = [
      {
        id: '00000000-0000-4000-8000-000000000001',
        title: 'Old local fix',
      },
    ];
    await fakeBrowser.storage.local.set({ 'fixrecall:fixes': legacyFixes });

    const capture = {
      title: 'Example page',
      errorText: 'Selected text',
      sourceUrl: 'https://example.com',
      sourceDomain: 'example.com',
      capturedAt: new Date().toISOString(),
    };
    await setPendingCapture(capture);
    await clearPendingCapture();

    const stored = await fakeBrowser.storage.local.get('fixrecall:fixes');
    expect(stored['fixrecall:fixes']).toEqual(legacyFixes);
  });
});
