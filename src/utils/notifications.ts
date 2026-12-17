/**
 * Notifications utility for Yalla Salli
 * Uses ServiceWorkerRegistration.showNotification (Android/PWA compatible) + Web Notification fallback,
 * persisted local-date deduplication, and strict per-prayer Adhan mode handling ('full' | 'silent' | 'off').
 */

import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type {
  AdhanAlertMode,
  PrayerAdhanModeSettings,
  PrayerAdhanToggleSettings,
  PrayerTimes,
  PrePrayerAlertSettings,
  QuranWirdReminderSettings,
} from '../types';
import { playCompletionChime } from './audio';
import {
  ADHAN_CHANNEL_ID,
  ensureNativeAndroidNotificationChannels,
  REMINDERS_CHANNEL_ID,
  requestNativeAndroidPermissions,
  SILENT_CHANNEL_ID,
} from './nativeAndroidBridge';
import { getLocationTimeParts, toArabicDigits } from './prayerMath';
import { waitForReadyRegistration } from './pushClient';
import type { LastReadInfo } from './storage';

const ALERT_HISTORY_STORAGE_KEY = 'yalla_salli_alert_history_v1';
const sentAlertsInMemory = new Set<string>();

type FivePrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

const FIVE_PRAYERS: { key: FivePrayerKey; nameAr: string }[] = [
  { key: 'fajr', nameAr: 'الفجر' },
  { key: 'dhuhr', nameAr: 'الظهر' },
  { key: 'asr', nameAr: 'العصر' },
  { key: 'maghrib', nameAr: 'المغرب' },
  { key: 'isha', nameAr: 'العشاء' },
];

export interface LocationTimeContext {
  timezoneHours?: number;
  timezoneName?: string;
}

export interface SystemNotificationOptions {
  tag?: string;
  silent?: boolean;
  renotify?: boolean;
  url?: string;
  prayerKey?: string;
  type?: string;
  onClickAction?: () => void;
}

export function isNotificationSupported(): boolean {
  if (Capacitor.isNativePlatform()) return true;
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (Capacitor.isNativePlatform()) return 'granted';
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    return requestNativeAndroidPermissions();
  }
  if (!isNotificationSupported()) return false;
  try {
    if (Notification.permission === 'granted') return true;
    const res = await Notification.requestPermission();
    return res === 'granted';
  } catch {
    return false;
  }
}

function readAlertHistory(currentDateKey: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(ALERT_HISTORY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    if (!parsed || typeof parsed !== 'object') return {};

    // Prune older days cleanly
    const pruned: Record<string, string> = {};
    let mutated = false;
    for (const [k, d] of Object.entries(parsed)) {
      if (d === currentDateKey) {
        pruned[k] = d;
      } else {
        mutated = true;
      }
    }
    if (mutated) {
      localStorage.setItem(ALERT_HISTORY_STORAGE_KEY, JSON.stringify(pruned));
    }
    return pruned;
  } catch {
    return {};
  }
}

function hasAlertBeenSent(key: string, currentDateKey: string): boolean {
  if (sentAlertsInMemory.has(key)) return true;
  const history = readAlertHistory(currentDateKey);
  if (history[key] === currentDateKey) {
    sentAlertsInMemory.add(key);
    return true;
  }
  return false;
}

