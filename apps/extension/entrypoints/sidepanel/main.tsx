import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { initTheme } from '../../lib/theme';
import App from './App';
import './style.css';

// Apply the saved (or system) theme before React's first paint so the side panel
// opens directly in dark mode without a light flash.
initTheme();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('FixRecall side panel root element was not found.');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
