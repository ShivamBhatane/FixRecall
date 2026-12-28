import { existsSync } from 'node:fs';

import { defineConfig, devices } from '@playwright/test';

// Locally the e2e run reuses the same env file the dashboard uses. In CI the
// variables come from repository secrets and are already present.
if (existsSync('apps/web/.env.local')) {
  try {
    process.loadEnvFile('apps/web/.env.local');
  } catch {
    // Ignore malformed local env files; tests skip when credentials are missing.
  }
}

// Use the installed Google Chrome locally (no browser download needed).
// CI installs Playwright's bundled Chromium with `npx playwright install chromium`.
const channel = process.env.PLAYWRIGHT_CHANNEL ?? (process.env.CI ? undefined : 'chrome');

export default defineConfig({
  testDir: './apps/web/e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['html', { open: 'never' }], ['list']] : 'list',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(channel ? { channel } : {}),
      },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000/login',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