function markAlertSent(key: string, currentDateKey: string): void {
  sentAlertsInMemory.add(key);
  try {
    const history = readAlertHistory(currentDateKey);
    history[key] = currentDateKey;
    localStorage.setItem(ALERT_HISTORY_STORAGE_KEY, JSON.stringify(history));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Sends a system notification safely across Desktop AND Android Chrome/PWA.
 * Uses ServiceWorkerRegistration.showNotification first (mandatory on Android where
 * `new Notification()` throws Illegal constructor), then falls back to `new Notification()`.
 */
export async function sendSystemNotification(
  title: string,
  body: string,
  tagOrOptions?: string | SystemNotificationOptions,
  legacyOnClickAction?: () => void
): Promise<boolean> {
  const opts: SystemNotificationOptions =
    typeof tagOrOptions === 'string' || tagOrOptions === undefined
      ? { tag: tagOrOptions, onClickAction: legacyOnClickAction }
      : tagOrOptions;

  const isSilent = Boolean(opts.silent);
  const tag = opts.tag || 'yalla_salli_prayer_alert';

  if (Capacitor.isNativePlatform()) {
    try {
      await ensureNativeAndroidNotificationChannels();
      const channelId = isSilent
        ? SILENT_CHANNEL_ID
        : opts.type === 'adhan'
        ? ADHAN_CHANNEL_ID
        : REMINDERS_CHANNEL_ID;
      const numericId =
        Math.abs(
          tag.split('').reduce((acc, ch) => ((acc * 31 + ch.charCodeAt(0)) | 0), 7)
        ) % 2000000000 + 1;
      await LocalNotifications.schedule({
        notifications: [
          {
            id: numericId,
            title,
            body,
            channelId,
            smallIcon: 'ic_stat_yalla_salli',
            extra: {
              url: opts.url || '/#prayer',
              prayerKey: opts.prayerKey || '',
              type: opts.type || 'general',
            },
          },
        ],
      });
      return true;
    } catch (err) {
      console.warn('Capacitor LocalNotifications.schedule failed:', err);
      return false;
    }
  }

  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }

  // 1. Preferred: ServiceWorkerRegistration.showNotification (works on Android & Desktop PWA)
  try {
    const reg = await waitForReadyRegistration(1800);
    if (reg && typeof reg.showNotification === 'function') {
      const swOptions: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag,
        renotify: typeof opts.renotify === 'boolean' ? opts.renotify : false,
        silent: isSilent,
        vibrate: isSilent ? undefined : [200, 100, 200],
        dir: 'rtl',
        lang: 'ar',
        data: {
          url: opts.url || '/#prayer',
          prayerKey: opts.prayerKey || '',
          type: opts.type || 'general',
          silent: isSilent,
        },
      };
      await reg.showNotification(title, swOptions);
      return true;
    }
  } catch (err) {
    console.warn('ServiceWorker showNotification failed, trying window.Notification:', err);
  }

  // 2. Fallback: window.Notification (works on Desktop browsers)
  try {
    const notification = new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag,
      silent: isSilent,
      dir: 'rtl',
      lang: 'ar',
    });

    notification.onclick = () => {
      window.focus();
      opts.onClickAction?.();
      notification.close();
    };

    if (!isSilent && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([30, 40, 60]);
    }

    return true;
  } catch (err) {
    console.warn('Notification constructor failed:', err);
    return false;
  }
}

/** Send an immediate verified test notification */
export async function sendTestPrePrayerNotification(
  silent: boolean = false
): Promise<{ ok: boolean; error?: string }> {
  if (Capacitor.isNativePlatform()) {
    const granted = await requestNativeAndroidPermissions();
    if (!granted) {
      return { ok: false, error: 'يرجى السماح بإذن الإشعارات للتطبيق من إعدادات الهاتف.' };
    }
  } else {
    if (!isNotificationSupported()) {
      return { ok: false, error: 'هذا المتصفح لا يدعم واجهة الإشعارات.' };
    }
    if (Notification.permission !== 'granted') {
      return { ok: false, error: 'يرجى أولاً السماح بإشعارات المتصفح من الزر أعلاه.' };
    }
  }

  const title = silent
    ? '🕌 اختبار التنبيه الصامت — يلا صلي'
    : '🕌 إشعارات تطبيق يلا صلي مفعّلة';
  const body = silent
    ? 'هذا إشعار تجريبي صامت بدون صوت للتأكد من عمل التنبيهات على جهازك.'
    : 'ستصلك تنبيهات الصلاة قبل الأذان وعند دخول الوقت بإذن الله «صلاتك نور حياتك»';

  const sent = await sendSystemNotification(title, body, {
    tag: `yalla_salli_test_${Date.now()}`,
    silent,
    renotify: true,
    type: 'test',
    url: '/#settings',
  });

  if (!sent) {
    return {
      ok: false,
      error: 'تعذر عرض إشعار النظام (تحقق من تفعيل Service Worker وإعدادات إشعارات المتصفح).',
    };
  }

  if (!silent) {
    playCompletionChime();
  }
  return { ok: true };
}

