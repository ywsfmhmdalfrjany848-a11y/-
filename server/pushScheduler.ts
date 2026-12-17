import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type express from 'express';
import * as webpush from 'web-push';
import type {
  AdhanAlertMode,
  PrayerAdhanModeSettings,
  PrayerMuezzinSettings,
  PrayerTimes,
  PrePrayerAlertSettings,
  QuranWirdReminderSettings,
} from '../src/types/index.ts';
import {
  CALCULATION_METHODS,
  calculatePrayerTimes,
  formatAladhanDate,
  getLocationTimeParts,
} from '../src/utils/prayerMath.ts';
import { MUEZZINS } from '../src/data/islamicData.ts';

type FivePrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

const FIVE_PRAYERS: { key: FivePrayerKey; nameAr: string }[] = [
  { key: 'fajr', nameAr: 'الفجر' },
  { key: 'dhuhr', nameAr: 'الظهر' },
  { key: 'asr', nameAr: 'العصر' },
  { key: 'maghrib', nameAr: 'المغرب' },
  { key: 'isha', nameAr: 'العشاء' },
];

export interface ValidatedPushSubscription {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface SubscriberSchedule {
  lat: number;
  lng: number;
  cityName: string;
  country: string;
  timezoneOffsetHours: number;
  timezoneName?: string;
  calcMethod: string;
  notificationsEnabled: boolean;
  adhanModes: PrayerAdhanModeSettings;
  prePrayerAlerts: PrePrayerAlertSettings;
  prayerMuezzins: PrayerMuezzinSettings;
  quranWirdReminder: QuranWirdReminderSettings;
}

export interface StoredPushSubscriber {
  id: string;
  subscription: ValidatedPushSubscription;
  schedule: SubscriberSchedule;
  sentKeys: Record<string, string>; // key -> dateKey
  createdAtMs: number;
  updatedAtMs: number;
}

interface PushSubscriptionsStore {
  subscribersById: Record<string, StoredPushSubscriber>;
}

interface VapidKeysFile {
  publicKey: string;
  privateKey: string;
}

export interface DuePushMessage {
  dedupeKey: string;
  dateKey: string;
  payload: {
    title: string;
    body: string;
    tag: string;
    silent: boolean;
    renotify: boolean;
    url: string;
    prayerKey: string;
    type: 'adhan' | 'pre_prayer' | 'quran_wird';
    timestamp: number;
  };
}

function hashEndpoint(endpoint: string): string {
  return crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 32);
}

function atomicWriteJson(filePath: string, data: unknown): void {
  const tmpPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function isPrivateOrDisallowedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (
    /^10\./.test(lower) ||
    /^192\.168\./.test(lower) ||
    /^169\.254\./.test(lower) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(lower)
  ) {
    return true;
  }
  return false;
}

export function validatePushSubscriptionInput(raw: unknown): ValidatedPushSubscription | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const endpoint = typeof obj.endpoint === 'string' ? obj.endpoint.trim() : '';
  if (!endpoint || endpoint.length > 1024) return null;

  try {
    const parsedUrl = new URL(endpoint);
    if (parsedUrl.protocol !== 'https:' || isPrivateOrDisallowedHost(parsedUrl.hostname)) {
      return null;
    }
  } catch {
    return null;
  }

  const keys = obj.keys as Record<string, unknown> | undefined;
  if (!keys || typeof keys !== 'object') return null;
  const p256dh = typeof keys.p256dh === 'string' ? keys.p256dh.trim() : '';
  const auth = typeof keys.auth === 'string' ? keys.auth.trim() : '';
  if (!p256dh || !auth || p256dh.length > 300 || auth.length > 200) {
    return null;
  }

  return {
    endpoint,
    expirationTime: typeof obj.expirationTime === 'number' ? obj.expirationTime : null,
    keys: { p256dh, auth },
  };
}

