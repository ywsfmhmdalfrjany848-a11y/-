import type { CityInfo } from '../types';
import type { AppSettings } from './storage';

export interface ServiceWorkerDiagnostics {
  notificationSupported: boolean;
  permission: NotificationPermission | 'unsupported';
  serviceWorkerSupported: boolean;
  serviceWorkerActive: boolean;
  serviceWorkerController: boolean;
  pushSupported: boolean;
  pushSubscribed: boolean;
  endpointHost?: string;
  error?: string;
}

export interface PushSchedulePayload {
  lat: number;
  lng: number;
  cityName: string;
  country: string;
  timezoneOffsetHours: number;
  timezoneName?: string;
  calcMethod: string;
  notificationsEnabled: boolean;
  adhanModes: AppSettings['adhanModes'];
  prePrayerAlerts: AppSettings['prePrayerAlerts'];
  prayerMuezzins: AppSettings['prayerMuezzins'];
  quranWirdReminder: AppSettings['quranWirdReminder'];
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function waitForReadyRegistration(timeoutMs = 5000): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing?.active) return existing;
    const race = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
    return race;
  } catch {
    return null;
  }
}

export async function getServiceWorkerDiagnostics(): Promise<ServiceWorkerDiagnostics> {
  const notificationSupported = typeof window !== 'undefined' && 'Notification' in window;
  const permission: NotificationPermission | 'unsupported' = notificationSupported
    ? Notification.permission
    : 'unsupported';
  const serviceWorkerSupported = typeof navigator !== 'undefined' && 'serviceWorker' in navigator;
  const pushSupported = isPushSupported();

  if (!serviceWorkerSupported) {
    return {
      notificationSupported,
      permission,
      serviceWorkerSupported: false,
      serviceWorkerActive: false,
      serviceWorkerController: false,
      pushSupported: false,
      pushSubscribed: false,
      error: 'المتصفح لا يدعم Service Worker',
    };
  }

  try {
    const reg = await waitForReadyRegistration(2500);
    const serviceWorkerActive = Boolean(reg?.active);
    const serviceWorkerController = Boolean(navigator.serviceWorker.controller);

    let pushSubscribed = false;
    let endpointHost: string | undefined;

    if (reg && 'pushManager' in reg) {
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        pushSubscribed = true;
        try {
          endpointHost = new URL(sub.endpoint).host;
        } catch {
          endpointHost = 'push-service';
        }
      }
    }

    return {
      notificationSupported,
      permission,
      serviceWorkerSupported,
      serviceWorkerActive,
      serviceWorkerController,
      pushSupported,
      pushSubscribed,
      endpointHost,
    };
  } catch (err) {
    return {
      notificationSupported,
      permission,
      serviceWorkerSupported,
      serviceWorkerActive: false,
      serviceWorkerController: false,
      pushSupported,
      pushSubscribed: false,
      error: err instanceof Error ? err.message : 'تعذر فحص Service Worker',
    };
  }
}

export function buildPushSchedulePayload(
  settings: AppSettings,
  activeLocation: CityInfo
): PushSchedulePayload {
  return {
    lat: activeLocation.lat,
    lng: activeLocation.lng,
    cityName: activeLocation.name,
    country: activeLocation.country,
    timezoneOffsetHours: activeLocation.timezone,
    timezoneName: activeLocation.timezoneName,
    calcMethod: settings.calcMethod,
    notificationsEnabled: settings.notificationsEnabled,
    adhanModes: settings.adhanModes,
    prePrayerAlerts: settings.prePrayerAlerts,
    prayerMuezzins: settings.prayerMuezzins,
    quranWirdReminder: settings.quranWirdReminder,
  };
}

async function fetchVapidPublicKey(): Promise<string> {
  const res = await fetch('/api/push/vapid-public-key');
  if (!res.ok) {
    throw new Error('تعذر الحصول على مفتاح Web Push من الخادم');
  }
  const data = (await res.json()) as { publicKey?: string };
  if (!data.publicKey) {
    throw new Error('مفتاح VAPID غير مهيأ على الخادم');
  }
  return data.publicKey;
}

