import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';

import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { THEME_INIT_SCRIPT } from '@/lib/theme';

import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'FixRecall Dashboard',
    template: '%s · FixRecall',
  },
  description: 'Save debugging fixes and recall them by meaning or error code.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[var(--fr-page)] text-[var(--fr-text)] antialiased">
        {children}
      </body>
    </html>
  );
}
