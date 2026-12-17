import { Capacitor } from '@capacitor/core';

const DEFAULT_NATIVE_API_BASE =
  'https://ais-pre-n3n7zfbdaz7iyw2fr7tomv-715876092473.europe-west1.run.app';

export function getNativeApiBaseUrl(): string {
  const configured = (import.meta.env?.VITE_API_BASE_URL as string | undefined)?.trim();
  const base = configured || DEFAULT_NATIVE_API_BASE;
  return base.replace(/\/+$/, '');
}

let bridgeInstalled = false;

/**
 * In Capacitor Android (https://localhost), relative /api/* calls resolve locally unless
 * redirected to the deployed backend API origin. Leaves web builds untouched.
 */
export function installCapacitorFetchBridge(): void {
  if (bridgeInstalled || typeof window === 'undefined') return;
  if (!Capacitor.isNativePlatform()) return;
  bridgeInstalled = true;

  const originalFetch = window.fetch.bind(window);
  const apiBase = getNativeApiBaseUrl();

  window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    try {
      if (typeof input === 'string' && input.startsWith('/api/')) {
        return originalFetch(`${apiBase}${input}`, init);
      }
      if (input instanceof Request) {
        const currentOrigin = window.location.origin;
        if (input.url.startsWith(`${currentOrigin}/api/`)) {
          const path = input.url.slice(currentOrigin.length);
          const nextReq = new Request(`${apiBase}${path}`, input);
          return originalFetch(nextReq, init);
        }
      }
    } catch {
      // Fallback to original fetch
    }
    return originalFetch(input, init);
  };
}
