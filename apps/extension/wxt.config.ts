import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

/**
 * WXT loads .env files for Vite's import.meta.env after the config file runs,
 * so parse the local files here to derive narrow host permissions for the
 * current Supabase project and API origin.
 */
function readLocalEnv(): Record<string, string> {
  const values: Record<string, string> = {};
  for (const file of ['.env', '.env.local']) {
    if (!existsSync(file)) continue;
    try {
      Object.assign(values, parseEnv(readFileSync(file, 'utf8')));
    } catch {
      // Ignore malformed env files; WXT reports env problems during the build.
    }
  }
  return values;
}

function hostPermission(value: string | undefined, fallback: string): string {
  const raw = value?.trim();
  if (!raw) return fallback;

  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return fallback;
    return `${url.protocol}//${url.host}/*`;
  } catch {
    return fallback;
  }
}

const localEnv = readLocalEnv();
const hostPermissions = Array.from(
  new Set([
    hostPermission(
      process.env.WXT_PUBLIC_SUPABASE_URL ?? localEnv.WXT_PUBLIC_SUPABASE_URL,
      'https://*.supabase.co/*',
    ),
    hostPermission(
      process.env.WXT_PUBLIC_API_BASE_URL ?? localEnv.WXT_PUBLIC_API_BASE_URL,
      'http://localhost:3000/*',
    ),
  ]),
);

export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  dev: {
    server: {
      port: 3010,
    },
  },
  manifest: {
    name: 'FixRecall',
    description: 'Save the fixes you find and find them again later.',
    version: '0.1.0',
    permissions: [
      'contextMenus',
      'storage',
      'activeTab',
      'scripting',
      'identity',
      'clipboardWrite',
    ],
    host_permissions: hostPermissions,
    action: {
      default_title: 'Open FixRecall',
    },
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
