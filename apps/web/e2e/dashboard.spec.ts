import { readFile } from 'node:fs/promises';

import { expect, test, type APIRequestContext } from '@playwright/test';

import {
  readE2eConfig,
  sessionCookies,
  signInWithPassword,
  type E2eConfig,
  type SupabaseSession,
} from './helpers';

test.describe('login page, theme toggle, and accessibility basics', () => {
  test('renders a labelled sign-in page and persists the dark-mode toggle', async ({ page }) => {
    await page.goto('/login');

    await expect(
      page.getByRole('heading', { level: 1, name: 'Sign in to FixRecall' }),
    ).toBeVisible();

    await page.evaluate(() => localStorage.setItem('fixrecall-theme', 'light'));
    await page.reload();
    await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);

    await page.getByRole('button', { name: 'Switch to dark mode' }).click();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expect(page.getByRole('button', { name: 'Switch to light mode' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await page.reload();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);

    await page.getByRole('button', { name: 'Switch to light mode' }).click();
    await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
    await expect(page.getByRole('button', { name: 'Switch to dark mode' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  test('sends signed-out dashboard visitors to the login page', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page).toHaveURL(/\/login/);
    await expect(
      page.getByRole('heading', { level: 1, name: 'Sign in to FixRecall' }),
    ).toBeVisible();
  });

  test('serves the public privacy policy without signing in', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('link', { name: 'Privacy policy' }).click();

    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Google Gemini and embeddings' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 2, name: 'Retention and deletion' }),
    ).toBeVisible();
    await expect(page.locator('a[href^="mailto:"]').first()).toBeVisible();
    await page.getByRole('link', { name: '← Back to sign in' }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe('dashboard with a real test account', () => {
  let config: E2eConfig | null = null;
  let session: SupabaseSession | null = null;
  const createdIds: string[] = [];

  test.beforeEach(async ({ context, baseURL }) => {
    config = readE2eConfig();
    test.skip(
      !config,
      'Set E2E_EMAIL/E2E_PASSWORD (or EVAL_EMAIL/EVAL_PASSWORD) plus Supabase URL/key to run dashboard E2E tests.',
    );
    if (!config) return;

    session = await signInWithPassword(config);
    await context.addCookies(
      sessionCookies(session, config.supabaseUrl, baseURL ?? 'http://localhost:3000'),
    );
  });

  test.afterEach(async ({ request }) => {
    if (!session || createdIds.length === 0) return;
    const token = session.access_token;
    for (const id of createdIds.splice(0)) {
      await request
        .delete(`/api/fixes/${id}`, { headers: { Authorization: `Bearer ${token}` } })
        .catch(() => undefined);
    }
  });

  async function createTestFix(
    request: APIRequestContext,
    token: string,
  ): Promise<{ id: string; title: string }> {
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const title = `Playwright fix ${unique}`;
    const response = await request.post('/api/fixes', {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        title,
        errorText: 'ReferenceError: playwright is not defined',
        solutionText: 'Initial E2E solution',
        note: 'Created by the Phase 6 Playwright suite',
        sourceUrl: 'https://example.com/e2e',
        sourceDomain: 'example.com',
        tags: ['e2e', `run-${unique}`],
      },
    });

    expect(response.status()).toBe(201);
    const body = (await response.json()) as { fix: { id: string; title: string } };
    createdIds.push(body.fix.id);
    return body.fix;
  }

  test('shows a helpful empty state and a keyboard skip link', async ({ page }) => {
    await page.route('**/api/fixes', async (route) => {
      if (route.request().method() !== 'GET') {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ fixes: [] }),
      });
    });

    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { level: 1, name: 'No fixes saved yet' })).toBeVisible();
    await expect(
      page.getByText('Open the FixRecall extension side panel on any page.'),
    ).toBeVisible();

    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
    await expect(page.locator('main#main-content')).toBeVisible();
  });

  test('filters, edits, persists, and deletes a saved fix', async ({ page, request }) => {
    expect(session).not.toBeNull();
    const fix = await createTestFix(request, session?.access_token ?? '');

    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { level: 1, name: 'Your fixes' })).toBeVisible();

    const card = page.locator('article').filter({ hasText: fix.title });
    await expect(card).toBeVisible();
    await expect(card).toContainText('Initial E2E solution');

    await page.locator('#filter-tag').selectOption('e2e');
    await expect(card).toBeVisible();
    await expect(page.getByText(/Showing \d+ of \d+ fix/)).toBeVisible();

    await page.locator('#filter-domain').selectOption('example.com');
    await expect(card).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();

    await card.getByRole('button', { name: 'Edit' }).click();
    const titleInput = page.locator(`#edit-title-${fix.id}`);
    await expect(titleInput).toBeVisible();

    const updatedTitle = `${fix.title} updated`;
    await titleInput.fill(updatedTitle);
    await page.locator(`#edit-solution-${fix.id}`).fill('Updated solution from Playwright');
    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(page.getByRole('status').filter({ hasText: 'Fix updated.' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: updatedTitle })).toBeVisible();

    await page.reload();
    const updatedCard = page.locator('article').filter({ hasText: updatedTitle });
    await expect(updatedCard).toBeVisible();
    await expect(updatedCard).toContainText('Updated solution from Playwright');

    await updatedCard.getByRole('button', { name: 'Delete' }).click();
    const dialog = updatedCard.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();

    await updatedCard.getByRole('button', { name: 'Delete' }).click();
    await updatedCard.getByRole('button', { name: 'Delete fix' }).click();

    await expect(page.getByRole('status').filter({ hasText: 'Fix deleted.' })).toBeVisible();
    await expect(page.locator('article').filter({ hasText: updatedTitle })).toHaveCount(0);
  });

  test('exports JSON from settings and guards account deletion', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.getByRole('heading', { level: 1, name: 'Export your data' })).toBeVisible();

    const deleteButton = page.getByRole('button', { name: 'Delete my account' });
    await expect(deleteButton).toBeDisabled();

    const confirmation = page.locator('#delete-confirmation');
    await confirmation.fill('delete');
    await expect(deleteButton).toBeDisabled();
    await confirmation.fill('DELETE');
    await expect(deleteButton).toBeEnabled();

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download JSON export' }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^fixrecall-export-\d{4}-\d{2}-\d{2}\.json$/);

    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();
    const exported = JSON.parse(await readFile(downloadPath ?? '', 'utf8')) as {
      exportedAt: string;
      fixes: unknown[];
    };
    expect(Array.isArray(exported.fixes)).toBe(true);
    expect(Number.isNaN(Date.parse(exported.exportedAt))).toBe(false);
    await expect(
      page.getByRole('status').filter({ hasText: /Downloaded \d+ fixes? as fixrecall-export-/ }),
    ).toBeVisible();
  });
});
