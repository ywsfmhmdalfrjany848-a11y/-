import React, { useState, useEffect, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { YallaSalliNative } from '../utils/nativeAndroidBridge';
import {
  Moon,
  Sun,
  Volume2,
  VolumeX,
  BellOff,
  Smartphone,
  BellRing,
  CheckCircle,
  AlertCircle,
  Send,
  ShieldAlert,
  BarChart3,
  Award,
  Trash2,
  Crosshair,
  Loader2,
  RadioTower,
  Download,
  WifiOff,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
  Cell,
} from 'recharts';
import {
  AppSettings,
  FivePrayerKey,
  getTodayDateStr,
  loadPrayerCommitmentHistory,
  PrayerCommitmentDay,
  togglePrayerCommitmentForDate,
} from '../utils/storage';
import { AdhanAlertMode, CityInfo } from '../types';
import { CALCULATION_METHODS, CITIES, toArabicDigits } from '../utils/prayerTimes';
import { MUEZZINS, RECITERS } from '../data/islamicData';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendTestPrePrayerNotification,
} from '../utils/notifications';
import {
  getServiceWorkerDiagnostics,
  sendServerTestWebPush,
  ServiceWorkerDiagnostics,
  syncPushSubscriptionWithServer,
} from '../utils/pushClient';
import { PWAInstallBanner } from './PWAInstallBanner';
import {
  buildAdhanOfflineKey,
  downloadAudioOffline,
  getOfflineAdhanMetaMap,
  OFFLINE_AUDIO_EVENT,
  OfflineAudioMeta,
} from '../utils/offlineAudio';

