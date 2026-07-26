import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { reportError } from './utils/crashReporter.ts';

if (typeof window !== 'undefined') {
  // Global Fetch Interceptor for Correlation IDs
  const originalFetch = window.fetch;
  window.fetch = async (input, init) => {
    const reqInit = init || {};
    const headers = new Headers(reqInit.headers || {});
    if (!headers.has('x-request-id')) {
      headers.set('x-request-id', crypto.randomUUID());
    }
    reqInit.headers = headers;
    return originalFetch(input, reqInit);
  };

  // Suppress benign Vite HMR websocket connection errors & unhandled rejections from polluting UI badges
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const reasonStr = reason ? String(reason.message || reason) : '';
    if (
      reasonStr.toLowerCase().includes('websocket') || 
      reasonStr.toLowerCase().includes('vite') ||
      reasonStr.toLowerCase().includes('webchannelconnection')
    ) {
      event.preventDefault();
      event.stopPropagation();
      console.log('[EcoTrack Debug - Suppressed benign HMR/Websocket error]:', reasonStr);
    } else {
      // It's a real unhandled rejection, report it
      reportError(reason instanceof Error ? reason : new Error(reasonStr), 'window.unhandledrejection');
    }
  });

  window.addEventListener('error', (event) => {
    const msg = event.message || '';
    if (
      msg.toLowerCase().includes('websocket') || 
      msg.toLowerCase().includes('vite') ||
      msg.toLowerCase().includes('webchannelconnection')
    ) {
      event.preventDefault();
      event.stopPropagation();
      console.log('[EcoTrack Debug - Suppressed benign HMR/Websocket error]:', msg);
    } else {
      // Report actual window errors
      reportError(event.error || new Error(msg), 'window.error');
    }
  });

  // Intercept console.warn / console.error to silence verbose Firestore WebChannel connection retries
  const originalWarn = console.warn;
  console.warn = (...args) => {
    const firstArg = args[0] ? String(args[0]) : '';
    if (
      firstArg.includes('@firebase/firestore') && 
      (firstArg.includes('WebChannelConnection') || firstArg.includes('Listen') || firstArg.includes('transport errored'))
    ) {
      // Silently log to prevent orange warning badge in Dev Console
      return;
    }
    originalWarn.apply(console, args);
  };
}

import {AuthProvider} from './contexts/AuthContext.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <AuthProvider>
        <App />
      </AuthProvider>
    </ErrorBoundary>
  </StrictMode>,
);

