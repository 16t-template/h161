import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { IS_EXTENSION, installExtensionApiProxy } from './utils/platform';

installExtensionApiProxy();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// Register Service Worker for PWA & Push Notifications
// (skipped inside the browser extension: it has its own background worker)
if (typeof window !== 'undefined' && !IS_EXTENSION && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        console.log('✅ ERP Service Worker đã sẵn sàng:', reg.scope);
      })
      .catch((err) => {
        console.warn('⚠️ Service Worker đăng ký thất bại:', err);
      });
  });
}

