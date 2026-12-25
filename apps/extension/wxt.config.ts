import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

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
    host_permissions: ['https://*.supabase.co/*', 'http://localhost:3000/*'],
    action: {
      default_title: 'Open FixRecall',
    },
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});
