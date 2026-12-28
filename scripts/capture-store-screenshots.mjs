import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { chromium } from '@playwright/test';

const EXTENSION_PATH = path.resolve('apps/extension/.output/chrome-mv3');
const OUTPUT_DIR = path.resolve('docs/screenshots/store');
const SCREENSHOT_DIR = path.resolve('docs/screenshots');

function readEnvFile(filePath) {
  if (!existsSync(filePath)) return {};

  try {
    return Object.fromEntries(
      readFileSync(filePath, 'utf8')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#') && line.includes('='))
        .map((line) => {
          const index = line.indexOf('=');
          const key = line.slice(0, index).trim();
          let value = line.slice(index + 1).trim();
          if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
          ) {
            value = value.slice(1, -1);
          }
          return [key, value];
        }),
    );
  } catch {
    return {};
  }
}

const extensionEnv = {
  ...readEnvFile('apps/extension/.env'),
  ...readEnvFile('apps/extension/.env.local'),
};
const webEnv = {
  ...readEnvFile('apps/web/.env.local'),
  ...readEnvFile('.env.local'),
};

const supabaseUrl = (
  process.env.WXT_PUBLIC_SUPABASE_URL ??
  extensionEnv.WXT_PUBLIC_SUPABASE_URL ??
  process.env.NEXT_PUBLIC_SUPABASE_URL ??
  webEnv.NEXT_PUBLIC_SUPABASE_URL ??
  ''
).trim();
const publishableKey = (
  process.env.WXT_PUBLIC_SUPABASE_ANON_KEY ??
  extensionEnv.WXT_PUBLIC_SUPABASE_ANON_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  webEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  ''
).trim();
const email = (
  process.env.E2E_EMAIL ??
  process.env.EVAL_EMAIL ??
  webEnv.E2E_EMAIL ??
  webEnv.EVAL_EMAIL ??
  ''
).trim();
const password = (
  process.env.E2E_PASSWORD ??
  process.env.EVAL_PASSWORD ??
  webEnv.E2E_PASSWORD ??
  webEnv.EVAL_PASSWORD ??
  ''
).trim();

if (!existsSync(path.join(EXTENSION_PATH, 'manifest.json'))) {
  console.error('Build the extension first with `npm run build`.');
  process.exit(1);
}
if (!supabaseUrl || !publishableKey || !email || !password) {
  console.error(
    'Missing Supabase or test-user env vars. Set WXT_PUBLIC_SUPABASE_URL, WXT_PUBLIC_SUPABASE_ANON_KEY, and E2E_EMAIL/E2E_PASSWORD (or EVAL_EMAIL/EVAL_PASSWORD).',
  );
  process.exit(1);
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
  const session = await response.json();
  session.expires_at =
    session.expires_at || Math.floor(Date.now() / 1000) + Number(session.expires_in || 3600);
  const projectRef = new URL(supabaseUrl).hostname.split('.')[0];
  return { session, storageKey: `sb-${projectRef}-auth-token` };
}

