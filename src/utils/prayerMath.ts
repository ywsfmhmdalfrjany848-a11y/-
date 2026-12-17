import type { CityInfo, NextPrayerInfo, PrayerTimes } from '../types/index.ts';

export interface CalculationMethodConfig {
  id: string;
  name: string;
  aladhanId: number;
  fajrAngle: number;
  ishaAngle?: number;
  ishaInterval?: number;
}

export const CALCULATION_METHODS: CalculationMethodConfig[] = [
  { id: 'egypt', name: 'الهيئة العامة المصرية للمساحة', aladhanId: 5, fajrAngle: 19.5, ishaAngle: 17.5 },
  { id: 'makkah', name: 'جامعة أم القرى - مكة المكرمة', aladhanId: 4, fajrAngle: 18.5, ishaInterval: 90 },
  { id: 'mwl', name: 'رابطة العالم الإسلامي', aladhanId: 3, fajrAngle: 18.0, ishaAngle: 17.0 },
  { id: 'isna', name: 'الجمعية الإسلامية لأمريكا الشمالية (ISNA)', aladhanId: 2, fajrAngle: 15.0, ishaAngle: 15.0 },
  { id: 'karachi', name: 'جامعة العلوم الإسلامية بكراتشي', aladhanId: 1, fajrAngle: 18.0, ishaAngle: 18.0 },
];

export const CITIES: CityInfo[] = [
  { name: 'القاهرة', country: 'مصر', lat: 30.0444, lng: 31.2357, timezone: 2, timezoneName: 'Africa/Cairo' },
  { name: 'الإسكندرية', country: 'مصر', lat: 31.2001, lng: 29.9187, timezone: 2, timezoneName: 'Africa/Cairo' },
  { name: 'مكة المكرمة', country: 'المملكة العربية السعودية', lat: 21.3891, lng: 39.8579, timezone: 3, timezoneName: 'Asia/Riyadh' },
  { name: 'المدينة المنورة', country: 'المملكة العربية السعودية', lat: 24.5247, lng: 39.5692, timezone: 3, timezoneName: 'Asia/Riyadh' },
  { name: 'الرياض', country: 'المملكة العربية السعودية', lat: 24.7136, lng: 46.6753, timezone: 3, timezoneName: 'Asia/Riyadh' },
  { name: 'جدة', country: 'المملكة العربية السعودية', lat: 21.4858, lng: 39.1925, timezone: 3, timezoneName: 'Asia/Riyadh' },
  { name: 'القدس الشريف', country: 'فلسطين', lat: 31.7683, lng: 35.2137, timezone: 2, timezoneName: 'Asia/Jerusalem' },
  { name: 'عمّان', country: 'الأردن', lat: 31.9454, lng: 35.9284, timezone: 3, timezoneName: 'Asia/Amman' },
  { name: 'دبي', country: 'الإمارات', lat: 25.2048, lng: 55.2708, timezone: 4, timezoneName: 'Asia/Dubai' },
  { name: 'أبوظبي', country: 'الإمارات', lat: 24.4539, lng: 54.3773, timezone: 4, timezoneName: 'Asia/Dubai' },
  { name: 'الدوحة', country: 'قطر', lat: 25.2854, lng: 51.5310, timezone: 3, timezoneName: 'Asia/Qatar' },
  { name: 'الكويت', country: 'الكويت', lat: 29.3759, lng: 47.9774, timezone: 3, timezoneName: 'Asia/Kuwait' },
  { name: 'المنامة', country: 'البحرين', lat: 26.2285, lng: 50.5860, timezone: 3, timezoneName: 'Asia/Bahrain' },
  { name: 'مسقط', country: 'عُمان', lat: 23.5880, lng: 58.3829, timezone: 4, timezoneName: 'Asia/Muscat' },
  { name: 'بيروت', country: 'لبنان', lat: 33.8938, lng: 35.5018, timezone: 2, timezoneName: 'Asia/Beirut' },
  { name: 'دمشق', country: 'سوريا', lat: 33.5138, lng: 36.2765, timezone: 3, timezoneName: 'Asia/Damascus' },
  { name: 'بغداد', country: 'العراق', lat: 33.3152, lng: 44.3661, timezone: 3, timezoneName: 'Asia/Baghdad' },
  { name: 'تونس', country: 'تونس', lat: 36.8065, lng: 10.1815, timezone: 1, timezoneName: 'Africa/Tunis' },
  { name: 'الجزائر', country: 'الجزائر', lat: 36.7538, lng: 3.0588, timezone: 1, timezoneName: 'Africa/Algiers' },
  { name: 'الرباط', country: 'المغرب', lat: 34.0209, lng: -6.8416, timezone: 1, timezoneName: 'Africa/Casablanca' },
  { name: 'طرابلس', country: 'ليبيا', lat: 32.8872, lng: 13.1913, timezone: 2, timezoneName: 'Africa/Tripoli' },
  { name: 'الخرطوم', country: 'السودان', lat: 15.5007, lng: 32.5599, timezone: 2, timezoneName: 'Africa/Khartoum' },
  { name: 'إسطنبول', country: 'تركيا', lat: 41.0082, lng: 28.9784, timezone: 3, timezoneName: 'Europe/Istanbul' },
  { name: 'لندن', country: 'بريطانيا', lat: 51.5074, lng: -0.1278, timezone: 0, timezoneName: 'Europe/London' },
  { name: 'باريس', country: 'فرنسا', lat: 48.8566, lng: 2.3522, timezone: 1, timezoneName: 'Europe/Paris' },
  { name: 'نيويورك', country: 'الولايات المتحدة', lat: 40.7128, lng: -74.0060, timezone: -5, timezoneName: 'America/New_York' },
];

