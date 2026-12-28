export const DEFAULT_SUPPORT_EMAIL = 'support@example.com';
export const PRIVACY_POLICY_UPDATED = 'December 28, 2026';

/**
 * Public contact address shown in the privacy policy.
 * Set NEXT_PUBLIC_SUPPORT_EMAIL in apps/web/.env.local (and in the deployment
 * environment) to a monitored inbox before submitting to the Chrome Web Store.
 */
export function getSupportEmail(env: Record<string, string | undefined> = process.env): string {
  const value = env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim();
  return value || DEFAULT_SUPPORT_EMAIL;
}
