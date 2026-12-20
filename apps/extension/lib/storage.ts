import {
  fixDraftSchema,
  fixListSchema,
  fixSchema,
  type Fix,
  type FixDraft,
  type FixDraftInput,
} from '@fixrecall/shared';
import { browser } from 'wxt/browser';
import { z } from 'zod';

export const STORAGE_KEYS = {
  fixes: 'fixrecall:fixes',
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

function sortNewestFirst(fixes: Fix[]): Fix[] {
  return [...fixes].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getFixes(): Promise<Fix[]> {
  const stored = await browser.storage.local.get(STORAGE_KEYS.fixes);
  const raw = stored[STORAGE_KEYS.fixes];
  if (raw === undefined) return [];

  const parsed = fixListSchema.safeParse(raw);
  if (!parsed.success) {
    console.warn('[FixRecall] Ignoring invalid local fixes data.', parsed.error);
    return [];
  }

  return sortNewestFirst(parsed.data);
}

export async function createFix(input: FixDraftInput): Promise<Fix> {
  const draft: FixDraft = fixDraftSchema.parse(input);
  const now = new Date().toISOString();
  const fix = fixSchema.parse({
    ...draft,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
  });

  const existing = await getFixes();
  const nextFixes = [fix, ...existing.filter((item) => item.id !== fix.id)];
  await browser.storage.local.set({ [STORAGE_KEYS.fixes]: nextFixes });

  return fix;
}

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