const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180.0;
}

function radToDeg(rad: number): number {
  return (rad * 180.0) / Math.PI;
}

/** Local YYYY-MM-DD key (never UTC-shifted) */
export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Format date as DD-MM-YYYY for Aladhan API */
export function formatAladhanDate(date: Date = new Date(), timezoneName?: string, fallbackHours?: number): string {
  const parts = getLocationTimeParts(date, timezoneName, fallbackHours);
  return `${String(parts.day).padStart(2, '0')}-${String(parts.month).padStart(2, '0')}-${parts.year}`;
}

export interface LocationTimeParts {
  year: number;
  month: number;
  day: number;
  hours: number;
  minutes: number;
  seconds: number;
  dateKey: string;
  totalMinutes: number;
  totalSeconds: number;
  effectiveTimezoneHours: number;
}

/**
 * Resolve exact wall-clock date & time in the target location (handling DST via IANA timezone when available,
 * or fixed UTC offset in hours when offline/fallback).
 */
export function getLocationTimeParts(
  now: Date = new Date(),
  timezoneName?: string,
  fallbackTimezoneHours?: number
): LocationTimeParts {
  if (timezoneName) {
    try {
      const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezoneName,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      });
      const parts = formatter.formatToParts(now);
      const map: Record<string, number> = {};
      for (const p of parts) {
        if (p.type !== 'literal') {
          map[p.type] = parseInt(p.value, 10);
        }
      }
      const year = map.year || now.getUTCFullYear();
      const month = map.month || now.getUTCMonth() + 1;
      const day = map.day || now.getUTCDate();
      const hours = (map.hour ?? 0) % 24;
      const minutes = map.minute ?? 0;
      const seconds = map.second ?? 0;

      // Exact UTC offset at this instant (in hours, e.g. +2, +3, +5.5, -4)
      const wallUtcMs = Date.UTC(year, month - 1, day, hours, minutes, seconds);
      const actualUtcSecondsMs = Math.floor(now.getTime() / 1000) * 1000;
      const effectiveTimezoneHours = Math.round(((wallUtcMs - actualUtcSecondsMs) / 3600000) * 4) / 4;

      const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return {
        year,
        month,
        day,
        hours,
        minutes,
        seconds,
        dateKey,
        totalMinutes: hours * 60 + minutes,
        totalSeconds: (hours * 60 + minutes) * 60 + seconds,
        effectiveTimezoneHours,
      };
    } catch {
      // Fall through to numeric offset
    }
  }

  const offsetHours =
    typeof fallbackTimezoneHours === 'number' && Number.isFinite(fallbackTimezoneHours)
      ? fallbackTimezoneHours
      : -now.getTimezoneOffset() / 60;

  const shifted = new Date(now.getTime() + offsetHours * 3600000);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hours = shifted.getUTCHours();
  const minutes = shifted.getUTCMinutes();
  const seconds = shifted.getUTCSeconds();
  const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return {
    year,
    month,
    day,
    hours,
    minutes,
    seconds,
    dateKey,
    totalMinutes: hours * 60 + minutes,
    totalSeconds: (hours * 60 + minutes) * 60 + seconds,
    effectiveTimezoneHours: offsetHours,
  };
}

