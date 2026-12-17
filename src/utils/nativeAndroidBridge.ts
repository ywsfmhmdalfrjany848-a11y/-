import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { CityInfo, PrayerTimes } from '../types';
import { MUEZZINS } from '../data/islamicData';
import type { AppSettings, LastReadInfo } from './storage';
import { calculatePrayerTimes, getLocationTimeParts, toArabicDigits } from './prayerMath';

export const ADHAN_CHANNEL_ID = 'yalla_salli_adhan_channel_v2';
export const SILENT_CHANNEL_ID = 'yalla_salli_silent_channel';
export const REMINDERS_CHANNEL_ID = 'yalla_salli_reminders_channel';

export interface YallaSalliNativePlugin {
  schedulePrayerAlarms(options: { alarmsJson: string }): Promise<{ scheduled: number }>;
  stopNativeAdhan(): Promise<void>;
  consumePendingLaunchAction(): Promise<{
    url?: string;
    playAdhanPrayerKey?: string;
    section?: string;
  }>;
  checkBatteryAndAlarmPermissions(): Promise<{
    canScheduleExactAlarms: boolean;
    ignoringBatteryOptimizations: boolean;
  }>;
  requestExactAlarmSettings(): Promise<void>;
  requestIgnoreBatteryOptimizations(): Promise<void>;
  addListener(
    eventName: 'nativeActionAvailable',
    listenerFunc: () => void
  ): Promise<{ remove: () => Promise<void> }>;
}

export const YallaSalliNative = registerPlugin<YallaSalliNativePlugin>('YallaSalliNative');

let channelsInitialized = false;

export async function ensureNativeAndroidNotificationChannels(): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
  if (channelsInitialized) return;
  channelsInitialized = true;

  try {
    await LocalNotifications.createChannel({
      id: ADHAN_CHANNEL_ID,
      name: 'أذان الصلوات — يلا صلي',
      description: 'تنبيهات دخول وقت الصلاة بصوت الأذان الكامل',
      importance: 5,
      visibility: 1,
      sound: 'adhan_makkah.mp3',
      vibration: true,
    });
    await LocalNotifications.createChannel({
      id: SILENT_CHANNEL_ID,
      name: 'تنبيهات صامتة — يلا صلي',
      description: 'إشعارات دخول وقت الصلاة بدون صوت',
      importance: 3,
      visibility: 1,
      vibration: false,
    });
    await LocalNotifications.createChannel({
      id: REMINDERS_CHANNEL_ID,
      name: 'التنبيهات والورد اليومي — يلا صلي',
      description: 'تنبيهات ما قبل الصلاة والورد اليومي للقرآن الكريم',
      importance: 4,
      visibility: 1,
      vibration: true,
    });
  } catch (err) {
    console.warn('Failed creating Android notification channels:', err);
    channelsInitialized = false;
  }
}

export async function requestNativeAndroidPermissions(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    await ensureNativeAndroidNotificationChannels();
    const status = await LocalNotifications.requestPermissions();
    const granted = status.display === 'granted';
    if (granted && Capacitor.getPlatform() === 'android') {
      try {
        const permState = await YallaSalliNative.checkBatteryAndAlarmPermissions();
        if (!permState.canScheduleExactAlarms) {
          console.info('Exact alarm permission status:', permState);
        }
      } catch {
        // Ignore if native plugin check unsupported
      }
    }
    return granted;
  } catch {
    return false;
  }
}

export async function stopNativeAdhanAudio(): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;
  try {
    await YallaSalliNative.stopNativeAdhan();
  } catch {
    // Ignore when service is not running
  }
}

interface NativeScheduledAlarmItem {
  id: number;
  triggerAtMs: number;
  type: 'adhan_full' | 'adhan_silent' | 'pre_prayer' | 'quran_wird';
  prayerKey: string;
  prayerNameAr: string;
  title: string;
  body: string;
  audioUrl: string;
  muezzinName: string;
}

const FIVE_PRAYERS: Array<{ key: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'; nameAr: string }> = [
  { key: 'fajr', nameAr: 'الفجر' },
  { key: 'dhuhr', nameAr: 'الظهر' },
  { key: 'asr', nameAr: 'العصر' },
  { key: 'maghrib', nameAr: 'المغرب' },
  { key: 'isha', nameAr: 'العشاء' },
];

function computeTriggerEpochMs(
  year: number,
  month: number,
  day: number,
  hhmm: string,
  minuteOffset: number,
  timezoneName?: string,
  timezoneHours?: number
): number | null {
  if (!hhmm || !hhmm.includes(':')) return null;
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;

  const targetLocalTotalMin = h * 60 + m + minuteOffset;
  if (targetLocalTotalMin < 0 || targetLocalTotalMin >= 24 * 60) return null;

  const approxUtc = Date.UTC(year, month - 1, day, h, m + minuteOffset, 0) -
    Math.round((timezoneHours ?? 2) * 3600 * 1000);
  const probeParts = getLocationTimeParts(new Date(approxUtc), timezoneName, timezoneHours);
  const targetDayUtc = Date.UTC(year, month - 1, day);
  const probeDayUtc = Date.UTC(probeParts.year, probeParts.month - 1, probeParts.day);
  const dayDiffMin = Math.round((targetDayUtc - probeDayUtc) / 60000);
  const minDiff = targetLocalTotalMin - probeParts.totalMinutes + dayDiffMin;
  return approxUtc + minDiff * 60000;
}