function sanitizeMode(val: unknown): AdhanAlertMode {
  if (val === 'full' || val === 'silent' || val === 'off') return val;
  return 'full';
}

function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== 'string' || !tz.trim() || tz.length > 80) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz.trim() }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function sanitizeScheduleInput(raw: unknown): SubscriberSchedule | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  const lat = Number(s.lat);
  const lng = Number(s.lng);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) return null;
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) return null;

  const tzOffsetRaw = Number(s.timezoneOffsetHours);
  const timezoneOffsetHours =
    Number.isFinite(tzOffsetRaw) && tzOffsetRaw >= -12 && tzOffsetRaw <= 14 ? tzOffsetRaw : 2;
  const timezoneName = isValidTimeZone(s.timezoneName) ? s.timezoneName.trim() : undefined;

  const calcMethod = CALCULATION_METHODS.some((m) => m.id === s.calcMethod)
    ? String(s.calcMethod)
    : 'egypt';

  const rawModes = (s.adhanModes && typeof s.adhanModes === 'object' ? s.adhanModes : {}) as Record<
    string,
    unknown
  >;
  const adhanModes: PrayerAdhanModeSettings = {
    fajr: sanitizeMode(rawModes.fajr),
    dhuhr: sanitizeMode(rawModes.dhuhr),
    asr: sanitizeMode(rawModes.asr),
    maghrib: sanitizeMode(rawModes.maghrib),
    isha: sanitizeMode(rawModes.isha),
  };

  const rawPre = (
    s.prePrayerAlerts && typeof s.prePrayerAlerts === 'object' ? s.prePrayerAlerts : {}
  ) as Record<string, unknown>;
  const minsRaw = Number(rawPre.minutesBefore);
  const minutesBefore = Number.isFinite(minsRaw) ? Math.min(60, Math.max(5, Math.round(minsRaw))) : 15;
  const prePrayerAlerts: PrePrayerAlertSettings = {
    fajr: rawPre.fajr !== false,
    dhuhr: rawPre.dhuhr !== false,
    asr: rawPre.asr !== false,
    maghrib: rawPre.maghrib !== false,
    isha: rawPre.isha !== false,
    minutesBefore,
  };

  const rawMuezzins = (
    s.prayerMuezzins && typeof s.prayerMuezzins === 'object' ? s.prayerMuezzins : {}
  ) as Record<string, unknown>;
  const safeMuezzinId = (val: unknown, fallback: string) =>
    typeof val === 'string' && MUEZZINS.some((m) => m.id === val) ? val : fallback;
  const prayerMuezzins: PrayerMuezzinSettings = {
    fajr: safeMuezzinId(rawMuezzins.fajr, 'nasr_eldin_tobar'),
    dhuhr: safeMuezzinId(rawMuezzins.dhuhr, 'makkah_ali_mulla'),
    asr: safeMuezzinId(rawMuezzins.asr, 'madinah_essam_bukhari'),
    maghrib: safeMuezzinId(rawMuezzins.maghrib, 'abdulbasit'),
    isha: safeMuezzinId(rawMuezzins.isha, 'alafasy'),
  };

  const rawWird = (
    s.quranWirdReminder && typeof s.quranWirdReminder === 'object' ? s.quranWirdReminder : {}
  ) as Record<string, unknown>;
  const rawTime = typeof rawWird.time === 'string' && /^\d{2}:\d{2}$/.test(rawWird.time) ? rawWird.time : '20:00';
  const rawDailyPages = Number(rawWird.khatmaDailyPages);
  const khatmaDailyPages =
    Number.isFinite(rawDailyPages) && rawDailyPages >= 1 && rawDailyPages <= 604
      ? Math.round(rawDailyPages)
      : undefined;
  const khatmaStartSurah =
    typeof rawWird.khatmaStartSurah === 'string' && rawWird.khatmaStartSurah.trim()
      ? rawWird.khatmaStartSurah.trim().slice(0, 60)
      : undefined;
  const quranWirdReminder: QuranWirdReminderSettings = {
    enabled: Boolean(rawWird.enabled),
    time: rawTime,
    ...(khatmaDailyPages ? { khatmaDailyPages } : {}),
    ...(khatmaStartSurah ? { khatmaStartSurah } : {}),
  };

  return {
    lat,
    lng,
    cityName: typeof s.cityName === 'string' ? s.cityName.trim().slice(0, 80) : 'القاهرة',
    country: typeof s.country === 'string' ? s.country.trim().slice(0, 80) : '',
    timezoneOffsetHours,
    timezoneName,
    calcMethod,
    notificationsEnabled: s.notificationsEnabled !== false,
    adhanModes,
    prePrayerAlerts,
    prayerMuezzins,
    quranWirdReminder,
  };
}

