import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './base.css';
import App from './App';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <BrowserRouter>
        <div className="min-h-screen bg-white p-6 font-sans text-ink">
          <App />
        </div>
      </BrowserRouter>
    </React.StrictMode>,
  );
}
