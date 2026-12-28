const FALLBACK_PATH = '/dashboard';

/**
 * Only allow same-origin relative paths as post-login destinations.
 * Rejects absolute URLs, protocol-relative URLs (`//evil.com`), and backslashes.
 */
export function getSafeRedirectPath(value: string | null | undefined, fallback = FALLBACK_PATH) {
  if (!value) return fallback;

  const trimmed = value.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }

  return trimmed;
}