/** Check prayer times and trigger prior notification if due */
export function checkAndTriggerPrePrayerAlerts(
  prayerTimes: PrayerTimes,
  alerts: PrePrayerAlertSettings,
  now: Date = new Date(),
  onInAppNotify?: (title: string, body: string) => void,
  locationCtx?: LocationTimeContext,
  soundEnabled: boolean = true
): void {
  const loc = getLocationTimeParts(now, locationCtx?.timezoneName, locationCtx?.timezoneHours);
  const currentMinutesSinceMidnight = loc.totalMinutes;
  const dateKey = loc.dateKey;
  const minutesBefore = alerts.minutesBefore || 15;

  FIVE_PRAYERS.forEach(({ key, nameAr }) => {
    if (!alerts[key]) return;

    const timeStr = prayerTimes[key];
    if (!timeStr || !timeStr.includes(':')) return;

    const [h, m] = timeStr.split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return;

    const prayerMinutesSinceMidnight = h * 60 + m;
    const alertTriggerMinutes = prayerMinutesSinceMidnight - minutesBefore;
    if (alertTriggerMinutes < 0) return;

    const diff = currentMinutesSinceMidnight - alertTriggerMinutes;
    const alertKey = `${dateKey}_${key}_pre${minutesBefore}`;

    if (diff >= 0 && diff <= 1 && !hasAlertBeenSent(alertKey, dateKey)) {
      markAlertSent(alertKey, dateKey);

      const title = `🕌 اقترب موعد صلاة ${nameAr}`;
      const body = `متبقي ${toArabicDigits(minutesBefore)} دقيقة على موعد أذان ${nameAr}. استعد للوضوء وتجهيز قلبك للقاء الله تعالى.`;

      void sendSystemNotification(title, body, {
        tag: `yalla_salli_${alertKey}`,
        silent: false,
        type: 'pre_prayer',
        prayerKey: key,
        url: '/#prayer',
      });
      onInAppNotify?.(title, body);
      if (soundEnabled) {
        playCompletionChime();
      }
    }
  });
}

/**
 * Check if a prayer has concluded (20 mins after prayer start)
 * so we can automatically display the chosen 'أدعية ما بعد الأذان' popup.
 */
export function checkAndTriggerPostPrayerDua(
  prayerTimes: PrayerTimes,
  now: Date = new Date(),
  onTriggerPostPrayerDua: (prayerNameAr: string) => void,
  locationCtx?: LocationTimeContext
): void {
  const loc = getLocationTimeParts(now, locationCtx?.timezoneName, locationCtx?.timezoneHours);
  const currentMinutesSinceMidnight = loc.totalMinutes;
  const dateKey = loc.dateKey;

  FIVE_PRAYERS.forEach(({ key, nameAr }) => {
    const timeStr = prayerTimes[key];
    if (!timeStr || !timeStr.includes(':')) return;

    const [h, m] = timeStr.split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return;

    const prayerMinutesSinceMidnight = h * 60 + m;
    const postPrayerTriggerMin = prayerMinutesSinceMidnight + 20;
    const diff = currentMinutesSinceMidnight - postPrayerTriggerMin;
    const duaKey = `${dateKey}_${key}_post_dua`;

    if (diff >= 0 && diff <= 1 && !hasAlertBeenSent(duaKey, dateKey)) {
      markAlertSent(duaKey, dateKey);
      onTriggerPostPrayerDua(nameAr);
    }
  });
}

/**
 * Check if it is time for the user's daily Quran Wird reminder and fire
 * both a system notification and an in-app prompt directing to the last page.
 */
