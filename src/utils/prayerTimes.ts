import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import type { CustomLocationInfo, PrayerTimes } from '../types';
import {
  CALCULATION_METHODS,
  CITIES,
  calculateDistanceKm,
  formatAladhanDate,
  getLocationTimeParts,
} from './prayerMath';

export * from './prayerMath';

export interface ApiPrayerTimesResult {
  times: PrayerTimes;
  timezoneName?: string;
  dateKey: string;
}

/**
 * Fetch precise official prayer times from Aladhan API using exact coordinates (preferred for GPS and cities)
 * and specific calendar date in target location, with automatic offline fallback to astronomical calculation.
 */
export async function fetchPrayerTimesForLocation(options: {
  lat: number;
  lng: number;
  methodId?: string;
  date?: Date;
  timezoneName?: string;
  timezoneOffsetHours?: number;
}): Promise<ApiPrayerTimesResult | null> {
  const {
    lat,
    lng,
    methodId = 'egypt',
    date = new Date(),
    timezoneName,
    timezoneOffsetHours,
  } = options;

  try {
    const methodCfg = CALCULATION_METHODS.find((m) => m.id === methodId) || CALCULATION_METHODS[0];
    const dateSegment = formatAladhanDate(date, timezoneName, timezoneOffsetHours);
    const url = `https://api.aladhan.com/v1/timings/${dateSegment}?latitude=${encodeURIComponent(
      lat.toFixed(5)
    )}&longitude=${encodeURIComponent(lng.toFixed(5))}&method=${methodCfg.aladhanId}`;

    const response = await fetch(url);
    if (!response.ok) return null;
    const data = await response.json();

    if (data && data.code === 200 && data.data && data.data.timings) {
      const t = data.data.timings;
      const metaTz =
        typeof data.data.meta?.timezone === 'string' ? data.data.meta.timezone : timezoneName;
      const locParts = getLocationTimeParts(date, metaTz, timezoneOffsetHours);
      const cleanHHMM = (val: unknown): string => {
        if (typeof val !== 'string') return '';
        const match = val.match(/(\d{1,2}):(\d{2})/);
        if (!match) return '';
        return `${match[1].padStart(2, '0')}:${match[2]}`;
      };

      const times: PrayerTimes = {
        fajr: cleanHHMM(t.Fajr),
        sunrise: cleanHHMM(t.Sunrise),
        dhuhr: cleanHHMM(t.Dhuhr),
        asr: cleanHHMM(t.Asr),
        maghrib: cleanHHMM(t.Maghrib),
        isha: cleanHHMM(t.Isha),
      };

      if (times.fajr && times.dhuhr && times.asr && times.maghrib && times.isha) {
        return {
          times,
          timezoneName: metaTz,
          dateKey: locParts.dateKey,
        };
      }
    }
  } catch (err) {
    console.warn('Aladhan coordinate API fetch failed, using astronomical calculation:', err);
  }
  return null;
}

/**
 * Legacy-compatible wrapper fetching by city/country (resolves coordinates from CITIES if known).
 */
export async function fetchPrayerTimesFromApi(
  cityName: string,
  countryName: string,
  methodId: string = 'egypt',
  date: Date = new Date()
): Promise<PrayerTimes | null> {
  const knownCity = CITIES.find((c) => c.name === cityName);
  if (knownCity) {
    const result = await fetchPrayerTimesForLocation({
      lat: knownCity.lat,
      lng: knownCity.lng,
      methodId,
      date,
      timezoneName: knownCity.timezoneName,
      timezoneOffsetHours: knownCity.timezone,
    });
    if (result) return result.times;
  }

  try {
    const methodCfg = CALCULATION_METHODS.find((m) => m.id === methodId) || CALCULATION_METHODS[0];
    const dateSegment = formatAladhanDate(date);
    const response = await fetch(
      `https://api.aladhan.com/v1/timingsByCity/${dateSegment}?city=${encodeURIComponent(
        cityName
      )}&country=${encodeURIComponent(countryName)}&method=${methodCfg.aladhanId}`
    );
    if (!response.ok) return null;
    const data = await response.json();
    if (data && data.code === 200 && data.data && data.data.timings) {
      const t = data.data.timings;
      return {
        fajr: String(t.Fajr || '').substring(0, 5),
        sunrise: String(t.Sunrise || '').substring(0, 5),
        dhuhr: String(t.Dhuhr || '').substring(0, 5),
        asr: String(t.Asr || '').substring(0, 5),
        maghrib: String(t.Maghrib || '').substring(0, 5),
        isha: String(t.Isha || '').substring(0, 5),
      };
    }
  } catch (err) {
    console.warn('Aladhan city API fetch failed, using astronomical calculation:', err);
  }
  return null;
}

/**
 * Request user geolocation with explicit user action/consent, resolving timezone & friendly label.
 */
export async function detectUserGeolocation(): Promise<CustomLocationInfo> {
  let latNum: number;
  let lngNum: number;

  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await Geolocation.checkPermissions();
      if (perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
        const req = await Geolocation.requestPermissions();
        if (req.location !== 'granted' && req.coarseLocation !== 'granted') {
          throw new Error('تم رفض إذن الموقع الجغرافي. يرجى السماح بالوصول للموقع من إعدادات التطبيق.');
        }
      }
      const nativePos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 60000,
      });
      latNum = nativePos.coords.latitude;
      lngNum = nativePos.coords.longitude;
    } catch (err) {
      if (err instanceof Error && err.message.includes('إذن')) {
        throw err;
      }
      throw new Error('تعذر تحديد موقعك حالياً. تأكد من تفعيل GPS ومنح إذن الموقع للتطبيق.');
    }
  } else {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      throw new Error('خدمة تحديد الموقع الجغرافي غير مدعومة في هذا المتصفح');
    }

    const position = await new Promise<GeolocationPosition>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 60000,
      });
    }).catch((err: GeolocationPositionError | Error) => {
      if ('code' in err) {
        if (err.code === 1) {
          throw new Error('تم رفض إذن الموقع الجغرافي. يرجى السماح بالوصول للموقع من إعدادات المتصفح.');
        }
        if (err.code === 2) {
          throw new Error('تعذر تحديد موقعك حالياً. تأكد من تفعيل GPS واتصال الشبكة.');
        }
        if (err.code === 3) {
          throw new Error('انتهت مهلة تحديد الموقع الجغرافي. يرجى المحاولة مرة أخرى.');
        }
      }
      throw new Error('تعذر الحصول على الموقع الجغرافي');
    });
    latNum = position.coords.latitude;
    lngNum = position.coords.longitude;
  }

  const lat = Number(latNum.toFixed(5));
  const lng = Number(lngNum.toFixed(5));
  const now = new Date();
  const deviceTzName = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  const deviceTzHours = -now.getTimezoneOffset() / 60;

  // Match closest built-in city if within 45 km for a friendly Arabic label
  let nearestCity = CITIES[0];
  let minKm = Infinity;
  for (const city of CITIES) {
    const km = calculateDistanceKm(lat, lng, city.lat, city.lng);
    if (km < minKm) {
      minKm = km;
      nearestCity = city;
    }
  }

  const isNearKnownCity = minKm <= 45;
  const name = isNearKnownCity
    ? `موقعي (${nearestCity.name})`
    : `موقعي الحالي (GPS)`;
  const country = isNearKnownCity
    ? nearestCity.country
    : `${lat.toFixed(2)}°, ${lng.toFixed(2)}°`;

  return {
    name,
    country,
    lat,
    lng,
    timezone: deviceTzHours,
    timezoneName: deviceTzName,
    updatedAtMs: Date.now(),
  };
}
