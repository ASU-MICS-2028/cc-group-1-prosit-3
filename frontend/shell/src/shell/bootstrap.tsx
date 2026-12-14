import React from 'react';
import { createRoot } from 'react-dom/client';
import '@/styles/index.css';
import App from '@shell/App';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

// Lets phones install the app (Add to Home screen). Production builds only, so the dev server's
// hot reload is never served from a cache. The worker itself never caches /api data.
if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
  });
}
