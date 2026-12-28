import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';

import { chromium } from '@playwright/test';

const BASE_URL = process.env.FIXRECALL_API_URL ?? 'http://localhost:3000';
const OUTPUT_DIR = 'docs/screenshots';

if (existsSync('apps/web/.env.local')) {
  try {
    process.loadEnvFile('apps/web/.env.local');
  } catch {
    // Fall back to shell environment variables.
  }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
const email = (process.env.E2E_EMAIL ?? process.env.EVAL_EMAIL ?? '').trim();
const password = (process.env.E2E_PASSWORD ?? process.env.EVAL_PASSWORD ?? '').trim();

if (!supabaseUrl || !publishableKey || !email || !password) {
  console.error(
    'Missing Supabase or test-user env vars. Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, and EVAL_EMAIL/EVAL_PASSWORD (or E2E_EMAIL/E2E_PASSWORD).',
  );
  process.exit(1);
}

function sessionCookies(session) {
  const projectRef = new URL(supabaseUrl).hostname.split('.')[0];
  const key = `sb-${projectRef}-auth-token`;
  const encoded = `base64-${Buffer.from(JSON.stringify(session), 'utf8').toString('base64url')}`;
  const base = {
    domain: new URL(BASE_URL).hostname,
    path: '/',
    expires: -1,
    sameSite: 'Lax',
    httpOnly: false,
    secure: BASE_URL.startsWith('https://'),
  };

  if (encoded.length <= 3180) return [{ name: key, value: encoded, ...base }];

  const chunks = [];
  for (let index = 0, offset = 0; offset < encoded.length; index += 1, offset += 3000) {
    chunks.push({ name: `${key}.${index}`, value: encoded.slice(offset, offset + 3000) });
  }
  return chunks.map((chunk) => ({ ...chunk, ...base }));
}

async function signIn() {
  const response = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: publishableKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) {
    throw new Error(`Screenshot sign-in failed with HTTP ${response.status}.`);
  }
  return response.json();
}

async function maskAccountDetails(page) {
  await page.locator('section[aria-label="Signed-in account"]').evaluate((section) => {
    const emailEl = section.querySelector('p.truncate.font-semibold');
    if (emailEl) emailEl.textContent = 'you@example.com';
    const idEl = section.querySelector('p.font-mono');
    if (idEl) idEl.textContent = 'Account ID 00000000…0000';
  });
}

async function main() {
  await mkdir(OUTPUT_DIR, { recursive: true });
  const session = await signIn();
  const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'chrome';
  const browser = await chromium.launch({ headless: true, ...(channel ? { channel } : {}) });

  try {
    const loginContext = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      colorScheme: 'light',
    });
    const loginPage = await loginContext.newPage();
    await loginPage.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
    await loginPage.getByRole('heading', { name: 'Sign in to FixRecall' }).waitFor();
    await loginPage.screenshot({ path: `${OUTPUT_DIR}/login.png` });

    await loginPage.goto(`${BASE_URL}/privacy`, { waitUntil: 'networkidle' });
    await loginPage.getByRole('heading', { level: 1, name: 'Privacy Policy' }).waitFor();
    await loginPage.screenshot({ path: `${OUTPUT_DIR}/privacy.png` });
    await loginContext.close();

    const context = await browser.newContext({
      viewport: { width: 1280, height: 1024 },
      colorScheme: 'light',
    });
    await context.addCookies(sessionCookies(session));
    const page = await context.newPage();

    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Your fixes' }).waitFor();
    await maskAccountDetails(page);
    await page.screenshot({ path: `${OUTPUT_DIR}/dashboard.png` });

    await page.evaluate(() => localStorage.setItem('fixrecall-theme', 'dark'));
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Your fixes' }).waitFor();
    await maskAccountDetails(page);
    await page.screenshot({ path: `${OUTPUT_DIR}/dashboard-dark.png` });

    await page.evaluate(() => localStorage.setItem('fixrecall-theme', 'light'));
    await page.goto(`${BASE_URL}/settings`, { waitUntil: 'networkidle' });
    await page.getByRole('heading', { name: 'Export your data' }).waitFor();
    await maskAccountDetails(page);
    await page.screenshot({ path: `${OUTPUT_DIR}/settings.png` });

    await context.close();
  } finally {
    await browser.close();
  }

  console.log(`Saved screenshots to ${OUTPUT_DIR}/`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
