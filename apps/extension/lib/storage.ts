import { browser } from 'wxt/browser';
import { z } from 'zod';

/**
 * Local storage still holds only the short-lived pending capture created by the
 * context menu. Saved fixes now live in Supabase through /api/fixes. The old
 * `fixrecall:fixes` key is intentionally left untouched so pre-Phase 3 local
 * fixes are not deleted.
 */
export const STORAGE_KEYS = {
  pendingCapture: 'fixrecall:pending-capture',
} as const;

export const pendingCaptureSchema = z.object({
  title: z.string().max(200),
  errorText: z.string().max(5000),
  sourceUrl: z.string(),
  sourceDomain: z.string(),
  capturedAt: z.iso.datetime(),
});

export type PendingCapture = z.infer<typeof pendingCaptureSchema>;

export async function getPendingCapture(): Promise<PendingCapture | null> {
  const stored = await browser.storage.local.get(STORAGE_KEYS.pendingCapture);
  const raw = stored[STORAGE_KEYS.pendingCapture];
  if (raw === undefined) return null;

  const parsed = pendingCaptureSchema.safeParse(raw);
  if (!parsed.success) {
    console.warn('[FixRecall] Ignoring invalid pending capture data.', parsed.error);
    return null;
  }

  return parsed.data;
}

export async function setPendingCapture(capture: PendingCapture): Promise<void> {
  await browser.storage.local.set({ [STORAGE_KEYS.pendingCapture]: capture });
}

export async function clearPendingCapture(): Promise<void> {
  await browser.storage.local.remove(STORAGE_KEYS.pendingCapture);
}