export function checkAndTriggerQuranWirdReminder(
  reminder: QuranWirdReminderSettings,
  lastRead: LastReadInfo,
  now: Date = new Date(),
  onTriggerWirdPopup: () => void,
  onNavigateToLastPage: () => void,
  locationCtx?: LocationTimeContext,
  notificationsEnabled: boolean = true
): void {
  if (!reminder.enabled || !reminder.time) return;

  const [targetH, targetM] = reminder.time.split(':').map(Number);
  if (isNaN(targetH) || isNaN(targetM)) return;

  const loc = getLocationTimeParts(now, locationCtx?.timezoneName, locationCtx?.timezoneHours);
  const targetMin = targetH * 60 + targetM;
  const diff = loc.totalMinutes - targetMin;
  const dateKey = loc.dateKey;
  const wirdKey = `${dateKey}_quran_wird_${reminder.time}`;

  if (diff >= 0 && diff <= 1 && !hasAlertBeenSent(wirdKey, dateKey)) {
    markAlertSent(wirdKey, dateKey);

    const title = '📖 حان موعد وردك اليومي من القرآن الكريم';
    const body = `وصلت إلى سورة ${lastRead.surahName} — صفحة ${toArabicDigits(lastRead.pageNumber)} (الآية ${toArabicDigits(lastRead.ayahNumber)}). اضغط للمتابعة!`;

    if (notificationsEnabled) {
      void sendSystemNotification(title, body, {
        tag: `yalla_salli_${wirdKey}`,
        silent: false,
        type: 'quran_wird',
        url: '/#quran',
        onClickAction: onNavigateToLastPage,
      });
    }
    playCompletionChime();
    onTriggerWirdPopup();
  }
}

function resolvePrayerAlertMode(
  key: FivePrayerKey,
  adhanModes?: PrayerAdhanModeSettings,
  adhanEnabled?: PrayerAdhanToggleSettings
): AdhanAlertMode {
  if (adhanModes && adhanModes[key]) {
    return adhanModes[key];
  }
  if (adhanEnabled) {
    return adhanEnabled[key] === false ? 'off' : 'full';
  }
  return 'full';
}

/**
 * Check if exact prayer time has arrived, strictly respect per-prayer mode
 * ('full' -> notification + full Muezzin Adhan, 'silent' -> silent notification without audio, 'off' -> skipped),
 * and guarantee zero duplicate playback for the same prayer/day.
 */
export function checkAndTriggerAdhanOnTime(
  prayerTimes: PrayerTimes,
  now: Date = new Date(),
  onPlayAdhan: (prayerNameAr: string, prayerKey: FivePrayerKey) => void,
  adhanEnabled?: PrayerAdhanToggleSettings,
  adhanModes?: PrayerAdhanModeSettings,
  locationCtx?: LocationTimeContext,
  notificationsEnabled: boolean = true
): void {
  const loc = getLocationTimeParts(now, locationCtx?.timezoneName, locationCtx?.timezoneHours);
  const currentMinutesSinceMidnight = loc.totalMinutes;
  const dateKey = loc.dateKey;

  FIVE_PRAYERS.forEach(({ key, nameAr }) => {
    const mode = resolvePrayerAlertMode(key, adhanModes, adhanEnabled);
    if (mode === 'off') return;

    const timeStr = prayerTimes[key];
    if (!timeStr || !timeStr.includes(':')) return;

    const [h, m] = timeStr.split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return;

    const prayerMin = h * 60 + m;
    const diff = currentMinutesSinceMidnight - prayerMin;
    const adhanKey = `${dateKey}_${key}_adhan`;

    // Allow [0, 1] min window so throttled timers never skip a prayer, locked strictly once per day
    if (diff >= 0 && diff <= 1 && !hasAlertBeenSent(adhanKey, dateKey)) {
      markAlertSent(adhanKey, dateKey);

      if (mode === 'silent') {
        if (notificationsEnabled) {
          void sendSystemNotification(
            `🕌 دخول وقت صلاة ${nameAr}`,
            `دخل الآن وقت صلاة ${nameAr} (تنبيه بدون صوت حسب إعداداتك).`,
            {
              tag: `yalla_salli_${adhanKey}`,
              silent: true,
              type: 'adhan',
              prayerKey: key,
              url: '/#prayer',
            }
          );
        }
        return;
      }

      // Mode === 'full': send notification AND play Muezzin Adhan audio
      if (notificationsEnabled) {
        void sendSystemNotification(
          `حان الآن موعد أذان ${nameAr} 🕌`,
          `الله أكبر، الله أكبر. حي على الصلاة، حي على الفلاح. وقت صلاة ${nameAr}.`,
          {
            tag: `yalla_salli_${adhanKey}`,
            silent: false,
            type: 'adhan',
            prayerKey: key,
            url: `/?playAdhan=${key}#prayer`,
          }
        );
      }

      onPlayAdhan(nameAr, key);
    }
  });
}
