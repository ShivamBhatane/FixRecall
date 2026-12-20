import { fakeBrowser } from 'wxt/testing/fake-browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('wxt/browser', () => ({ browser: fakeBrowser }));

import {
  clearPendingCapture,
  createFix,
  getFixes,
  getPendingCapture,
  setPendingCapture,
  STORAGE_KEYS,
} from './storage';

const validDraft = {
  title: 'Fix CORS error',
  errorText: 'Blocked by CORS policy',
  solutionText: 'Add the origin to the allowlist',
  note: '',
  sourceUrl: 'https://example.com/cors',
  sourceDomain: 'example.com',
  tags: ['cors'],
};

describe('local storage', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  it('starts with no fixes or pending capture', async () => {
    await expect(getFixes()).resolves.toEqual([]);
    await expect(getPendingCapture()).resolves.toBeNull();
  });

  it('saves fixes locally and returns them newest first', async () => {
    const first = await createFix(validDraft);
    const second = await createFix({ ...validDraft, title: 'Second fix' });

    const stored = await getFixes();
    expect(stored).toHaveLength(2);
    expect(stored.map((fix) => fix.id)).toEqual([second.id, first.id]);
    expect(stored[0]?.title).toBe('Second fix');
  });

  it('persists fixes under the expected storage key', async () => {
    const fix = await createFix(validDraft);
    const raw = await fakeBrowser.storage.local.get(STORAGE_KEYS.fixes);

    expect(raw[STORAGE_KEYS.fixes]).toEqual([fix]);
  });

  it('rejects invalid fixes before saving', async () => {
    await expect(createFix({ ...validDraft, title: '' })).rejects.toThrow();
    await expect(getFixes()).resolves.toEqual([]);
  });

  it('ignores corrupted data in storage', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await fakeBrowser.storage.local.set({ [STORAGE_KEYS.fixes]: [{ broken: true }] });

    await expect(getFixes()).resolves.toEqual([]);
    expect(warn).toHaveBeenCalled();

    warn.mockRestore();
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

    await clearPendingCapture();
    await expect(getPendingCapture()).resolves.toBeNull();
  });
});
