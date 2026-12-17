import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { clientsClaim } from 'workbox-core';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

interface SwPushDataPayload {
  title?: string;
  body?: string;
  tag?: string;
  silent?: boolean;
  renotify?: boolean;
  url?: string;
  prayerKey?: string;
  type?: 'adhan' | 'pre_prayer' | 'quran_wird' | 'test' | string;
  timestamp?: number;
}

interface SwWindowClient {
  id: string;
  url: string;
  focused?: boolean;
  visibilityState?: string;
  focus: () => Promise<SwWindowClient>;
  navigate?: (url: string) => Promise<SwWindowClient | null>;
  postMessage: (message: unknown) => void;
}

interface SwRegistration {
  showNotification: (title: string, options?: NotificationOptions & { renotify?: boolean; vibrate?: number[] }) => Promise<void>;
}

interface SwGlobalScope {
  __WB_MANIFEST?: Array<{ url: string; revision: string | null } | string>;
  location: Location;
  registration: SwRegistration;
  clients: {
    matchAll: (opts?: { type?: 'window' | 'worker' | 'sharedworker' | 'all'; includeUncontrolled?: boolean }) => Promise<SwWindowClient[]>;
    openWindow: (url: string) => Promise<SwWindowClient | null>;
  };
  skipWaiting: () => Promise<void>;
  addEventListener: (type: string, listener: (event: unknown) => void) => void;
}

const swSelf = self as unknown as SwGlobalScope;

// Activate new service worker immediately and claim clients
swSelf.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();

const manifestEntries = (self as unknown as SwGlobalScope).__WB_MANIFEST || [];
precacheAndRoute(manifestEntries);

// Register SPA offline navigation fallback only when index.html is in precache manifest (production)
const hasPrecachedIndex = manifestEntries.some((entry) => {
  const url = typeof entry === 'string' ? entry : entry?.url;
  return typeof url === 'string' && (url === 'index.html' || url === '/index.html' || url.endsWith('/index.html'));
});

if (hasPrecachedIndex) {
  registerRoute(
    new NavigationRoute(createHandlerBoundToURL('/index.html'), {
      denylist: [/^\/api\//, /^\/\.well-known\//],
    })
  );
}

// Runtime caching for Google Fonts
registerRoute(
  ({ url }) => /^https:\/\/fonts\.googleapis\.com\/.*/i.test(url.href),
  new CacheFirst({
    cacheName: 'google-fonts-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  })
);

registerRoute(
  ({ url }) => /^https:\/\/fonts\.gstatic\.com\/.*/i.test(url.href),
  new CacheFirst({
    cacheName: 'gstatic-fonts-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  })
);

swSelf.addEventListener('message', (rawEvent) => {
  const event = rawEvent as { data?: { type?: string } };
  if (event?.data?.type === 'SKIP_WAITING') {
    void swSelf.skipWaiting();
  }
});

// Handle real Web Push events (works when app is closed, minimized, or screen locked)
swSelf.addEventListener('push', (rawEvent) => {
  const event = rawEvent as {
    data?: { json: () => unknown; text: () => string };
    waitUntil: (promise: Promise<unknown>) => void;
  };

  let payload: SwPushDataPayload = {};
  if (event.data) {
    try {
      payload = (event.data.json() as SwPushDataPayload) || {};
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const isSilent = Boolean(payload.silent);
  const title = payload.title || '🕌 يلا صلي — تنبيه الصلاة';
  const body =
    payload.body ||
    'حان موعد الذكر والصلاة. حافظ على صلاتك في وقتها «صلاتك نور حياتك».';
  const tag = payload.tag || `yalla_salli_${payload.type || 'push'}_${Date.now()}`;

  const notificationOptions: NotificationOptions & {
    renotify?: boolean;
    vibrate?: number[];
  } = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag,
    renotify: typeof payload.renotify === 'boolean' ? payload.renotify : payload.type === 'test',
    silent: isSilent,
    vibrate: isSilent ? undefined : [200, 100, 200],
    dir: 'rtl',
    lang: 'ar',
    requireInteraction: payload.type === 'adhan' && !isSilent,
    data: {
      url: payload.url || '/#prayer',
      prayerKey: payload.prayerKey || '',
      type: payload.type || 'general',
      silent: isSilent,
      timestamp: payload.timestamp || Date.now(),
    },
  };

  event.waitUntil(
    (async () => {
      const windowClients = await swSelf.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      // Notify any active foreground client so it can coordinate UI/Adhan state
      for (const client of windowClients) {
        try {
          client.postMessage({
            type: 'YALLA_SALLI_PUSH_RECEIVED',
            payload,
          });
        } catch {
          // Ignore client postMessage error
        }
      }

      await swSelf.registration.showNotification(title, notificationOptions);
    })()
  );
});

// Handle notification tap: focus or open app and route to target section (or trigger Adhan on tap)
swSelf.addEventListener('notificationclick', (rawEvent) => {
  const event = rawEvent as {
    notification: {
      close: () => void;
      data?: {
        url?: string;
        prayerKey?: string;
        type?: string;
        silent?: boolean;
      };
    };
    waitUntil: (promise: Promise<unknown>) => void;
  };

  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = data.url || '/#prayer';

  event.waitUntil(
    (async () => {
      const windowClients = await swSelf.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      const matchingClient = windowClients.find((c) => {
        try {
          return new URL(c.url).origin === swSelf.location.origin;
        } catch {
          return false;
        }
      });

      if (matchingClient) {
        await matchingClient.focus();
        matchingClient.postMessage({
          type: 'YALLA_SALLI_NOTIFICATION_CLICK',
          data,
        });
        return;
      }

      if (swSelf.clients.openWindow) {
        await swSelf.clients.openWindow(targetUrl);
      }
    })()
  );
});