/**
 * Schedules exact background Android alarms (AlarmManager.setExactAndAllowWhileIdle + ForegroundService)
 * for the next 3 days so Adhan and reminders fire reliably even when the screen is off or app is closed.
 */
export async function syncNativeAndroidPrayerAlarms(params: {
  settings: AppSettings;
  currentCity: CityInfo;
  currentPrayerTimes: PrayerTimes;
  lastRead: LastReadInfo;
}): Promise<void> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return;

  const { settings, currentCity, currentPrayerTimes, lastRead } = params;
  await ensureNativeAndroidNotificationChannels();

  const alarms: NativeScheduledAlarmItem[] = [];
  const nowMs = Date.now();
  const baseDate = new Date(nowMs);
  let alarmIdCounter = 1001;

  for (let dayOffset = 0; dayOffset < 3; dayOffset++) {
    const targetDate = new Date(baseDate.getTime() + dayOffset * 86400 * 1000);
    const locParts = getLocationTimeParts(
      targetDate,
      currentCity.timezoneName,
      currentCity.timezone
    );
    const dayTimes =
      dayOffset === 0
        ? currentPrayerTimes
        : calculatePrayerTimes(
            currentCity.lat,
            currentCity.lng,
            targetDate,
            settings.calcMethod,
            currentCity.timezone,
            currentCity.timezoneName
          );

    FIVE_PRAYERS.forEach(({ key, nameAr }) => {
      const timeStr = dayTimes[key];
      const adhanMode =
        settings.adhanModes?.[key] ??
        (settings.adhanEnabled?.[key] === false ? 'off' : 'full');

      if (settings.notificationsEnabled && settings.prePrayerAlerts?.[key]) {
        const minsBefore = settings.prePrayerAlerts.minutesBefore || 15;
        const preMs = computeTriggerEpochMs(
          locParts.year,
          locParts.month,
          locParts.day,
          timeStr,
          -minsBefore,
          currentCity.timezoneName,
          currentCity.timezone
        );
        if (preMs && preMs > nowMs + 5000) {
          alarms.push({
            id: alarmIdCounter++,
            triggerAtMs: preMs,
            type: 'pre_prayer',
            prayerKey: key,
            prayerNameAr: nameAr,
            title: `🕌 اقترب موعد صلاة ${nameAr}`,
            body: `متبقي ${toArabicDigits(minsBefore)} دقيقة على موعد أذان ${nameAr}. استعد للوضوء وتجهيز قلبك للقاء الله تعالى.`,
            audioUrl: '',
            muezzinName: '',
          });
        }
      }

      if (adhanMode !== 'off') {
        const adhanMs = computeTriggerEpochMs(
          locParts.year,
          locParts.month,
          locParts.day,
          timeStr,
          0,
          currentCity.timezoneName,
          currentCity.timezone
        );
        if (adhanMs && adhanMs > nowMs + 5000) {
          const selectedMuezzinId = settings.prayerMuezzins?.[key] || 'makkah';
          const muezzin =
            MUEZZINS.find((m) => m.id === selectedMuezzinId) || MUEZZINS[0];

          if (adhanMode === 'full') {
            alarms.push({
              id: alarmIdCounter++,
              triggerAtMs: adhanMs,
              type: 'adhan_full',
              prayerKey: key,
              prayerNameAr: nameAr,
              title: `حان الآن موعد أذان ${nameAr} 🕌`,
              body: `الله أكبر، الله أكبر · بصوت ${muezzin.name}`,
              audioUrl: muezzin.audioUrl || '',
              muezzinName: muezzin.name,
            });
          } else if (settings.notificationsEnabled) {
            alarms.push({
              id: alarmIdCounter++,
              triggerAtMs: adhanMs,
              type: 'adhan_silent',
              prayerKey: key,
              prayerNameAr: nameAr,
              title: `🕌 دخول وقت صلاة ${nameAr}`,
              body: `دخل الآن وقت صلاة ${nameAr} (تنبيه صامت).`,
              audioUrl: '',
              muezzinName: '',
            });
          }
        }
      }
    });

    if (settings.notificationsEnabled && settings.quranWirdReminder?.enabled && settings.quranWirdReminder.time) {
      const wirdMs = computeTriggerEpochMs(
        locParts.year,
        locParts.month,
        locParts.day,
        settings.quranWirdReminder.time,
        0,
        currentCity.timezoneName,
        currentCity.timezone
      );
      if (wirdMs && wirdMs > nowMs + 5000) {
        alarms.push({
          id: alarmIdCounter++,
          triggerAtMs: wirdMs,
          type: 'quran_wird',
          prayerKey: 'wird',
          prayerNameAr: 'الورد القرآني',
          title: '📖 حان موعد وردك اليومي من القرآن الكريم',
          body: `وصلت إلى سورة ${lastRead.surahName} — صفحة ${toArabicDigits(lastRead.pageNumber)}. اضغط للمتابعة!`,
          audioUrl: '',
          muezzinName: '',
        });
      }
    }
  }

  try {
    await YallaSalliNative.schedulePrayerAlarms({
      alarmsJson: JSON.stringify(alarms),
    });
  } catch (err) {
    console.warn('Failed scheduling native Android alarms:', err);
  }
}
