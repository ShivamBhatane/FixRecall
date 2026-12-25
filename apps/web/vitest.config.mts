import { fileURLToPath } from 'node:url';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('.', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    // Playwright specs live in apps/web/e2e and are run by `npm run test:e2e`.
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
});
