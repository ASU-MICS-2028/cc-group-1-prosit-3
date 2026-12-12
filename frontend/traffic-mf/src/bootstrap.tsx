import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import App from './App';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <BrowserRouter>
        <div className="min-h-screen bg-[#050811] p-6 text-slate-100">
          <App />
        </div>
      </BrowserRouter>
    </React.StrictMode>,
  );
}
