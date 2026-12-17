import React, { useState, useEffect } from 'react';
import {
  Compass,
  MapPin,
  CheckCircle,
  AlertCircle,
  HelpCircle,
  Crosshair,
} from 'lucide-react';
import { CityInfo } from '../types';
import {
  calculateDistanceToKaaba,
  calculateQiblaDirection,
  toArabicDigits,
} from '../utils/prayerTimes';
import kaabaCompassImg from '../assets/images/makkah_kaaba_compass_1793402426377.jpg';

interface QiblaViewProps {
  currentCity: CityInfo;
}

export const QiblaView: React.FC<QiblaViewProps> = ({ currentCity }) => {
  const [deviceHeading, setDeviceHeading] = useState<number | null>(null);
  const [sensorSupported, setSensorSupported] = useState<boolean>(false);
  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);
  const [locationName, setLocationName] = useState<string>(currentCity.name);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (userLat === null && userLng === null) {
      setLocationName(currentCity.name);
    }
  }, [currentCity.name, userLat, userLng]);

  const effectiveLat = userLat !== null ? userLat : currentCity.lat;
  const effectiveLng = userLng !== null ? userLng : currentCity.lng;

  const qiblaAngle = calculateQiblaDirection(effectiveLat, effectiveLng);
  const distanceKm = calculateDistanceToKaaba(effectiveLat, effectiveLng);

  useEffect(() => {
    const handleOrientation = (e: DeviceOrientationEvent) => {
      const webkitHeading = (e as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      let heading: number | null = null;
      if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
        heading = webkitHeading;
      } else if (typeof e.alpha === 'number' && !Number.isNaN(e.alpha)) {
        heading = (360 - e.alpha) % 360;
      }
      if (heading !== null) {
        setSensorSupported(true);
        setDeviceHeading(Math.round(heading));
      }
    };

    if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
      window.addEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
      window.addEventListener('deviceorientation', handleOrientation, true);
    }

    return () => {
      if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
        window.removeEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
        window.removeEventListener('deviceorientation', handleOrientation, true);
      }
    };
  }, []);

  const showStatus = (type: 'success' | 'info' | 'error', text: string) => {
    setStatusBanner({ type, text });
    setTimeout(() => {
      setStatusBanner((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const handleRequestCompassPermission = async () => {
    const DeviceOrientWithPerm = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof DeviceOrientWithPerm.requestPermission === 'function') {
      try {
        const response = await DeviceOrientWithPerm.requestPermission();
        if (response === 'granted') {
          setSensorSupported(true);
          showStatus('success', 'تم تفعيل مستشعر البوصلة بنجاح! حرّك هاتفك بشكل أفقي لمعايرة الاتجاه.');
        } else {
          showStatus('error', 'تم رفض إذن مستشعر البوصلة في الجهاز. يمكنك الاعتماد على زاوية القبلة المعروضة.');
        }
      } catch {
        showStatus('error', 'تعذر تفعيل مستشعر الاتجاه في هذا المتصفح.');
      }
    } else if ('DeviceOrientationEvent' in window) {
      setSensorSupported(true);
      showStatus('info', 'مستشعر البوصلة يعمل تلقائياً عند دعم الجهاز له. حرّك الهاتف على شكل الرقم 8 لمعايرته.');
    } else {
      showStatus('info', 'جهازك لا يدعم مستشعر البوصلة المباشر، يمكنك توجيه الشمال نحو اتجاه الشمال الجغرافي وفق الزاوية المعروضة.');
    }
  };

  const handleDetectGPSLocation = () => {
    if ('geolocation' in navigator) {
      setIsLocating(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLat(pos.coords.latitude);
          setUserLng(pos.coords.longitude);
          setLocationName('موقعي الحالي (عبر GPS)');
          setIsLocating(false);
          showStatus('success', 'تم تحديث إحداثيات موقعك وحساب اتجاه القبلة بدقة.');
        },
        () => {
          setIsLocating(false);
          showStatus('error', 'تعذر تحديد الموقع تلقائياً. تأكد من تفعيل خدمة الموقع (GPS) ومنح الإذن للمتصفح.');
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    } else {
      showStatus('error', 'خدمة تحديد الموقع الجغرافي غير مدعومة في هذا المتصفح.');
    }
  };

  // Normalized needle rotation calculation (0..359)
  const needleRotation =
    deviceHeading !== null ? (((qiblaAngle - deviceHeading) % 360) + 360) % 360 : qiblaAngle;

  return (
    <div className="space-y-6 pb-28 max-w-lg mx-auto">
      {/* Top Header Card */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900 text-white p-6 shadow-xl relative overflow-hidden">
        <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
        <div className="relative z-10 flex items-center justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <span className="text-xs text-amber-300 font-semibold flex items-center gap-1">
              <Compass className="w-4 h-4" />
              <span>بوصلة القبلة الدقيقة</span>
            </span>
            <h2 className="text-xl font-bold font-cairo mt-1">
              اتجاه الكعبة المشرفة
            </h2>
          </div>

          <div className="text-left bg-emerald-950/60 px-3.5 py-2 rounded-2xl border border-emerald-600/30">
            <span className="text-[10px] text-emerald-200 block">المسافة إلى الكعبة</span>
            <span className="text-xs font-bold text-amber-300 tabular-nums">
              {toArabicDigits(distanceKm.toLocaleString())} كم
            </span>
          </div>
        </div>
      </div>

      {/* Inline Status Banner */}
      {statusBanner && (
        <div
          className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center gap-2 animate-fadeIn ${
            statusBanner.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : statusBanner.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
          }`}
        >
          {statusBanner.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusBanner.text}</span>
        </div>
      )}

      {/* GPS Location & City Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2 text-xs">
          <MapPin className="w-4 h-4 text-emerald-600" />
          <span className="font-bold text-slate-800 dark:text-slate-200">
            {locationName}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDetectGPSLocation}
            disabled={isLocating}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-sm transition-colors flex items-center gap-1"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>{isLocating ? 'جاري تحديد الموقع...' : 'تحديث موقعي GPS'}</span>
          </button>
        </div>
      </div>

      {/* Main Interactive Compass Dial with Bundled Holy Kaaba Artwork */}
      <div className="flex flex-col items-center justify-center py-2">
        <div className="relative w-64 h-64 sm:w-80 sm:h-80 max-w-full rounded-full border-8 border-emerald-100 dark:border-slate-800 bg-slate-900 shadow-2xl flex items-center justify-center overflow-hidden">
          <img
            src={kaabaCompassImg}
            alt="الكعبة المشرفة"
            className="absolute inset-0 w-full h-full object-cover opacity-40"
          />
          <div className="absolute inset-2 rounded-full border border-dashed border-amber-400/40 pointer-events-none" />
          <div className="absolute inset-0 bg-islamic-pattern opacity-20 pointer-events-none" />

          {/* Compass Cardinal Markers */}
          <span className="absolute top-3 text-xs font-bold text-rose-500 font-mono">شمال (N)</span>
          <span className="absolute bottom-3 text-xs font-bold text-slate-300 font-mono">جنوب (S)</span>
          <span className="absolute right-3 text-xs font-bold text-slate-300 font-mono">شرق (E)</span>
          <span className="absolute left-3 text-xs font-bold text-slate-300 font-mono">غرب (W)</span>

          {/* Rotating Qibla Needle Pointing to Kaaba */}
          <div
            className="w-full h-full flex items-center justify-center transition-transform duration-300"
            style={{ transform: `rotate(${needleRotation}deg)` }}
          >
            <div className="relative w-8 h-48 flex flex-col items-center justify-between pointer-events-none">
              {/* North / Kaaba arrow tip */}
              <div className="w-0 h-0 border-l-[14px] border-l-transparent border-r-[14px] border-r-transparent border-b-[40px] border-b-amber-400 filter drop-shadow-md flex flex-col items-center">
                <span className="text-[10px] text-slate-950 font-bold -mb-6 z-10">🕋</span>
              </div>

              {/* Center Pivot Gem */}
              <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-amber-400 to-amber-200 border-2 border-white shadow-lg" />

              {/* South tail */}
              <div className="w-0 h-0 border-l-[10px] border-l-transparent border-r-[10px] border-r-transparent border-t-[30px] border-t-emerald-600/70" />
            </div>
          </div>
        </div>

        {/* Live Alignment Indicator & Sensor Permission */}
        <div className="mt-4 text-center space-y-2">
          <p className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
            زاوية القبلة: {toArabicDigits(qiblaAngle)}° من اتجاه الشمال
            {sensorSupported && deviceHeading !== null && (
              <span className="mr-2 text-amber-600 dark:text-amber-400">
                (اتجاه الهاتف: {toArabicDigits(deviceHeading)}°)
              </span>
            )}
          </p>

          <button
            type="button"
            onClick={handleRequestCompassPermission}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold shadow-sm transition-all"
          >
            تفعيل مستشعر البوصلة (التوجيه التلقائي)
          </button>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            ضع هاتفك بشكل أفقي على سطح مستوٍ لمعايرة الاتجاه بدقة
          </p>
        </div>
      </div>

      {/* Calibration Help Accordion */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-3">
        <button
          type="button"
          onClick={() => setShowHelp(!showHelp)}
          className="w-full flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-200"
        >
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-emerald-600" />
            <span>نصائح لضمان دقة القبلة والموقع</span>
          </div>
          <span className="text-emerald-600">{showHelp ? 'إخفاء' : 'عرض'}</span>
        </button>

        {showHelp && (
          <div className="text-xs text-slate-600 dark:text-slate-400 space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 leading-relaxed">
            <p>
              ١. اضغط على زر «تحديث موقعي GPS» للحصول على إحداثيات موقعك الجغرافي الحالي بدقة متناهية.
            </p>
            <p>
              ٢. تأكد من إعطاء متصفحك الإذن بالوصول للموقع وتفعيل مستشعر التوجيه (Orientation).
            </p>
            <p>
              ٣. البوصلة تعمل بالكامل بدون إنترنت (Offline) باستخدام الخوارزميات الفلكية المعتمدة وموقعك الإحداثي.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