/**
 * Pure schedule evaluator: computes which Web Push messages are due for a subscriber at `now`.
 */
export function evaluateSubscriberDuePushes(
  subscriber: StoredPushSubscriber,
  prayerTimes: PrayerTimes,
  now: Date = new Date()
): DuePushMessage[] {
  const { schedule, sentKeys } = subscriber;
  if (!schedule.notificationsEnabled) return [];

  const loc = getLocationTimeParts(now, schedule.timezoneName, schedule.timezoneOffsetHours);
  const currentMin = loc.totalMinutes;
  const dateKey = loc.dateKey;
  const due: DuePushMessage[] = [];

  for (const { key, nameAr } of FIVE_PRAYERS) {
    const timeStr = prayerTimes[key];
    if (!timeStr || !timeStr.includes(':')) continue;
    const [h, m] = timeStr.split(':').map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) continue;
    const prayerMin = h * 60 + m;

    // 1. Pre-prayer reminder (e.g., 15 minutes before)
    if (schedule.prePrayerAlerts[key]) {
      const minsBefore = schedule.prePrayerAlerts.minutesBefore || 15;
      const triggerMin = prayerMin - minsBefore;
      const diff = currentMin - triggerMin;
      const preKey = `${dateKey}_${key}_pre${minsBefore}`;
      if (triggerMin >= 0 && diff >= 0 && diff <= 1 && !sentKeys[preKey]) {
        due.push({
          dedupeKey: preKey,
          dateKey,
          payload: {
            title: `🕌 اقترب موعد صلاة ${nameAr}`,
            body: `متبقي ${minsBefore} دقيقة على أذان ${nameAr} (${schedule.cityName}). استعد للوضوء والصلاة.`,
            tag: `yalla_salli_${preKey}`,
            silent: false,
            renotify: false,
            url: '/#prayer',
            prayerKey: key,
            type: 'pre_prayer',
            timestamp: now.getTime(),
          },
        });
      }
    }

    // 2. Exact prayer time alert (Full Adhan vs Silent vs Off)
    const mode = schedule.adhanModes[key];
    if (mode !== 'off') {
      const diff = currentMin - prayerMin;
      const adhanKey = `${dateKey}_${key}_adhan`;
      if (diff >= 0 && diff <= 1 && !sentKeys[adhanKey]) {
        const isSilent = mode === 'silent';
        const muezzinId = schedule.prayerMuezzins[key];
        const muezzin = MUEZZINS.find((mz) => mz.id === muezzinId) || MUEZZINS[0];
        due.push({
          dedupeKey: adhanKey,
          dateKey,
          payload: {
            title: isSilent
              ? `🕌 دخول وقت صلاة ${nameAr} (تنبيه صامت)`
              : `🕌 حان الآن موعد أذان ${nameAr}`,
            body: isSilent
              ? `دخل الآن وقت صلاة ${nameAr} في ${schedule.cityName}.`
              : `الله أكبر، الله أكبر · حان أذان ${nameAr} في ${schedule.cityName} — بصوت ${muezzin.name}. اضغط لفتح التطبيق وسماع الأذان كاملاً.`,
            tag: `yalla_salli_${adhanKey}`,
            silent: isSilent,
            renotify: false,
            url: isSilent ? '/#prayer' : `/?playAdhan=${encodeURIComponent(key)}#prayer`,
            prayerKey: key,
            type: 'adhan',
            timestamp: now.getTime(),
          },
        });
      }
    }
  }

  // 3. Daily Quran Wird / Khatma reminder (works even when app/website is closed)
  if (schedule.quranWirdReminder?.enabled && schedule.quranWirdReminder.time) {
    const [wh, wm] = schedule.quranWirdReminder.time.split(':').map(Number);
    if (Number.isFinite(wh) && Number.isFinite(wm)) {
      const wirdMin = wh * 60 + wm;
      const diff = currentMin - wirdMin;
      const wirdKey = `${dateKey}_quran_wird_${schedule.quranWirdReminder.time}`;
      if (diff >= 0 && diff <= 1 && !sentKeys[wirdKey]) {
        const dailyPages = schedule.quranWirdReminder.khatmaDailyPages;
        const bodyText = dailyPages
          ? `حان الآن موعد وردك اليومي من ختمة القرآن (${dailyPages} ${
              dailyPages === 1 ? 'صفحة' : dailyPages <= 10 ? 'صفحات' : 'صفحة'
            }). افتح تطبيق يلا صلي لإتمام ورد اليوم.`
          : 'لا تنسَ وردك اليومي من كتاب الله ولو بصفحة واحدة. اضغط لمتابعة القراءة.';
        due.push({
          dedupeKey: wirdKey,
          dateKey,
          payload: {
            title: '📖 حان موعد ورد الختمة اليومي — يلا صلي',
            body: bodyText,
            tag: `yalla_salli_${wirdKey}`,
            silent: false,
            renotify: false,
            url: '/?openKhatma=1#quran',
            prayerKey: 'quran',
            type: 'quran_wird',
            timestamp: now.getTime(),
          },
        });
      }
    }
  }

  return due;
}