/** Distance in km between two coordinates (Haversine) */
export function calculateDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = degToRad(lat2 - lat1);
  const dLng = degToRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(degToRad(lat1)) * Math.cos(degToRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/** Calculate distance to Holy Kaaba in kilometers */
export function calculateDistanceToKaaba(lat: number, lng: number): number {
  return Math.round(calculateDistanceKm(lat, lng, KAABA_LAT, KAABA_LNG));
}

/** Calculate Qibla bearing relative to North (0-360 degrees) */
export function calculateQiblaDirection(lat: number, lng: number): number {
  const phiK = degToRad(KAABA_LAT);
  const lambdaK = degToRad(KAABA_LNG);
  const phi = degToRad(lat);
  const lambda = degToRad(lng);

  const y = Math.sin(lambdaK - lambda);
  const x = Math.cos(phi) * Math.tan(phiK) - Math.sin(phi) * Math.cos(lambdaK - lambda);
  let qibla = radToDeg(Math.atan2(y, x));
  qibla = (qibla + 360) % 360;
  return Math.round(qibla);
}

/** Format hours float to HH:MM format */
function floatToTime(hours: number): string {
  if (isNaN(hours)) return '00:00';
  let totalMinutes = Math.round(hours * 60);
  totalMinutes = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

/**
 * Calculate astronomical prayer times for any coordinates, date, calculation method, and timezone.
 * Uses target city/GPS timezone (not the browser's own offset) so remote cities and DST work accurately offline.
 */
export function calculatePrayerTimes(
  lat: number,
  lng: number,
  date: Date = new Date(),
  methodId: string = 'egypt',
  timezoneHours?: number,
  timezoneName?: string
): PrayerTimes {
  const method = CALCULATION_METHODS.find((m) => m.id === methodId) || CALCULATION_METHODS[0];
  const locParts = getLocationTimeParts(date, timezoneName, timezoneHours);

  // Exact day-of-year in UTC calendar for the target location's calendar day
  const utcDay = Date.UTC(locParts.year, locParts.month - 1, locParts.day);
  const utcYearStart = Date.UTC(locParts.year, 0, 0);
  const dayOfYear = Math.round((utcDay - utcYearStart) / (1000 * 60 * 60 * 24));
  const isLeap =
    (locParts.year % 4 === 0 && locParts.year % 100 !== 0) || locParts.year % 400 === 0;
  const daysInYear = isLeap ? 366 : 365;

  // Solar declination & equation of time (Spencer approximation)
  const b = (2 * Math.PI * (dayOfYear - 81)) / daysInYear;
  const declination = degToRad(23.45 * Math.sin(b));
  const eot = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);

  const effectiveTz = locParts.effectiveTimezoneHours;

  // Solar noon in target location wall-clock hours
  const solarNoon = 12 + effectiveTz - lng / 15 - eot / 60;
  const latRad = degToRad(lat);

  // Depression hour angle helper (for sun below horizon by `depressionDeg` degrees)
  const depressionHourAngle = (depressionDeg: number): number | null => {
    const cosHA =
      (-Math.sin(degToRad(depressionDeg)) - Math.sin(latRad) * Math.sin(declination)) /
      (Math.cos(latRad) * Math.cos(declination));
    if (cosHA > 1 || cosHA < -1) return null;
    return radToDeg(Math.acos(cosHA)) / 15;
  };

  // Sunrise & Sunset / Maghrib (0.833 deg atmospheric refraction & solar radius)
  const sunriseHA = depressionHourAngle(0.833) ?? 6;
  const sunrise = solarNoon - sunriseHA;
  const maghrib = solarNoon + sunriseHA;
  const nightDuration = sunrise + 24 - maghrib;

  // Fajr (with 1/7-night high-latitude fallback)
  const fajrHA = depressionHourAngle(method.fajrAngle);
  const fajr = fajrHA !== null ? solarNoon - fajrHA : sunrise - nightDuration / 7;

  // Dhuhr
  const dhuhr = solarNoon;

  // Asr (Shafi'i shadow = 1): sun is ABOVE horizon at +asrAlt degrees
  const asrAlt = radToDeg(
    Math.atan(1 / (1 + Math.tan(Math.abs(latRad - declination))))
  );
  const asrCosHA =
    (Math.sin(degToRad(asrAlt)) - Math.sin(latRad) * Math.sin(declination)) /
    (Math.cos(latRad) * Math.cos(declination));
  const asrHA = radToDeg(Math.acos(Math.min(1, Math.max(-1, asrCosHA)))) / 15;
  const asr = solarNoon + asrHA;

  // Isha (interval or depression angle, with 1/7-night high-latitude fallback)
  let isha = 0;
  if (method.ishaInterval) {
    isha = maghrib + method.ishaInterval / 60;
  } else {
    const ishaHA = depressionHourAngle(method.ishaAngle || 17.5);
    isha = ishaHA !== null ? solarNoon + ishaHA : maghrib + nightDuration / 7;
  }

  return {
    fajr: floatToTime(fajr),
    sunrise: floatToTime(sunrise),
    dhuhr: floatToTime(dhuhr),
    asr: floatToTime(asr),
    maghrib: floatToTime(maghrib),
    isha: floatToTime(isha),
  };
}

/**
 * Determine next upcoming prayer & accurate live countdown in target location's timezone.
 */
export function getNextPrayer(
  times: PrayerTimes,
  now: Date = new Date(),
  timezoneHours?: number,
  timezoneName?: string
): NextPrayerInfo {
  const loc = getLocationTimeParts(now, timezoneName, timezoneHours);
  const currentTotalSeconds = loc.totalSeconds;

  const list: { key: keyof PrayerTimes; ar: string }[] = [
    { key: 'fajr', ar: 'الفجر' },
    { key: 'sunrise', ar: 'الشروق' },
    { key: 'dhuhr', ar: 'الظهر' },
    { key: 'asr', ar: 'العصر' },
    { key: 'maghrib', ar: 'المغرب' },
    { key: 'isha', ar: 'العشاء' },
  ];

  const parsed = list.map((item) => {
    const [h, m] = (times[item.key] || '00:00').split(':').map(Number);
    const safeH = Number.isFinite(h) ? h : 0;
    const safeM = Number.isFinite(m) ? m : 0;
    const totalSec = (safeH * 60 + safeM) * 60;
    return { ...item, totalSec, timeStr: times[item.key] || '00:00' };
  });

  let target = parsed.find((p) => p.totalSec > currentTotalSeconds);
  let isTomorrow = false;

  if (!target) {
    target = parsed[0];
    isTomorrow = true;
  }

  let diff = target.totalSec - currentTotalSeconds;
  if (isTomorrow) {
    diff += 24 * 3600;
  }
  if (diff < 0) diff = 0;

  const hours = Math.floor(diff / 3600);
  const mins = Math.floor((diff % 3600) / 60);
  const secs = diff % 60;

  const formattedCountdown = `${hours.toString().padStart(2, '0')}:${mins
    .toString()
    .padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

  return {
    name: target.key,
    nameArabic: target.ar,
    time: target.timeStr,
    timeDiffSeconds: diff,
    formattedCountdown,
  };
}

/** Convert English digits to Arabic numerals */
export function toArabicDigits(val: number | string): string {
  const arabicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return val.toString().replace(/\d/g, (d) => arabicDigits[Number(d)]);
}

/**
 * Convert 24-hour time string (e.g. "17:25", "04:30", "12:00", "00:15")
 * to 12-hour format in Arabic (e.g. "٥:٢٥ م" or "٤:٣٠ ص")
 */
export function formatTo12Hour(time24: string, useArabicNumerals: boolean = true): string {
  if (!time24 || !time24.includes(':')) return time24 || '';
  const [hStr, mStr] = time24.split(':');
  let h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (isNaN(h) || isNaN(m)) return time24;

  const period = h >= 12 ? 'م' : 'ص';
  h = h % 12;
  if (h === 0) h = 12;

  const formattedM = m.toString().padStart(2, '0');
  const result = `${h}:${formattedM} ${period}`;
  return useArabicNumerals ? toArabicDigits(result) : result;
}

/**
 * Format prayer time according to user's timeFormat preference (default: 12-hour format)
 */
export function formatPrayerTime(
  timeStr: string,
  timeFormat: '12h' | '24h' = '12h'
): string {
  if (timeFormat === '12h') {
    return formatTo12Hour(timeStr, true);
  }
  return toArabicDigits(timeStr);
}