async function maskEmail(page) {
  await page.evaluate(() => {
    const emailEl = Array.from(document.querySelectorAll('p')).find(
      (p) => p.className.includes('truncate') && p.className.includes('text-xs'),
    );
    if (emailEl) emailEl.textContent = 'you@example.com';

    const avatar = Array.from(document.querySelectorAll('span')).find(
      (span) =>
        span.className.includes('rounded-full') && /^[A-Z]$/.test((span.textContent || '').trim()),
    );
    if (avatar) avatar.textContent = 'Y';
  });
}

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function storeSlideHtml({ theme, eyebrow, title, bullets, imageBase64 }) {
  const dark = theme === 'dark';
  const background = dark
    ? 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 55%, #312e81 100%)'
    : 'linear-gradient(135deg, #eef2ff 0%, #f5f3ff 50%, #fdf2f8 100%)';
  const text = dark ? '#f8fafc' : '#0f172a';
  const muted = dark ? '#c7d2fe' : '#475569';
  const eyebrowColor = dark ? '#c4b5fd' : '#4f46e5';
  const dot = dark ? '#818cf8' : '#6366f1';
  const frameGlow = dark
    ? '0 30px 80px rgba(2, 6, 23, 0.65), 0 0 0 1px rgba(129, 140, 248, 0.35)'
    : '0 30px 80px rgba(79, 70, 229, 0.22), 0 0 0 1px rgba(99, 102, 241, 0.18)';

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; }
      html, body { margin: 0; width: 1280px; height: 800px; overflow: hidden; }
      body {
        font-family: 'Segoe UI', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
        background: ${background};
        color: ${text};
      }
      .glow-a, .glow-b { position: absolute; border-radius: 9999px; filter: blur(70px); }
      .glow-a { width: 420px; height: 420px; top: -140px; right: -80px; background: ${dark ? 'rgba(99,102,241,0.35)' : 'rgba(199,210,254,0.75)'}; }
      .glow-b { width: 380px; height: 380px; bottom: -160px; left: -120px; background: ${dark ? 'rgba(217,70,239,0.18)' : 'rgba(251,207,232,0.6)'}; }
      .slide { position: relative; display: flex; align-items: center; gap: 64px; width: 1280px; height: 800px; padding: 64px 72px; }
      .copy { flex: 1; min-width: 0; padding-right: 8px; }
      .brand { display: flex; align-items: center; gap: 12px; font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
      .brand-mark { display: inline-flex; align-items: center; justify-content: center; width: 38px; height: 38px; border-radius: 12px; background: linear-gradient(135deg, #4f46e5, #7c3aed); color: white; font-size: 18px; box-shadow: 0 10px 24px rgba(79,70,229,0.35); }
      .eyebrow { margin-top: 56px; font-size: 13px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: ${eyebrowColor}; }
      h1 { margin: 14px 0 0; font-size: 46px; line-height: 1.08; letter-spacing: -0.035em; font-weight: 800; }
      .subtitle { margin: 18px 0 0; max-width: 430px; font-size: 18px; line-height: 1.55; color: ${muted}; }
      ul { list-style: none; margin: 30px 0 0; padding: 0; display: grid; gap: 12px; max-width: 440px; }
      li { display: flex; align-items: flex-start; gap: 11px; font-size: 15px; line-height: 1.4; color: ${muted}; }
      .dot { margin-top: 7px; width: 8px; height: 8px; flex: 0 0 8px; border-radius: 9999px; background: ${dot}; }
      .footnote { position: absolute; left: 72px; bottom: 38px; font-size: 12px; color: ${muted}; }
      .device { flex: 0 0 auto; height: 736px; padding: 0; border-radius: 24px; overflow: hidden; box-shadow: ${frameGlow}; background: ${dark ? '#020617' : '#ffffff'}; }
      .device img { display: block; height: 736px; width: auto; max-width: 410px; object-fit: cover; object-position: top; }
    </style>
  </head>
  <body>
    <div class="glow-a"></div>
    <div class="glow-b"></div>
    <div class="slide">
      <div class="copy">
        <div class="brand"><span class="brand-mark">F</span> FixRecall</div>
        <div class="eyebrow">${escapeHtml(eyebrow)}</div>
        <h1>${escapeHtml(title)}</h1>
        <ul>
          ${bullets.map((bullet) => `<li><span class="dot"></span><span>${escapeHtml(bullet)}</span></li>`).join('')}
        </ul>
      </div>
      <div class="device"><img src="data:image/png;base64,${imageBase64}" alt="" /></div>
    </div>
    <div class="footnote">Chrome side panel · FixRecall</div>
  </body>
</html>`;
}

function promoHtml(iconBase64) {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      * { box-sizing: border-box; }
      html, body { margin: 0; width: 440px; height: 280px; overflow: hidden; }
      body {
        font-family: 'Segoe UI', ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
        background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 55%, #c026d3 100%);
        color: #ffffff;
        position: relative;
      }
      .glow { position: absolute; width: 240px; height: 240px; border-radius: 9999px; background: rgba(255,255,255,0.16); filter: blur(50px); top: -90px; right: -60px; }
      .wrap { position: relative; height: 100%; padding: 28px 30px; display: flex; flex-direction: column; justify-content: space-between; }
      .brand { display: flex; align-items: center; gap: 12px; font-size: 25px; font-weight: 800; letter-spacing: -0.02em; }
      .brand img { width: 48px; height: 48px; border-radius: 14px; box-shadow: 0 10px 24px rgba(30,27,75,0.35); }
      h1 { margin: 0; font-size: 30px; line-height: 1.1; font-weight: 800; letter-spacing: -0.03em; }
      p { margin: 6px 0 0; font-size: 14px; color: #e0e7ff; }
      .tag { display: inline-flex; align-self: flex-start; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 9999px; background: rgba(255,255,255,0.16); font-size: 11px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; }
    </style>
  </head>
  <body>
    <div class="glow"></div>
    <div class="wrap">
      <div class="brand"><img src="data:image/png;base64,${iconBase64}" alt="" /> FixRecall</div>
      <div>
        <h1>Remember every fix.<br />Find it by meaning.</h1>
        <p>A Chrome side panel for error messages and solutions.</p>
      </div>
      <span class="tag">Chrome extension</span>
    </div>
  </body>
</html>`;
}

async function main() {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const tempDir = mkdtempSync(path.join(tmpdir(), 'fixrecall-store-shots-'));
  const userDataDir = path.join(tempDir, 'profile');
  // Branded Chrome no longer supports --load-extension; Edge still does on Windows.
  const channel =
    process.env.PLAYWRIGHT_CHANNEL ?? (process.platform === 'win32' ? 'msedge' : 'chrome');

  const { session, storageKey } = await signIn();
  const context = await chromium.launchPersistentContext(userDataDir, {
    channel,
    headless: false,
    viewport: { width: 420, height: 760 },
    colorScheme: 'light',
    args: [
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--window-size=460,860',
    ],
  });

  try {
    let [worker] = context.serviceWorkers();
    if (!worker) worker = await context.waitForEvent('serviceworker', { timeout: 15000 });
    const extensionId = new URL(worker.url()).host;

    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });

    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await page.getByRole('heading', { name: 'Sign in to FixRecall' }).waitFor();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'extension-login.png') });

    await page.evaluate(
      async ({ key, serialized }) => {
        await chrome.storage.local.set({ [key]: serialized });
      },
      { key: storageKey, serialized: JSON.stringify(session) },
    );
    await page.reload();
    await page.getByRole('heading', { name: 'Save a fix' }).waitFor();
    await page.getByRole('heading', { name: 'Saved fixes' }).waitFor();
    await page.locator('article').first().waitFor({ timeout: 20000 });
    await page.waitForTimeout(400);
    await maskEmail(page);
    await page.locator('#fix-title').fill('CORS error calling API from localhost');
    await page
      .locator('#fix-error')
      .fill(
        'Access to fetch at http://localhost:3000/api/fixes from origin http://localhost:5173 has been blocked by CORS policy.',
      );
    await page
      .locator('#fix-solution')
      .fill('Allow the extension and dashboard origins in the API CORS headers.');
    await page.locator('#fix-tags').fill('cors, api');
    await page.waitForTimeout(150);

    const saveShot = await page.screenshot();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'extension-save.png') });

    await page.evaluate(() => {
      const heading = document.getElementById('saved-fixes-heading');
      heading?.scrollIntoView({ block: 'start' });
      window.scrollBy(0, -70);
    });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'extension-fixes.png') });

    await page.evaluate(() => window.scrollTo(0, 0));
    await page
      .getByRole('searchbox', { name: 'Search saved fixes' })
      .fill('browser refuses my API call with login');
    await page.getByRole('heading', { name: 'Search results' }).waitFor({ timeout: 45000 });
    await page.waitForTimeout(400);
    await maskEmail(page);
    const searchShot = await page.screenshot();

    await page.getByRole('button', { name: 'Clear search' }).click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('button', { name: 'Switch to dark mode' }).click();
    const darkApplied = await page
      .locator('html')
      .evaluate((element) => element.classList.contains('dark'));
    if (!darkApplied) throw new Error('Dark class was not applied.');

    await page.reload();
    await page.getByRole('heading', { name: 'Save a fix' }).waitFor();
    await page.locator('article').first().waitFor({ timeout: 20000 });
    const darkPersisted = await page
      .locator('html')
      .evaluate((element) => element.classList.contains('dark'));
    if (!darkPersisted) throw new Error('Dark theme did not persist after reload.');
    await maskEmail(page);

    await page.evaluate(() => {
      const heading = document.getElementById('saved-fixes-heading');
      heading?.scrollIntoView({ block: 'start' });
      window.scrollBy(0, -16);
    });
    await page.waitForTimeout(200);
    const darkShot = await page.screenshot();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'extension-dark.png') });

    const composer = await context.newPage();
    await composer.setViewportSize({ width: 1280, height: 800 });
    await composer.setContent(
      storeSlideHtml({
        theme: 'light',
        eyebrow: 'Save in seconds',
        title: 'Save the error. Remember the fix.',
        bullets: [
          'Highlight text, right-click, and choose “Save to FixRecall” to prefill the form.',
          'Keep the solution, a personal note, tags, and the source page together.',
          'Fixes sync to your Google account and appear on every signed-in device.',
        ],
        imageBase64: saveShot.toString('base64'),
      }),
      { waitUntil: 'load' },
    );
    await composer.screenshot({
      path: path.join(OUTPUT_DIR, '01-save-a-fix-1280x800.png'),
    });

    await composer.setContent(
      storeSlideHtml({
        theme: 'light',
        eyebrow: 'Meaning-based search',
        title: 'Find it by meaning, not exact words.',
        bullets: [
          'Hybrid search combines Gemini embeddings with exact-word and error-code matching.',
          'See highlighted snippets, tags, and the source page for every result.',
          'Copy the solution or open the source with one click or from the keyboard.',
        ],
        imageBase64: searchShot.toString('base64'),
      }),
      { waitUntil: 'load' },
    );
    await composer.screenshot({
      path: path.join(OUTPUT_DIR, '02-search-by-meaning-1280x800.png'),
    });

    await composer.setContent(
      storeSlideHtml({
        theme: 'dark',
        eyebrow: 'Light and dark mode',
        title: 'Easy on the eyes, day or night.',
        bullets: [
          'Toggle dark mode from the header — your choice stays saved.',
          'A slate and indigo palette keeps long fix notes comfortable to read.',
          'Follows your system theme on first launch, with no bright flash.',
        ],
        imageBase64: darkShot.toString('base64'),
      }),
      { waitUntil: 'load' },
    );
    await composer.screenshot({
      path: path.join(OUTPUT_DIR, '03-dark-mode-1280x800.png'),
    });

    await composer.setViewportSize({ width: 440, height: 280 });
    const iconBase64 = readFileSync('apps/extension/public/icon/128.png').toString('base64');
    await composer.setContent(promoHtml(iconBase64), { waitUntil: 'load' });
    await composer.screenshot({
      path: path.join(OUTPUT_DIR, 'promo-small-440x280.png'),
    });

    console.log(`Saved store screenshots to ${OUTPUT_DIR}`);
    if (errors.length > 0) {
      console.warn('Page console errors:', JSON.stringify(errors));
    }
  } finally {
    await context.close();
    rmSync(tempDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
