/**
 * Platform helpers: the same React app runs as a normal website and as a
 * browser extension page (chrome-extension://<id>/index.html).
 *
 * - Web: path routing (/cong-viec), API on the same origin (/api/...).
 * - Extension: hash routing (index.html#/cong-viec) because the extension has no
 *   SPA fallback, and API calls go to the deployed backend (API_BASE).
 */

export const IS_EXTENSION =
  typeof window !== 'undefined' &&
  /^(chrome|moz|safari-web)-extension:$/.test(window.location.protocol);

/** Backend used when running inside the extension. Override with VITE_API_BASE at build time. */
export const API_BASE: string = (
  (import.meta as any).env?.VITE_API_BASE || 'https://h161.lamq616.workers.dev'
).replace(/\/+$/, '');

/** Current in-app route, e.g. "/cong-viec". */
export function getCurrentPath(): string {
  if (typeof window === 'undefined') return '/';
  if (IS_EXTENSION) {
    const hash = window.location.hash.replace(/^#/, '');
    return hash.startsWith('/') ? hash : '/';
  }
  return window.location.pathname || '/';
}

/** URL to put in the address bar for an in-app route. */
export function toAppUrl(path: string): string {
  return IS_EXTENSION ? `#${path}` : path;
}

/**
 * In the extension, rewrite relative "/api/..." requests to the deployed backend.
 * Called once at startup; no-op on the website.
 */
export function installExtensionApiProxy(): void {
  if (!IS_EXTENSION || typeof window === 'undefined') return;
  const originalFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === 'string' && (input === '/api' || input.startsWith('/api/'))) {
      return originalFetch(API_BASE + input, init);
    }
    if (input instanceof URL && input.origin === window.location.origin && input.pathname.startsWith('/api')) {
      return originalFetch(API_BASE + input.pathname + input.search, init);
    }
    return originalFetch(input as RequestInfo, init);
  };
}