interface SettingsViewProps {
  settings: AppSettings;
  activeLocation: CityInfo;
  onUpdateSettings: (newSettings: Partial<AppSettings>) => void;
  onSelectCity?: (city: CityInfo) => void;
  onDetectGpsLocation?: () => Promise<void>;
  isDetectingLocation?: boolean;
  locationFeedback?: { type: 'success' | 'error'; text: string } | null;
  onUpdateAdhanMode?: (prayerKey: FivePrayerKey, mode: AdhanAlertMode) => void;
  onApplyMuezzinToAll?: (muezzinId: string) => void;
  onTestAdhan?: () => void;
  onResetAllData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  activeLocation,
  onUpdateSettings,
  onSelectCity,
  onDetectGpsLocation,
  isDetectingLocation = false,
  locationFeedback = null,
  onUpdateAdhanMode,
  onApplyMuezzinToAll,
  onTestAdhan,
  onResetAllData,
}) => {
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(
    getNotificationPermission
  );
  const [diagnostics, setDiagnostics] = useState<ServiceWorkerDiagnostics | null>(null);
  const [testFeedback, setTestFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [isTestingPush, setIsTestingPush] = useState<boolean>(false);
  const [isActivatingPush, setIsActivatingPush] = useState<boolean>(false);
  const [commitmentHistory, setCommitmentHistory] = useState<PrayerCommitmentDay[]>(
    loadPrayerCommitmentHistory
  );
  const [chartRange, setChartRange] = useState<'week' | 'month'>('week');
  const [showResetConfirm, setShowResetConfirm] = useState<boolean>(false);
  const [offlineAdhans, setOfflineAdhans] = useState<Record<string, OfflineAudioMeta>>({});
  const [isDownloadingOfflineAdhan, setIsDownloadingOfflineAdhan] = useState<boolean>(false);

  const refreshOfflineAdhans = useCallback(async () => {
    const map = await getOfflineAdhanMetaMap();
    setOfflineAdhans(map);
  }, []);

  const refreshDiagnostics = useCallback(async () => {
    setNotifPerm(getNotificationPermission());
    const diag = await getServiceWorkerDiagnostics();
    setDiagnostics(diag);
  }, []);

  useEffect(() => {
    void refreshDiagnostics();
    void refreshOfflineAdhans();
    const onOfflineChange = () => {
      void refreshOfflineAdhans();
    };
    window.addEventListener(OFFLINE_AUDIO_EVENT, onOfflineChange);
    return () => {
      window.removeEventListener(OFFLINE_AUDIO_EVENT, onOfflineChange);
    };
  }, [refreshDiagnostics, refreshOfflineAdhans]);

  const handleDownloadMissingAdhans = async () => {
    const missing = MUEZZINS.filter((m) => !offlineAdhans[m.id]);
    if (missing.length === 0) return;
    setIsDownloadingOfflineAdhan(true);
    try {
      for (const m of missing) {
        await downloadAudioOffline({
          key: buildAdhanOfflineKey(m.id),
          category: 'adhan',
          url: m.audioUrl,
          muezzinId: m.id,
        });
      }
      await refreshOfflineAdhans();
      showFeedback(true, 'تم حفظ جميع أصوات الأذان على جهازك للعمل بدون إنترنت ✓');
    } catch {
      showFeedback(false, 'تعذر تحميل بعض أصوات الأذان. تأكد من الاتصال بالإنترنت.');
    } finally {
      setIsDownloadingOfflineAdhan(false);
    }
  };

  const showFeedback = (ok: boolean, text: string) => {
    setTestFeedback({ ok, text });
    setTimeout(() => {
      setTestFeedback((prev) => (prev?.text === text ? null : prev));
    }, 5500);
  };

  const todayStr = getTodayDateStr();
  const todayCommitment =
    commitmentHistory.find((h) => h.date === todayStr) ||
    commitmentHistory[commitmentHistory.length - 1];

  const handleToggleTodayPrayer = (prayerKey: FivePrayerKey) => {
    const updated = togglePrayerCommitmentForDate(commitmentHistory, todayStr, prayerKey);
    setCommitmentHistory(updated);
  };

  const countPrayersInDay = (d: PrayerCommitmentDay): number =>
    [d.fajr, d.dhuhr, d.asr, d.maghrib, d.isha].filter(Boolean).length;

  const slicedHistory =
    chartRange === 'week' ? commitmentHistory.slice(-7) : commitmentHistory.slice(-30);

  const prayerChartData = slicedHistory.map((d) => {
    const count = countPrayersInDay(d);
    const dateParts = d.date.split('-');
    const shortDate = `${toArabicDigits(parseInt(dateParts[2], 10))}/${toArabicDigits(parseInt(dateParts[1], 10))}`;
    return {
      ...d,
      label: chartRange === 'week' ? d.dayName : shortDate,
      count,
      target: 5,
    };
  });

  const totalPossiblePrayers = slicedHistory.length * 5;
  const totalPrayedInRange = prayerChartData.reduce((acc, d) => acc + d.count, 0);
  const commitmentPercent =
    totalPossiblePrayers > 0
      ? Math.round((totalPrayedInRange / totalPossiblePrayers) * 100)
      : 0;
  const fullDaysCount = prayerChartData.filter((d) => d.count === 5).length;

  const handleRequestPermAndSubscribePush = async () => {
    setIsActivatingPush(true);
    try {
      const granted = await requestNotificationPermission();
      setNotifPerm(getNotificationPermission());
      onUpdateSettings({ notificationsEnabled: granted });

      if (!granted) {
        showFeedback(
          false,
          Capacitor.isNativePlatform()
            ? 'لم يتم منح إذن الإشعارات. يرجى السماح بالإشعارات من إعدادات التطبيق في الهاتف.'
            : 'لم يتم منح إذن الإشعارات. إذا كان محظوراً، يرجى السماح به من أيقونة القفل بجوار عنوان الموقع.'
        );
        return;
      }

      if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
        try {
          const permState = await YallaSalliNative.checkBatteryAndAlarmPermissions();
          if (!permState.canScheduleExactAlarms) {
            await YallaSalliNative.requestExactAlarmSettings();
          } else if (!permState.ignoringBatteryOptimizations) {
            await YallaSalliNative.requestIgnoreBatteryOptimizations();
          }
          showFeedback(
            true,
            permState.canScheduleExactAlarms && permState.ignoringBatteryOptimizations
              ? 'تم تفعيل الإشعارات وأذان الخلفية الدقيق على Android بنجاح ✓'
              : 'تم تفعيل الإشعارات ✓ تأكد من السماح بالمنبهات الدقيقة واستثناء البطارية لعمل الأذان في الخلفية'
          );
        } catch {
          showFeedback(true, 'تم تفعيل إشعارات التطبيق والأذان على Android بنجاح ✓');
        }
        return;
      }

      const nextSettings = { ...settings, notificationsEnabled: true };
      const pushRes = await syncPushSubscriptionWithServer(nextSettings, activeLocation, {
        createIfMissing: true,
      });
      await refreshDiagnostics();

      if (pushRes.ok && pushRes.subscribed) {
        showFeedback(true, 'تم تفعيل الإشعارات واشتراك إشعارات الخلفية (Web Push) بنجاح ✓');
      } else {
        showFeedback(
          true,
          `تم تفعيل إشعارات النظام ✓ (${pushRes.error || 'إشعارات الخلفية تحتاج دعم Push في المتصفح'})`
        );
      }
    } finally {
      setIsActivatingPush(false);
    }
  };

  const handleTestSystemNotification = async () => {
    const res = await sendTestPrePrayerNotification(false);
    if (res.ok) {
      showFeedback(true, 'تم إرسال إشعار النظام التجريبي بنجاح إلى جهازك 📲');
    } else {
      showFeedback(false, res.error || 'تعذر إرسال الإشعار التجريبي');
    }
    await refreshDiagnostics();
  };

  const handleTestBackgroundPush = async (silent: boolean = false) => {
    if (Capacitor.isNativePlatform()) {
      const res = await sendTestPrePrayerNotification(silent);
      if (res.ok) {
        showFeedback(
          true,
          silent
            ? 'تم إرسال تنبيه الخلفية الصامت المحلي على Android بنجاح ✓'
            : 'تم إرسال إشعار الخلفية المحلي على Android بنجاح 📲'
        );
      } else {
        showFeedback(false, res.error || 'تعذر إرسال الإشعار التجريبي');
      }
      return;
    }
    setIsTestingPush(true);
    try {
      const res = await sendServerTestWebPush(settings, activeLocation, silent);
      if (res.ok) {
        showFeedback(
          true,
          silent
            ? 'تم إرسال إشعار الخلفية الصامت (Web Push) من الخادم بنجاح ✓'
            : 'تم إرسال إشعار الخلفية الحقيقي (Web Push) من الخادم بنجاح 📲'
        );
      } else {
        // Fallback info if Web Push unavailable
        showFeedback(false, res.error || 'تعذر إرسال إشعار الخلفية من الخادم');
      }
    } finally {
      setIsTestingPush(false);
      await refreshDiagnostics();
    }
  };

  const togglePrayerAlert = (prayerKey: FivePrayerKey) => {
    onUpdateSettings({
      prePrayerAlerts: {
        ...settings.prePrayerAlerts,
        [prayerKey]: !settings.prePrayerAlerts[prayerKey],
      },
    });
  };

  const handleChangeAdhanMode = (prayerKey: FivePrayerKey, mode: AdhanAlertMode) => {
    if (onUpdateAdhanMode) {
      onUpdateAdhanMode(prayerKey, mode);
      return;
    }
    onUpdateSettings({
      adhanModes: {
        ...settings.adhanModes,
        [prayerKey]: mode,
      },
      adhanEnabled: {
        ...settings.adhanEnabled,
        [prayerKey]: mode !== 'off',
      },
    });
  };

  const setMinutesBefore = (minutes: number) => {
    onUpdateSettings({
      prePrayerAlerts: {
        ...settings.prePrayerAlerts,
        minutesBefore: minutes,
      },
    });
  };

  const prayersList: { key: FivePrayerKey; label: string; icon: string }[] = [
    { key: 'fajr', label: 'صلاة الفجر', icon: '🌅' },
    { key: 'dhuhr', label: 'صلاة الظهر', icon: '☀️' },
    { key: 'asr', label: 'صلاة العصر', icon: '🌤️' },
    { key: 'maghrib', label: 'صلاة المغرب', icon: '🌇' },
    { key: 'isha', label: 'صلاة العشاء', icon: '🌙' },
  ];

  return (
    <div className="space-y-6 pb-28 max-w-xl mx-auto">
      {/* Top Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-800 to-slate-900 text-white p-6 shadow-xl relative overflow-hidden">
        <div className="absolute inset-0 bg-islamic-pattern opacity-10 pointer-events-none" />
        <div className="relative z-10">
          <span className="text-xs text-amber-300 font-semibold tracking-wider">
            التخصيص والتفضيلات
          </span>
          <h2 className="text-2xl font-bold font-cairo mt-1">
            إعدادات التطبيق
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            خصص المظهر والمواقيت وإشعارات الأذان والعمل في الخلفية بما يناسب استخدامك
          </p>
        </div>
      </div>

      {/* PWA Phone Installation Banner */}
      <PWAInstallBanner />

      {/* Prayer Commitment Log & Recharts Weekly / Monthly Analytics */}
      <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm rounded-3xl p-5 sm:p-6 border-2 border-amber-400/40 dark:border-amber-600/30 shadow-sm space-y-4 relative overflow-hidden">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center shrink-0 border border-amber-200 dark:border-amber-800">
              <BarChart3 className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo">
                سجل الالتزام بالصلوات الخمس
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                تابع محافظتك على الصلوات أسبوعياً وشهرياً للتحفيز على المواظبة
              </p>
            </div>
          </div>

          {/* Weekly / Monthly Range Switcher */}
          <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setChartRange('week')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                chartRange === 'week'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              أسبوعي (٧ أيام)
            </button>
            <button
              type="button"
              onClick={() => setChartRange('month')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                chartRange === 'month'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              شهري (٣٠ يوماً)
            </button>
          </div>
        </div>

        {/* Today's 5 Prayers Quick Check-in */}
        {todayCommitment && (
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/40 space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-1 text-xs font-bold text-emerald-900 dark:text-emerald-200">
              <span>سجّل صلواتك اليوم ({toArabicDigits(countPrayersInDay(todayCommitment))} من ٥):</span>
              <span className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                اضغط على الصلاة لتسجيلها ✓
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
              {prayersList.map(({ key, label, icon }) => {
                const done = todayCommitment[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleToggleTodayPrayer(key)}
                    className={`min-w-0 py-2 px-0.5 sm:px-1 rounded-xl border text-[10px] sm:text-[11px] font-bold flex flex-col items-center gap-1 transition-all active:scale-95 ${
                      done
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                    }`}
                  >
                    <span>{done ? '✅' : icon}</span>
                    <span className="truncate max-w-full">{label.replace('صلاة ', '')}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Recharts BarChart */}
        <div className="h-56 w-full pt-2 overflow-hidden">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={prayerChartData}
              margin={{ top: 18, right: 8, left: -12, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="rgba(148, 163, 184, 0.2)"
              />
              <XAxis
                dataKey="label"
                tick={{ fill: '#64748b', fontSize: chartRange === 'week' ? 11 : 9 }}
                axisLine={false}
                tickLine={false}
                interval={chartRange === 'week' ? 0 : 4}
              />
              <YAxis
                domain={[0, 5]}
                ticks={[0, 1, 2, 3, 4, 5]}
                tick={{ fill: '#64748b', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const item = payload[0].payload as PrayerCommitmentDay & { count: number };
                    return (
                      <div className="bg-slate-900 text-white p-3 rounded-2xl shadow-xl text-right text-xs space-y-1.5 border border-slate-700">
                        <span className="font-bold text-amber-300 block">
                          {item.dayName} ({item.date})
                        </span>
                        <div className="text-emerald-300 font-bold">
                          الصلوات المؤداة: {toArabicDigits(item.count)} من ٥
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap text-[10px] pt-1 border-t border-slate-800">
                          <span className={item.fajr ? 'text-emerald-400' : 'text-slate-500'}>الفجر {item.fajr ? '✓' : '✕'}</span>
                          <span className={item.dhuhr ? 'text-emerald-400' : 'text-slate-500'}>الظهر {item.dhuhr ? '✓' : '✕'}</span>
                          <span className={item.asr ? 'text-emerald-400' : 'text-slate-500'}>العصر {item.asr ? '✓' : '✕'}</span>
                          <span className={item.maghrib ? 'text-emerald-400' : 'text-slate-500'}>المغرب {item.maghrib ? '✓' : '✕'}</span>
                          <span className={item.isha ? 'text-emerald-400' : 'text-slate-500'}>العشاء {item.isha ? '✓' : '✕'}</span>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <ReferenceLine
                y={5}
                stroke="#f59e0b"
                strokeDasharray="4 4"
                label={{
                  value: '٥ صلوات',
                  fill: '#d97706',
                  fontSize: 10,
                  position: 'insideTopLeft',
                }}
              />
              <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={chartRange === 'week' ? 34 : 12}>
                {prayerChartData.map((entry, idx) => {
                  let fillColor = '#f59e0b';
                  if (entry.count === 5) fillColor = '#2b3959';
                  else if (entry.count >= 3) fillColor = '#526896';
                  else if (entry.count === 0) fillColor = '#94a3b8';
                  return <Cell key={`pcell-${idx}`} fill={fillColor} />;
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
          <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block">نسبة الالتزام</span>
            <span className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
              {toArabicDigits(commitmentPercent)}٪
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/40">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block">أيام مكتملة (٥/٥)</span>
            <span className="text-sm font-extrabold text-amber-700 dark:text-amber-300 tabular-nums">
              {toArabicDigits(fullDaysCount)} من {toArabicDigits(slicedHistory.length)}
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block">مجموع الصلوات</span>
            <span className="text-sm font-extrabold text-slate-800 dark:text-slate-100 tabular-nums">
              {toArabicDigits(totalPrayedInRange)}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30 py-2 px-3 rounded-xl">
          <Award className="w-4 h-4 text-amber-500 shrink-0" />
          <span>«حَافِظُوا عَلَى الصَّلَوَاتِ وَالصَّلَاةِ الْوُسْطَىٰ وَقُومُوا لِلَّهِ قَانِتِينَ»</span>
        </div>
      </div>

      {/* Notifications, Adhan Alert Modes & Background Web Push */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border-2 border-emerald-500/40 dark:border-emerald-700/50 shadow-sm space-y-4 relative overflow-hidden">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-200 dark:border-emerald-800">
              <BellRing className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo flex items-center gap-1.5 flex-wrap">
                <span>نظام الإشعارات والأذان والعمل في الخلفية</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                متوافق مع Android عبر Service Worker و Web Push مع تحكم مستقل لكل صلاة
              </p>
            </div>
          </div>
        </div>

        {/* Live System & Web Push Diagnostics */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/60 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {notifPerm === 'granted' ? (
                <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>إذن الإشعارات ممنوح ✓</span>
                </span>
              ) : notifPerm === 'denied' ? (
                <span className="flex items-center gap-1.5 text-xs font-bold text-rose-600 dark:text-rose-400">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>الإشعارات محظورة في إعدادات المتصفح</span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>بحاجة لإذن المتصفح لإرسال الإشعارات</span>
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleRequestPermAndSubscribePush()}
              disabled={isActivatingPush}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold shadow-sm transition-colors flex items-center gap-1.5"
            >
              {isActivatingPush ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  <span>جارٍ التفعيل...</span>
                </>
              ) : (
                <span>
                  {notifPerm === 'granted' && !diagnostics?.pushSubscribed
                    ? 'تفعيل إشعارات الخلفية (Push)'
                    : notifPerm === 'granted'
                    ? 'تحديث اشتراك الخلفية'
                    : 'منح الإذن وتفعيل الإشعارات'}
                </span>
              )}
            </button>
          </div>

          {/* Technical Diagnostics Pills */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
            <div className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Service Worker:</span>
              <span
                className={`font-bold ${
                  diagnostics?.serviceWorkerActive
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {diagnostics?.serviceWorkerActive ? 'نشط وجاهز ✓' : 'قيد التهيئة'}
              </span>
            </div>

            <div className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">خادم الخلفية (Web Push):</span>
              <span
                className={`font-bold ${
                  diagnostics?.pushSubscribed
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {diagnostics?.pushSubscribed ? 'مشترك ومرتبط ✓' : 'غير مشترك بعد'}
              </span>
            </div>
          </div>

          {/* Verification / Test Action Row */}
          <div className="flex items-center gap-2 flex-wrap pt-1">
            <button
              type="button"
              onClick={() => void handleTestSystemNotification()}
              className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold hover:bg-slate-300 transition-colors flex items-center gap-1"
            >
              <Send className="w-3.5 h-3.5 shrink-0" />
              <span>تجربة إشعار فوري</span>
            </button>

            <button
              type="button"
              onClick={() => void handleTestBackgroundPush(false)}
              disabled={isTestingPush}
              className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-slate-950 text-xs font-bold transition-colors flex items-center gap-1 shadow-sm"
            >
              {isTestingPush ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <RadioTower className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>تجربة إشعار الخلفية (Push)</span>
            </button>

            {onTestAdhan && (
              <button
                type="button"
                onClick={onTestAdhan}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors flex items-center gap-1 shadow-sm"
              >
                <Volume2 className="w-3.5 h-3.5 shrink-0" />
                <span>تجربة الأذان الآن</span>
              </button>
            )}
          </div>
        </div>

        {/* Feedback message on test */}
        {testFeedback && (
          <div
            className={`p-2.5 rounded-xl border text-xs text-center font-medium animate-fadeIn ${
              testFeedback.ok
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
            }`}
          >
            {testFeedback.text}
          </div>
        )}

        {/* Quick Unified Muezzin Selector */}
        {onApplyMuezzinToAll && (
          <div className="pt-1 space-y-2.5">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                تعيين صوت المؤذن الموحد لكل الصلوات (أو خصص كل صلاة من قسم المواقيت):
              </label>
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    onApplyMuezzinToAll(e.target.value);
                  }
                }}
                className="w-full min-w-0 max-w-full text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">اختر صوت المؤذن لتطبيقه على جميع الصلوات...</option>
                {MUEZZINS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} — {m.location}
                  </option>
                ))}
              </select>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/40 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <WifiOff className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                    أصوات الأذان بدون إنترنت
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    محفوظ على الجهاز: {toArabicDigits(Object.keys(offlineAdhans).length)} من {toArabicDigits(MUEZZINS.length)} مؤذن
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={isDownloadingOfflineAdhan || Object.keys(offlineAdhans).length >= MUEZZINS.length}
                onClick={() => void handleDownloadMissingAdhans()}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors ${
                  Object.keys(offlineAdhans).length >= MUEZZINS.length
                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs disabled:opacity-60'
                }`}
              >
                {isDownloadingOfflineAdhan ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>جارٍ الحفظ...</span>
                  </>
                ) : Object.keys(offlineAdhans).length >= MUEZZINS.length ? (
                  <>
                    <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>محمّلة بالكامل ✓</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>تنزيل جميع الأصوات</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Minutes Before Selector */}
        <div className="pt-1">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
            توقيت التنبيه المسبق قبل الأذان:
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[10, 15, 20, 30].map((mins) => (
              <button
                key={mins}
                onClick={() => setMinutesBefore(mins)}
                className={`min-w-0 py-2 px-2 rounded-xl text-xs font-bold transition-all border ${
                  settings.prePrayerAlerts.minutesBefore === mins
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                }`}
              >
                {toArabicDigits(mins)} دقائق {mins === 15 ? '★' : ''}
              </button>
            ))}
          </div>
        </div>

        {/* Independent Per-Prayer Adhan Mode & Pre-Alert Controls */}
        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
            وضع الأذان والتنبيه المسبق لكل صلاة:
          </label>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 bg-slate-50/50 dark:bg-slate-800/40 rounded-2xl p-2 border border-slate-100 dark:border-slate-800">
            {prayersList.map(({ key, label, icon }) => {
              const isPreEnabled = settings.prePrayerAlerts[key];
              const adhanMode = settings.adhanModes?.[key] || (settings.adhanEnabled[key] ? 'full' : 'off');
              return (
                <div key={key} className="py-3 px-2 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-lg shrink-0">{icon}</span>
                      <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                        {label}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => togglePrayerAlert(key)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                        isPreEnabled
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-400'
                      }`}
                    >
                      قبلها بـ {toArabicDigits(settings.prePrayerAlerts.minutesBefore)} د: {isPreEnabled ? 'مفعّل ✓' : 'معطّل'}
                    </button>
                  </div>

                  {/* 3-State Adhan Mode per prayer */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleChangeAdhanMode(key, 'full')}
                      className={`min-w-0 py-1.5 px-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 border transition-all ${
                        adhanMode === 'full'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <Volume2 className="w-3 h-3 shrink-0" />
                      <span className="truncate">أذان كامل</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleChangeAdhanMode(key, 'silent')}
                      className={`min-w-0 py-1.5 px-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 border transition-all ${
                        adhanMode === 'silent'
                          ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <VolumeX className="w-3 h-3 shrink-0" />
                      <span className="truncate">بدون صوت</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleChangeAdhanMode(key, 'off')}
                      className={`min-w-0 py-1.5 px-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 border transition-all ${
                        adhanMode === 'off'
                          ? 'bg-slate-700 text-white border-slate-700 shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <BellOff className="w-3 h-3 shrink-0" />
                      <span className="truncate">إيقاف</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Honest Capability Clarification */}
        <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-200/60 dark:border-amber-900/40 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
          <strong>توضيح مهم حول العمل في الخلفية:</strong> تصل تنبيهات الصلاة وإشعارات ما قبل الأذان في الخلفية حتى عند إغلاق التطبيق عبر نظام <strong>Web Push + Service Worker</strong>. أما تشغيل ملف الأذان الكامل بصوت المؤذن فيعمل تلقائياً عند فتح التطبيق أو عند الضغط على الإشعار (لأن متصفحات Android تمنع تشغيل الصوت الطويل في الخلفية أثناء إغلاق التطبيق).
        </div>
      </div>

      {/* 1. Theme Settings */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          ١. إعدادات المظهر والخط
        </h3>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => onUpdateSettings({ theme: 'light' })}
            className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
              settings.theme === 'light'
                ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            <Sun className="w-4 h-4" />
            <span>الوضع النهاري (فاتح)</span>
          </button>

          <button
            onClick={() => onUpdateSettings({ theme: 'dark' })}
            className={`p-3.5 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition-all ${
              settings.theme === 'dark'
                ? 'bg-slate-950 text-white border-slate-700 shadow-sm'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            <Moon className="w-4 h-4" />
            <span>الوضع الليلي (كحلي)</span>
          </button>
        </div>
      </div>

      {/* 2. Prayer & City / GPS Settings */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          ٢. إعدادات مواقيت الصلاة والموقع الجغرافي
        </h3>

        <div className="space-y-3">
          {/* GPS Location Button */}
          {onDetectGpsLocation && (
            <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/40 flex items-center justify-between gap-2 flex-wrap">
              <div className="min-w-0 flex-1">
                <span className="text-xs font-bold text-emerald-950 dark:text-emerald-100 block truncate">
                  الموقع النشط: {activeLocation.name}
                </span>
                <span className="text-[11px] text-emerald-700 dark:text-emerald-400 block truncate">
                  {settings.locationMode === 'gps'
                    ? `وضع GPS الدقيق (${activeLocation.country})`
                    : `${activeLocation.country} — المنطقة الزمنية UTC${activeLocation.timezone >= 0 ? '+' : ''}${activeLocation.timezone}`}
                </span>
              </div>

              <button
                type="button"
                onClick={() => void onDetectGpsLocation()}
                disabled={isDetectingLocation}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 shadow-sm"
              >
                {isDetectingLocation ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>جارٍ التحديد...</span>
                  </>
                ) : (
                  <>
                    <Crosshair className="w-3.5 h-3.5 shrink-0" />
                    <span>تحديد موقعي (GPS)</span>
                  </>
                )}
              </button>
            </div>
          )}

          {locationFeedback && (
            <div
              className={`p-2.5 rounded-xl border text-xs font-medium ${
                locationFeedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
              }`}
            >
              {locationFeedback.text}
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              أو اختر المدينة يدوياً:
            </label>
            <select
              value={settings.locationMode === 'city' ? settings.cityName : ''}
              onChange={(e) => {
                const found = CITIES.find((c) => c.name === e.target.value);
                if (found && onSelectCity) {
                  onSelectCity(found);
                } else {
                  onUpdateSettings({ locationMode: 'city', cityName: e.target.value });
                }
              }}
              className="w-full text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {settings.locationMode === 'gps' && (
                <option value="">{activeLocation.name} (عبر GPS)</option>
              )}
              {CITIES.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} - {c.country}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              طريقة الحساب الفلكي:
            </label>
            <select
              value={settings.calcMethod}
              onChange={(e) => onUpdateSettings({ calcMethod: e.target.value })}
              className="w-full min-w-0 max-w-full text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 truncate"
            >
              {CALCULATION_METHODS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          {/* Time Format 12h vs 24h */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center justify-between gap-2 flex-wrap">
              <span>صيغة عرض الساعة:</span>
              <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-normal">
                {settings.timeFormat === '12h' ? 'نظام ١٢ ساعة (م / ص)' : 'نظام ٢٤ ساعة'}
              </span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ timeFormat: '12h' })}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all text-center ${
                  settings.timeFormat === '12h'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 shadow-sm ring-1 ring-emerald-500'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span>نظام ١٢ ساعة (٥:٢٥ م)</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ timeFormat: '24h' })}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all text-center ${
                  settings.timeFormat === '24h'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 shadow-sm ring-1 ring-emerald-500'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span>نظام ٢٤ ساعة (١٧:٢٥)</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Audio & Haptics */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          ٣. الأصوات والاهتزاز
        </h3>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <Volume2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                صوت نقرة التسبيح والتنبيهات
              </span>
            </div>
            <button
              onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
              className={`w-11 h-6 rounded-full transition-colors relative shrink-0 ${
                settings.soundEnabled ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition-transform ${
                  settings.soundEnabled ? '-translate-x-6' : '-translate-x-1'
                } top-1 absolute`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <Smartphone className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                الاهتزاز اللمسي أثناء التسبيح
              </span>
            </div>
            <button
              onClick={() => onUpdateSettings({ vibrateEnabled: !settings.vibrateEnabled })}
              className={`w-11 h-6 rounded-full transition-colors relative shrink-0 ${
                settings.vibrateEnabled ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition-transform ${
                  settings.vibrateEnabled ? '-translate-x-6' : '-translate-x-1'
                } top-1 absolute`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* 4. Reciter Settings */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          ٤. القارئ الافتراضي لتلاوة القرآن
        </h3>
        <select
          value={settings.reciterId}
          onChange={(e) => onUpdateSettings({ reciterId: e.target.value })}
          className="w-full min-w-0 max-w-full text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          {RECITERS.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} ({r.subname})
            </option>
          ))}
        </select>
      </div>

      {/* 5. App Info & Credits */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-2 text-center">
        <h4 className="text-base font-bold text-emerald-900 dark:text-emerald-200 font-cairo">
          يلا صلي v1.0.0
        </h4>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          «صلاتك نور حياتك» - رفيقك اليومي للقرآن والذكر والطاعة
        </p>
        <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-relaxed pt-2">
          جميع النصوص القرآنية الشريفة مطابقة لرواية حفص عن عاصم، والأحاديث النبوية مخرجة من أصح كتب السنة كصحيحي البخاري ومسلم.
        </p>
      </div>

      {/* 6. Reset App Data */}
      <div className="bg-rose-50/70 dark:bg-rose-950/20 rounded-3xl p-5 border border-rose-200 dark:border-rose-900/40 shadow-sm space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h4 className="text-sm font-bold text-rose-900 dark:text-rose-200">
              إعادة ضبط بيانات التطبيق
            </h4>
            <p className="text-[11px] text-rose-700/80 dark:text-rose-300/80 mt-0.5">
              يمسح الإعدادات المحلية وسجلات التسبيح والأذكار ويعيد التطبيق لحالته الافتراضية
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition-colors flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>إعادة الضبط</span>
          </button>
        </div>
      </div>

      {/* In-app Reset Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-rose-200 dark:border-rose-800 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo">
              تأكيد إعادة ضبط التطبيق
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              هل أنت متأكد من مسح جميع البيانات المحفوظة محلياً (المدينة، المفضلة، سجلات الأذكار والصلوات) والبدء من جديد؟
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-200 transition-colors"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowResetConfirm(false);
                  onResetAllData();
                }}
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition-colors"
              >
                تأكيد المسح
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