export function initPushNotificationSystem(app: express.Express, dataDir: string): void {
  const vapidFile = path.resolve(dataDir, '.vapid_keys.json');
  const subsFile = path.resolve(dataDir, 'push_subscriptions.json');

  // Load or generate persistent VAPID keys (never hardcoded)
  const loadOrCreateVapidKeys = (): VapidKeysFile => {
    const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
    const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();
    if (envPub && envPriv) {
      return { publicKey: envPub, privateKey: envPriv };
    }
    if (fs.existsSync(vapidFile)) {
      const parsed = readJsonFile<Partial<VapidKeysFile>>(vapidFile, {});
      if (parsed.publicKey && parsed.privateKey) {
        return { publicKey: parsed.publicKey, privateKey: parsed.privateKey };
      }
    }
    const generated = webpush.generateVAPIDKeys();
    fs.writeFileSync(vapidFile, JSON.stringify(generated, null, 2), {
      encoding: 'utf-8',
      mode: 0o600,
    });
    return generated;
  };

  const vapidKeys = loadOrCreateVapidKeys();
  const vapidSubject = process.env.VAPID_SUBJECT?.trim() || 'mailto:support@yallasalli.app';
  webpush.setVapidDetails(vapidSubject, vapidKeys.publicKey, vapidKeys.privateKey);

  const readStore = (): PushSubscriptionsStore => {
    const parsed = readJsonFile<Partial<PushSubscriptionsStore>>(subsFile, {});
    return {
      subscribersById:
        parsed.subscribersById && typeof parsed.subscribersById === 'object'
          ? parsed.subscribersById
          : {},
    };
  };

  const writeStore = (store: PushSubscriptionsStore): void => {
    atomicWriteJson(subsFile, store);
  };

  // In-memory daily cache of Aladhan prayer timings so server push matches client exact minutes
  const timingsCache = new Map<string, PrayerTimes>();

  const resolveTimingsForSubscriber = async (
    schedule: SubscriberSchedule,
    now: Date
  ): Promise<PrayerTimes> => {
    const loc = getLocationTimeParts(now, schedule.timezoneName, schedule.timezoneOffsetHours);
    const cacheKey = `${loc.dateKey}_${schedule.lat.toFixed(2)}_${schedule.lng.toFixed(2)}_${schedule.calcMethod}`;
    const cached = timingsCache.get(cacheKey);
    if (cached) return cached;

    try {
      const methodCfg =
        CALCULATION_METHODS.find((m) => m.id === schedule.calcMethod) || CALCULATION_METHODS[0];
      const dateStr = formatAladhanDate(now, schedule.timezoneName, schedule.timezoneOffsetHours);
      const url = `https://api.aladhan.com/v1/timings/${dateStr}?latitude=${encodeURIComponent(
        schedule.lat.toFixed(4)
      )}&longitude=${encodeURIComponent(schedule.lng.toFixed(4))}&method=${methodCfg.aladhanId}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const json = (await res.json()) as {
          code?: number;
          data?: { timings?: Record<string, string> };
        };
        const t = json?.data?.timings;
        if (json?.code === 200 && t) {
          const clean = (v?: string) => {
            const m = String(v || '').match(/(\d{1,2}):(\d{2})/);
            return m ? `${m[1].padStart(2, '0')}:${m[2]}` : '';
          };
          const parsedTimes: PrayerTimes = {
            fajr: clean(t.Fajr),
            sunrise: clean(t.Sunrise),
            dhuhr: clean(t.Dhuhr),
            asr: clean(t.Asr),
            maghrib: clean(t.Maghrib),
            isha: clean(t.Isha),
          };
          if (parsedTimes.fajr && parsedTimes.dhuhr && parsedTimes.isha) {
            if (timingsCache.size > 400) timingsCache.clear();
            timingsCache.set(cacheKey, parsedTimes);
            return parsedTimes;
          }
        }
      }
    } catch {
      // Fallback to astronomical calculation below
    }

    const calculated = calculatePrayerTimes(
      schedule.lat,
      schedule.lng,
      now,
      schedule.calcMethod,
      schedule.timezoneOffsetHours,
      schedule.timezoneName
    );
    timingsCache.set(cacheKey, calculated);
    return calculated;
  };

  // Routes
  app.get('/api/push/vapid-public-key', (_req, res) => {
    res.json({
      publicKey: vapidKeys.publicKey,
      configured: true,
    });
  });

  app.post('/api/push/subscribe', (req, res) => {
    const body = (req.body || {}) as { subscription?: unknown; schedule?: unknown };
    const sub = validatePushSubscriptionInput(body.subscription);
    if (!sub) {
      res.status(400).json({ error: 'بيانات اشتراك الإشعارات غير صالحة' });
      return;
    }
    const schedule = sanitizeScheduleInput(body.schedule);
    if (!schedule) {
      res.status(400).json({ error: 'بيانات الموقع أو جدول الصلاة غير صالحة' });
      return;
    }

    const id = hashEndpoint(sub.endpoint);
    const store = readStore();
    const existing = store.subscribersById[id];
    const nowMs = Date.now();

    store.subscribersById[id] = {
      id,
      subscription: sub,
      schedule,
      sentKeys: existing?.sentKeys || {},
      createdAtMs: existing?.createdAtMs || nowMs,
      updatedAtMs: nowMs,
    };
    writeStore(store);

    res.json({ ok: true, id });
  });

  app.post('/api/push/unsubscribe', (req, res) => {
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.trim() : '';
    if (!endpoint) {
      res.status(400).json({ error: 'المعرف غير صالح' });
      return;
    }
    const id = hashEndpoint(endpoint);
    const store = readStore();
    if (store.subscribersById[id]) {
      delete store.subscribersById[id];
      writeStore(store);
    }
    res.json({ ok: true });
  });

  app.post('/api/push/test', async (req, res) => {
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.trim() : '';
    const silent = Boolean(req.body?.silent);
    if (!endpoint) {
      res.status(400).json({ error: 'يرجى تمرير رابط اشتراك Push صالح' });
      return;
    }

    const id = hashEndpoint(endpoint);
    const store = readStore();
    const record = store.subscribersById[id];
    if (!record) {
      res.status(404).json({ error: 'الاشتراك غير مسجل على الخادم بعد، يرجى إعادة التفعيل' });
      return;
    }

    const testPayload = JSON.stringify({
      title: silent
        ? '🕌 اختبار إشعار الخلفية الصامت — يلا صلي'
        : '🕌 اختبار إشعار الخلفية الحقيقي — يلا صلي',
      body: silent
        ? 'نجح وصول إشعار Web Push الصامت من الخادم! هذا نفس التنبيه الذي يصل في وضع الصامت.'
        : 'نجح وصول إشعار Web Push الحقيقي من الخادم! ستصلك تنبيهات الصلاة بإذن الله حتى عند إغلاق التطبيق.',
      tag: `yalla_salli_test_${Date.now()}`,
      silent,
      renotify: true,
      url: '/#settings',
      prayerKey: 'test',
      type: 'test',
      timestamp: Date.now(),
    });

    try {
      await webpush.sendNotification(record.subscription, testPayload, { TTL: 120 });
      res.json({ ok: true });
    } catch (err: unknown) {
      const statusCode = (err as { statusCode?: number })?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        delete store.subscribersById[id];
        writeStore(store);
        res.status(410).json({
          expired: true,
          error: 'انتهت صلاحية اشتراك الإشعارات لدى المتصفح، جارٍ تجديده تلقائياً...',
        });
        return;
      }
      res.status(502).json({
        error: 'تعذر تسليم إشعار Push عبر خدمة المتصفح حالياً',
      });
    }
  });

  // Background scheduler tick every 20 seconds
  let tickRunning = false;
  const runSchedulerTick = async () => {
    if (tickRunning) return;
    tickRunning = true;
    try {
      const store = readStore();
      const entries = Object.values(store.subscribersById);
      if (entries.length === 0) return;

      const now = new Date();
      let storeMutated = false;

      for (const subscriber of entries) {
        const loc = getLocationTimeParts(
          now,
          subscriber.schedule.timezoneName,
          subscriber.schedule.timezoneOffsetHours
        );

        // Prune stale sentKeys from earlier days so store never grows unbounded
        for (const [k, d] of Object.entries(subscriber.sentKeys)) {
          if (d !== loc.dateKey) {
            delete subscriber.sentKeys[k];
            storeMutated = true;
          }
        }

        const times = await resolveTimingsForSubscriber(subscriber.schedule, now);
        const dueList = evaluateSubscriberDuePushes(subscriber, times, now);

        for (const due of dueList) {
          try {
            await webpush.sendNotification(subscriber.subscription, JSON.stringify(due.payload), {
              TTL: 60 * 15,
              urgency: 'high',
            });
            subscriber.sentKeys[due.dedupeKey] = due.dateKey;
            storeMutated = true;
          } catch (err: unknown) {
            const statusCode = (err as { statusCode?: number })?.statusCode;
            if (statusCode === 404 || statusCode === 410) {
              delete store.subscribersById[subscriber.id];
              storeMutated = true;
              break;
            }
          }
        }
      }

      if (storeMutated) {
        writeStore(store);
      }
    } catch (err) {
      console.warn('Push scheduler tick error:', err);
    } finally {
      tickRunning = false;
    }
  };

  setInterval(() => {
    void runSchedulerTick();
  }, 20_000);
}