/**
 * Ensures an active PushSubscription when requested (`createIfMissing`) and syncs user's
 * prayer location, calculation method, and alert preferences with the backend push scheduler.
 */
export async function syncPushSubscriptionWithServer(
  settings: AppSettings,
  activeLocation: CityInfo,
  options: { createIfMissing?: boolean } = {}
): Promise<{ ok: boolean; subscribed: boolean; error?: string }> {
  if (!isPushSupported()) {
    return {
      ok: false,
      subscribed: false,
      error: 'هذا المتصفح لا يدعم إشعارات الخلفية Web Push',
    };
  }

  if (Notification.permission !== 'granted') {
    return {
      ok: false,
      subscribed: false,
      error: 'يرجى منح إذن الإشعارات أولاً',
    };
  }

  const reg = await waitForReadyRegistration(5000);
  if (!reg || !('pushManager' in reg)) {
    return {
      ok: false,
      subscribed: false,
      error: 'لم يكتمل تفعيل Service Worker بعد، أعد المحاولة بعد لحظات',
    };
  }

  try {
    let subscription = await reg.pushManager.getSubscription();
    if (!subscription && options.createIfMissing) {
      const publicKey = await fetchVapidPublicKey();
      const applicationServerKey = urlBase64ToUint8Array(publicKey);
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey.buffer as ArrayBuffer,
      });
    }

    if (!subscription) {
      return { ok: true, subscribed: false };
    }

    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        schedule: buildPushSchedulePayload(settings, activeLocation),
      }),
    });

    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        ok: false,
        subscribed: true,
        error: errData.error || 'تعذر مزامنة جدول الصلاة مع خادم الإشعارات',
      };
    }

    return { ok: true, subscribed: true };
  } catch (err) {
    return {
      ok: false,
      subscribed: false,
      error:
        err instanceof Error
          ? err.message
          : 'تعذر الاشتراك في إشعارات الخلفية (تأكد من استخدام HTTPS أو متصفح مدعوم)',
    };
  }
}

export async function disablePushSubscription(): Promise<{ ok: boolean; error?: string }> {
  try {
    const reg = await waitForReadyRegistration(3000);
    if (!reg || !('pushManager' in reg)) {
      return { ok: true };
    }
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch('/api/push/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      }).catch(() => {});
      await sub.unsubscribe();
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر إلغاء إشعارات الخلفية',
    };
  }
}

export async function sendServerTestWebPush(
  settings: AppSettings,
  activeLocation: CityInfo,
  silent: boolean = false
): Promise<{ ok: boolean; error?: string }> {
  if (!isPushSupported()) {
    return { ok: false, error: 'المتصفح لا يدعم Web Push' };
  }
  if (Notification.permission !== 'granted') {
    return { ok: false, error: 'يرجى منح إذن الإشعارات أولاً' };
  }

  const syncRes = await syncPushSubscriptionWithServer(settings, activeLocation, {
    createIfMissing: true,
  });
  if (!syncRes.ok || !syncRes.subscribed) {
    return {
      ok: false,
      error: syncRes.error || 'تعذر تسجيل اشتراك Push على المتصفح',
    };
  }

  const reg = await waitForReadyRegistration(3000);
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  if (!sub) {
    return { ok: false, error: 'لا يوجد اشتراك Push نشط' };
  }

  const res = await fetch('/api/push/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      endpoint: sub.endpoint,
      silent,
    }),
  });

  if (res.ok) {
    return { ok: true };
  }

  const data = (await res.json().catch(() => ({}))) as { error?: string; expired?: boolean };
  if (res.status === 410 || data.expired) {
    // Refresh expired push subscription cleanly
    await sub.unsubscribe().catch(() => {});
    const retrySync = await syncPushSubscriptionWithServer(settings, activeLocation, {
      createIfMissing: true,
    });
    if (retrySync.ok && retrySync.subscribed) {
      const freshSub = reg ? await reg.pushManager.getSubscription() : null;
      if (freshSub) {
        const retryRes = await fetch('/api/push/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: freshSub.endpoint, silent }),
        });
        if (retryRes.ok) return { ok: true };
      }
    }
  }

  return {
    ok: false,
    error: data.error || 'تعذر إرسال إشعار الخلفية من الخادم',
  };
}
