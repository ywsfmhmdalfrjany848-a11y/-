import React, { useState, useEffect } from 'react';
import {
  Volume2,
  VolumeX,
  BellOff,
  MapPin,
  Clock,
  Compass,
  CheckCircle,
  AlertCircle,
  Sliders,
  Square,
  Mic,
  BellRing,
  Crosshair,
  Loader2,
  Download,
  Trash2,
  WifiOff,
  Check,
  X,
} from 'lucide-react';
import { SectionHeaderArt } from './SectionHeaderArt';
import prayerHeaderArt from '../assets/images/makkah_kaaba_compass_1793402426377.jpg';
import {
  AdhanAlertMode,
  CityInfo,
  LocationMode,
  PrayerAdhanModeSettings,
  PrayerAdhanToggleSettings,
  PrayerMuezzinSettings,
  PrayerTimes,
  PrePrayerAlertSettings,
} from '../types';
import {
  CALCULATION_METHODS,
  CITIES,
  formatPrayerTime,
  toArabicDigits,
} from '../utils/prayerTimes';
import {
  getAdhanPlaybackState,
  playMuezzinAdhan,
  stopAdhan,
  subscribeAdhanState,
} from '../utils/audio';
import { MUEZZINS } from '../data/islamicData';
import {
  buildAdhanOfflineKey,
  deleteOfflineAudio,
  downloadAudioOffline,
  formatBytesArabic,
  getOfflineAdhanMetaMap,
  OFFLINE_AUDIO_EVENT,
  OfflineAudioMeta,
} from '../utils/offlineAudio';
import {
  createEmptyDailyFlags,
  getLocalDateStr,
  JannahPrayerKey,
  loadJannahState,
  markJannahPrayer,
  YALLA_SALLI_JANNAH_EVENT,
} from '../utils/jannahStorage';
import { playCompletionChime, triggerCelebrationHaptic } from '../utils/audio';

interface PrayerTimesViewProps {
  prayerTimes: PrayerTimes;
  currentCity: CityInfo;
  locationMode?: LocationMode;
  onDetectGpsLocation?: () => Promise<void>;
  isDetectingLocation?: boolean;
  locationFeedback?: { type: 'success' | 'error'; text: string } | null;
  onSelectCity: (city: CityInfo) => void;
  calcMethod: string;
  onSelectCalcMethod: (methodId: string) => void;
  onNavigateToQibla: () => void;
  prayerMuezzins: PrayerMuezzinSettings;
  onUpdatePrayerMuezzin: (
    prayerKey: keyof PrayerMuezzinSettings,
    muezzinId: string
  ) => void;
  onApplyMuezzinToAll?: (muezzinId: string) => void;
  adhanEnabled?: PrayerAdhanToggleSettings;
  adhanModes?: PrayerAdhanModeSettings;
  onUpdateAdhanMode?: (
    prayerKey: keyof PrayerAdhanModeSettings,
    mode: AdhanAlertMode
  ) => void;
  onToggleAdhanEnabled?: (prayerKey: keyof PrayerAdhanToggleSettings) => void;
  prePrayerAlerts?: PrePrayerAlertSettings;
  onTogglePrePrayerAlert?: (prayerKey: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha') => void;
  timeFormat?: '12h' | '24h';
}

export const PrayerTimesView: React.FC<PrayerTimesViewProps> = ({
  prayerTimes,
  currentCity,
  locationMode = 'city',
  onDetectGpsLocation,
  isDetectingLocation = false,
  locationFeedback = null,
  onSelectCity,
  calcMethod,
  onSelectCalcMethod,
  onNavigateToQibla,
  prayerMuezzins,
  onUpdatePrayerMuezzin,
  onApplyMuezzinToAll,
  adhanEnabled,
  adhanModes,
  onUpdateAdhanMode,
  onToggleAdhanEnabled,
  prePrayerAlerts,
  onTogglePrePrayerAlert,
  timeFormat = '12h',
}) => {
  const [activeTab, setActiveTab] = useState<'times' | 'adhan' | 'guide'>('times');
  const [playingPrayerKey, setPlayingPrayerKey] = useState<string | null>(() => {
    const s = getAdhanPlaybackState();
    return s.isPlaying || s.isLoading ? s.prayerKey : null;
  });
  const [offlineAdhans, setOfflineAdhans] = useState<Record<string, OfflineAudioMeta>>({});
  const [downloadingMuezzins, setDownloadingMuezzins] = useState<Record<string, number>>({});
  const [isDownloadingAllAdhan, setIsDownloadingAllAdhan] = useState<boolean>(false);
  const [adhanDownloadError, setAdhanDownloadError] = useState<string | null>(null);
  const batchAbortRef = React.useRef<AbortController | null>(null);

  const refreshOfflineAdhans = React.useCallback(async () => {
    const map = await getOfflineAdhanMetaMap();
    setOfflineAdhans(map);
  }, []);

  useEffect(() => {
    void refreshOfflineAdhans();
    const handler = () => {
      void refreshOfflineAdhans();
    };
    window.addEventListener(OFFLINE_AUDIO_EVENT, handler);
    return () => {
      window.removeEventListener(OFFLINE_AUDIO_EVENT, handler);
      batchAbortRef.current?.abort();
    };
  }, [refreshOfflineAdhans]);

  const [jannahPrayers, setJannahPrayers] = useState<
    Record<JannahPrayerKey, 'pending' | 'prayed' | 'missed'>
  >(() => {
    const st = loadJannahState();
    const todayStr = getLocalDateStr();
    return (st.dailyByDate[todayStr] || createEmptyDailyFlags(todayStr)).prayers;
  });
  const [jannahToast, setJannahToast] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      const st = loadJannahState();
      const todayStr = getLocalDateStr();
      setJannahPrayers((st.dailyByDate[todayStr] || createEmptyDailyFlags(todayStr)).prayers);
    };
    window.addEventListener(YALLA_SALLI_JANNAH_EVENT, sync);
    return () => window.removeEventListener(YALLA_SALLI_JANNAH_EVENT, sync);
  }, []);

  const handleMarkJannahPrayer = (prayerKey: JannahPrayerKey, status: 'prayed' | 'missed') => {
    const res = markJannahPrayer(prayerKey, status);
    const todayStr = getLocalDateStr();
    setJannahPrayers(
      (res.state.dailyByDate[todayStr] || createEmptyDailyFlags(todayStr)).prayers
    );
    if (status === 'prayed' && res.awarded) {
      playCompletionChime();
      triggerCelebrationHaptic();
    }
    setJannahToast(res.message);
    setTimeout(() => {
      setJannahToast((prev) => (prev === res.message ? null : prev));
    }, 3400);
  };

  useEffect(() => {
    return subscribeAdhanState((s) => {
      setPlayingPrayerKey(s.isPlaying || s.isLoading ? s.prayerKey : null);
    });
  }, []);

  const prayers = [
    { key: 'fajr' as const, label: 'صلاة الفجر', time: prayerTimes.fajr, icon: '🌅', desc: 'ركعتان جهريتان' },
    { key: 'sunrise' as const, label: 'الشروق', time: prayerTimes.sunrise, icon: '☀️', desc: 'نهاية وقت الفجر' },
    { key: 'dhuhr' as const, label: 'صلاة الظهر', time: prayerTimes.dhuhr, icon: '☀️', desc: 'أربع ركعات سرية' },
    { key: 'asr' as const, label: 'صلاة العصر', time: prayerTimes.asr, icon: '🌤️', desc: 'أربع ركعات سرية' },
    { key: 'maghrib' as const, label: 'صلاة المغرب', time: prayerTimes.maghrib, icon: '🌇', desc: 'ثلاث ركعات (جهر وسر)' },
    { key: 'isha' as const, label: 'صلاة العشاء', time: prayerTimes.isha, icon: '🌙', desc: 'أربع ركعات (جهر وسر)' },
  ];

  const handlePlayAdhan = (prayerKey: keyof PrayerMuezzinSettings) => {
    if (playingPrayerKey === prayerKey) {
      stopAdhan();
      return;
    }

    const muezzinId = prayerMuezzins[prayerKey];
    const muezzin = MUEZZINS.find((m) => m.id === muezzinId) || MUEZZINS[0];
    const prayerObj = prayers.find((p) => p.key === prayerKey);

    playMuezzinAdhan({
      audioUrl: muezzin.audioUrl,
      fallbackUrl: MUEZZINS[0].audioUrl,
      muezzinId: muezzin.id,
      prayerKey,
      prayerLabel: prayerObj?.label.replace('صلاة ', '') || '',
      muezzinName: muezzin.name,
    });
  };

  const handlePreviewMuezzin = (muezzinId: string) => {
    const previewKey = `preview_${muezzinId}`;
    if (playingPrayerKey === previewKey) {
      stopAdhan();
      return;
    }
    const muezzin = MUEZZINS.find((m) => m.id === muezzinId);
    if (!muezzin) return;
    playMuezzinAdhan({
      audioUrl: muezzin.audioUrl,
      muezzinId: muezzin.id,
      prayerKey: previewKey,
      prayerLabel: 'تجربة',
      muezzinName: muezzin.name,
    });
  };

  const handleDownloadMuezzin = async (muezzinId: string, signal?: AbortSignal) => {
    const muezzin = MUEZZINS.find((m) => m.id === muezzinId);
    if (!muezzin) return;
    setAdhanDownloadError(null);
    setDownloadingMuezzins((prev) => ({ ...prev, [muezzinId]: 1 }));
    try {
      await downloadAudioOffline({
        key: buildAdhanOfflineKey(muezzin.id),
        category: 'adhan',
        url: muezzin.audioUrl,
        muezzinId: muezzin.id,
        signal,
        onProgress: (pct) => {
          setDownloadingMuezzins((prev) => ({ ...prev, [muezzinId]: pct }));
        },
      });
      await refreshOfflineAdhans();
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        setAdhanDownloadError(`تعذر تنزيل أذان ${muezzin.name}. تأكد من الاتصال بالإنترنت وحاول مجدداً.`);
      }
    } finally {
      setDownloadingMuezzins((prev) => {
        const next = { ...prev };
        delete next[muezzinId];
        return next;
      });
    }
  };

  const handleDeleteMuezzinOffline = async (muezzinId: string) => {
    await deleteOfflineAudio(buildAdhanOfflineKey(muezzinId));
    await refreshOfflineAdhans();
  };

  const handleDownloadAllMuezzins = async () => {
    if (isDownloadingAllAdhan) {
      batchAbortRef.current?.abort();
      setIsDownloadingAllAdhan(false);
      return;
    }
    const pending = MUEZZINS.filter((m) => !offlineAdhans[m.id]);
    if (pending.length === 0) return;

    const controller = new AbortController();
    batchAbortRef.current = controller;
    setIsDownloadingAllAdhan(true);
    setAdhanDownloadError(null);

    try {
      for (const m of pending) {
        if (controller.signal.aborted) break;
        await handleDownloadMuezzin(m.id, controller.signal);
      }
    } finally {
      setIsDownloadingAllAdhan(false);
      batchAbortRef.current = null;
    }
  };

  const handleStopAllAdhan = () => {
    stopAdhan();
  };

  const getMuezzinForPrayer = (key: keyof PrayerMuezzinSettings) => {
    const id = prayerMuezzins[key];
    return MUEZZINS.find((m) => m.id === id) || MUEZZINS[0];
  };

  const getPrayerAlertMode = (key: keyof PrayerAdhanModeSettings): AdhanAlertMode => {
    if (adhanModes && adhanModes[key]) return adhanModes[key];
    if (adhanEnabled) return adhanEnabled[key] === false ? 'off' : 'full';
    return 'full';
  };

  const handleModeChange = (key: keyof PrayerAdhanModeSettings, mode: AdhanAlertMode) => {
    if (onUpdateAdhanMode) {
      onUpdateAdhanMode(key, mode);
    } else if (onToggleAdhanEnabled) {
      onToggleAdhanEnabled(key);
    }
  };

  const selectedCityInDropdown =
    locationMode === 'city' && CITIES.some((c) => c.name === currentCity.name)
      ? currentCity.name
      : '';

  return (
    <div className="space-y-6 pb-24">
      {/* Top Header Card */}
      <SectionHeaderArt
        imageSrc={prayerHeaderArt}
        badgeText="مواقيت الأذان والصلوات الخمس"
        title={`مواقيت الصلاة في ${currentCity.name}`}
        subtitle={`حساب فلكي دقيق حسب ${locationMode === 'gps' ? 'إحداثيات موقعك (GPS)' : 'المدينة المختارة'} وتوقيتها المحلي`}
        rightAction={
          <button
            onClick={onNavigateToQibla}
            className="text-xs bg-white/20 hover:bg-white/30 backdrop-blur-md px-3.5 py-1.5 rounded-full text-emerald-100 flex items-center gap-1.5 transition-colors border border-white/25 shadow-sm shrink-0"
          >
            <Compass className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>اتجاه القبلة</span>
          </button>
        }
      />

      {/* Segmented Tab Bar */}
      <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-2xl">
        <button
          onClick={() => setActiveTab('times')}
          className={`min-w-0 py-2 px-1.5 text-[11px] sm:text-xs font-bold rounded-xl transition-all leading-tight ${
            activeTab === 'times'
              ? 'bg-white dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          جدول المواقيت
        </button>
        <button
          onClick={() => setActiveTab('adhan')}
          className={`min-w-0 py-2 px-1.5 text-[11px] sm:text-xs font-bold rounded-xl transition-all leading-tight ${
            activeTab === 'adhan'
              ? 'bg-white dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          أصوات المؤذنين 🎙️
        </button>
        <button
          onClick={() => setActiveTab('guide')}
          className={`min-w-0 py-2 px-1.5 text-[11px] sm:text-xs font-bold rounded-xl transition-all leading-tight ${
            activeTab === 'guide'
              ? 'bg-white dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          صفة الصلاة والوضوء
        </button>
      </div>

      {/* Tab 1: Times Schedule */}
      {activeTab === 'times' && (
        <div className="space-y-4">
          {/* GPS Quick Location Bar */}
          {onDetectGpsLocation && (
            <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-emerald-200/70 dark:border-emerald-800/40 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Crosshair className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block truncate">
                    {locationMode === 'gps' ? `📍 ${currentCity.name}` : 'تحديد المواقيت تلقائياً بموقعك'}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
                    {locationMode === 'gps'
                      ? `${currentCity.country}${currentCity.timezoneName ? ` · ${currentCity.timezoneName}` : ''}`
                      : 'اضغط لمنح إذن الموقع وضبط المواقيت والمنطقة الزمنية بدقة'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void onDetectGpsLocation()}
                disabled={isDetectingLocation}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 shadow-sm transition-colors"
              >
                {isDetectingLocation ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>جارٍ التحديد...</span>
                  </>
                ) : (
                  <>
                    <Crosshair className="w-3.5 h-3.5 shrink-0" />
                    <span>{locationMode === 'gps' ? 'تحديث موقعي' : 'استخدام موقعي GPS'}</span>
                  </>
                )}
              </button>
            </div>
          )}

          {locationFeedback && (
            <div
              className={`p-3 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
                locationFeedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              }`}
            >
              {locationFeedback.type === 'success' ? (
                <CheckCircle className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{locationFeedback.text}</span>
            </div>
          )}

          {/* City & Method Pickers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="min-w-0 bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>أو اختر المدينة يدوياً:</span>
              </label>
              <select
                value={selectedCityInDropdown}
                onChange={(e) => {
                  const found = CITIES.find((c) => c.name === e.target.value);
                  if (found) onSelectCity(found);
                }}
                className="w-full min-w-0 max-w-full text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {locationMode === 'gps' && (
                  <option value="">{currentCity.name} (تلقائي عبر GPS)</option>
                )}
                {CITIES.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name} ({c.country})
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0 bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-1.5">
                <Sliders className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>طريقة الحساب:</span>
              </label>
              <select
                value={calcMethod}
                onChange={(e) => onSelectCalcMethod(e.target.value)}
                className="w-full min-w-0 max-w-full text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 truncate"
              >
                {CALCULATION_METHODS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Prayers List Cards with Assigned Muezzin Indicator */}
          <div className="space-y-2.5">
            {prayers.map((p) => {
              const isPrayerWithAdhan = p.key !== 'sunrise';
              const assignedMuezzin = isPrayerWithAdhan
                ? getMuezzinForPrayer(p.key as keyof PrayerMuezzinSettings)
                : null;
              const mode = isPrayerWithAdhan
                ? getPrayerAlertMode(p.key as keyof PrayerAdhanModeSettings)
                : null;
              const isPlaying = playingPrayerKey === p.key;

              return (
                <div
                  key={p.key}
                  className={`flex items-center justify-between gap-2 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border transition-all shadow-sm ${
                    isPlaying
                      ? 'border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/30'
                      : 'border-slate-100 dark:border-slate-800 hover:border-emerald-200 dark:hover:border-emerald-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                    <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-xl flex items-center justify-center shrink-0">
                      {p.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {p.label}
                        </h4>
                        {mode === 'silent' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 font-bold">
                            تنبيه صامت
                          </span>
                        )}
                        {mode === 'off' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 font-bold">
                            معطّل
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                        <span>{p.desc}</span>
                        {assignedMuezzin && (
                          <>
                            <span>·</span>
                            <span className="text-amber-600 dark:text-amber-400 font-medium truncate max-w-full">
                              المؤذن: {assignedMuezzin.name}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <div className="flex items-center gap-2 sm:gap-3">
                      <span className="text-sm sm:text-lg font-bold text-emerald-700 dark:text-emerald-300 tabular-nums whitespace-nowrap">
                        {formatPrayerTime(p.time, timeFormat)}
                      </span>
                      {isPrayerWithAdhan && (
                        <button
                          onClick={() =>
                            handlePlayAdhan(p.key as keyof PrayerMuezzinSettings)
                          }
                          title={
                            isPlaying
                              ? 'إيقاف الأذان'
                              : `استماع لأذان ${p.label} بصوت ${assignedMuezzin?.name}`
                          }
                          className={`p-2 sm:p-2.5 rounded-xl transition-all shrink-0 ${
                            isPlaying
                              ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600 hover:bg-emerald-50'
                          }`}
                        >
                          {isPlaying ? (
                            <Square className="w-4 h-4 fill-current" />
                          ) : (
                            <Volume2 className="w-4 h-4" />
                          )}
                        </button>
                      )}
                    </div>

                    {isPrayerWithAdhan && (
                      <div className="flex items-center gap-1">
                        {(() => {
                          const pStatus = jannahPrayers[p.key as JannahPrayerKey] || 'pending';
                          return (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleMarkJannahPrayer(p.key as JannahPrayerKey, 'prayed')
                                }
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-colors flex items-center gap-1 ${
                                  pStatus === 'prayed'
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800'
                                }`}
                              >
                                <Check className="w-3 h-3" />
                                <span>{pStatus === 'prayed' ? 'صليت ✓' : 'صليت'}</span>
                              </button>
                              {pStatus !== 'prayed' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleMarkJannahPrayer(p.key as JannahPrayerKey, 'missed')
                                  }
                                  className="px-2 py-1 rounded-lg text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-amber-700"
                                >
                                  فاتتني
                                </button>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {jannahToast && (
            <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] bg-emerald-700 text-white px-4 py-2.5 rounded-2xl shadow-xl text-xs sm:text-sm font-extrabold border border-amber-300 text-center">
              {jannahToast}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Offline Adhan Library + Individual Muezzin & Adhan Mode Selection */}
      {activeTab === 'adhan' && (
        <div className="space-y-4">
          {/* Offline Adhan Downloads Manager Card */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-emerald-500/35 dark:border-emerald-700/40 shadow-sm space-y-3.5">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div className="min-w-0 flex-1">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 font-cairo flex items-center gap-2">
                  <WifiOff className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>تنزيل أصوات الأذان للعمل بدون إنترنت</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  احفظ صوت المؤذن على جهازك ليؤذن التطبيق تلقائياً وعند الاختبار حتى بدون اتصال بالإنترنت (تم تنزيل {toArabicDigits(Object.keys(offlineAdhans).length)} من {toArabicDigits(MUEZZINS.length)})
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleDownloadAllMuezzins()}
                disabled={Object.keys(offlineAdhans).length >= MUEZZINS.length && !isDownloadingAllAdhan}
                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 shadow-sm transition-all ${
                  isDownloadingAllAdhan
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : Object.keys(offlineAdhans).length >= MUEZZINS.length
                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 cursor-default'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                {isDownloadingAllAdhan ? (
                  <>
                    <X className="w-3.5 h-3.5 shrink-0" />
                    <span>إيقاف التنزيل</span>
                  </>
                ) : Object.keys(offlineAdhans).length >= MUEZZINS.length ? (
                  <>
                    <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>كل الأصوات محمّلة ✓</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>تنزيل جميع الأصوات</span>
                  </>
                )}
              </button>
            </div>

            {adhanDownloadError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{adhanDownloadError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {MUEZZINS.map((m) => {
                const offlineMeta = offlineAdhans[m.id];
                const progressPct = downloadingMuezzins[m.id];
                const isDownloading = typeof progressPct === 'number';
                const isPreviewPlaying = playingPrayerKey === `preview_${m.id}`;

                return (
                  <div
                    key={m.id}
                    className={`p-3 rounded-2xl border transition-all flex flex-col justify-between gap-2.5 ${
                      offlineMeta
                        ? 'bg-emerald-50/55 dark:bg-emerald-950/25 border-emerald-300/70 dark:border-emerald-700/50'
                        : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200/80 dark:border-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-extrabold text-slate-900 dark:text-slate-100 truncate">
                          {m.name}
                        </span>
                        {offlineMeta && (
                          <span className="px-1.5 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold shrink-0 flex items-center gap-0.5">
                            <Check className="w-3 h-3" />
                            <span>بدون نت · {formatBytesArabic(offlineMeta.sizeBytes)}</span>
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {m.location}
                      </p>
                    </div>

                    {isDownloading && (
                      <div className="space-y-1">
                        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 transition-all duration-200"
                            style={{ width: `${Math.max(6, progressPct)}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 block">
                          جارٍ التنزيل ({toArabicDigits(progressPct)}٪)...
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handlePreviewMuezzin(m.id)}
                        className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 transition-colors ${
                          isPreviewPlaying
                            ? 'bg-rose-600 text-white'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-400'
                        }`}
                      >
                        {isPreviewPlaying ? (
                          <>
                            <Square className="w-3 h-3 fill-current" />
                            <span>إيقاف</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3 h-3" />
                            <span>استماع</span>
                          </>
                        )}
                      </button>

                      <div className="flex items-center gap-1">
                        {offlineMeta ? (
                          <button
                            type="button"
                            onClick={() => void handleDeleteMuezzinOffline(m.id)}
                            title="حذف الصوت المحفوظ"
                            className="px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 hover:bg-rose-100 text-[11px] font-bold flex items-center gap-1 transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>حذف</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isDownloading}
                            onClick={() => void handleDownloadMuezzin(m.id)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-[11px] font-bold flex items-center gap-1 shadow-xs transition-colors"
                          >
                            {isDownloading ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Download className="w-3 h-3" />
                            )}
                            <span>{isDownloading ? 'جارٍ الحفظ' : 'تنزيل'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo flex items-center gap-2">
                  <Mic className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>إعدادات الأذان وأصوات المؤذنين</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  حدد لكل صلاة وضع التنبيه (أذان كامل / تنبيه بدون صوت / إيقاف) واختر صوت المؤذن المفضل
                </p>
              </div>

              {playingPrayerKey && (
                <button
                  onClick={handleStopAllAdhan}
                  className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 text-xs font-bold hover:bg-rose-100 flex items-center gap-1 shrink-0"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>إيقاف الصوت</span>
                </button>
              )}
            </div>

            {/* Apply unified Muezzin to all 5 prayers */}
            {onApplyMuezzinToAll && (
              <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/40 space-y-1.5">
                <label className="text-xs font-bold text-emerald-900 dark:text-emerald-200 block">
                  تعيين مؤذن موحّد لجميع الصلوات الخمس (اختياري):
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) {
                      onApplyMuezzinToAll(e.target.value);
                      e.target.value = '';
                    }
                  }}
                  className="w-full min-w-0 max-w-full text-xs font-semibold bg-white dark:bg-slate-900 border border-emerald-300/70 dark:border-emerald-700 rounded-xl p-2.5 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">— اختر شيخاً لتطبيقه على كل الصلوات —</option>
                  {MUEZZINS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} — {m.location}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Prayer Muezzin & Alert Mode Customizers */}
            <div className="space-y-3 pt-2">
              {(['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).map((key) => {
                const item = prayers.find((p) => p.key === key)!;
                const currentMuezzinId = prayerMuezzins[key];
                const activeMuezzin =
                  MUEZZINS.find((m) => m.id === currentMuezzinId) || MUEZZINS[0];
                const alertMode = getPrayerAlertMode(key);
                const isPlaying = playingPrayerKey === key;

                return (
                  <div
                    key={key}
                    className={`p-3.5 sm:p-4 rounded-2xl border transition-all space-y-3 ${
                      isPlaying
                        ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/30'
                        : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
                    }`}
                  >
                    {/* Header: Prayer Name + Time */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-xl shrink-0">{item.icon}</span>
                        <div className="min-w-0">
                          <span className="text-sm font-bold text-slate-900 dark:text-slate-100 block">
                            {item.label}
                          </span>
                          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                            الساعة {formatPrayerTime(item.time, timeFormat)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 3-State Mode Selector: Full Adhan / Silent / Off */}
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleModeChange(key, 'full')}
                        className={`min-w-0 py-2 px-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 border transition-all ${
                          alertMode === 'full'
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <Volume2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">أذان كامل</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleModeChange(key, 'silent')}
                        className={`min-w-0 py-2 px-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 border transition-all ${
                          alertMode === 'silent'
                            ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <VolumeX className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">بدون صوت</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleModeChange(key, 'off')}
                        className={`min-w-0 py-2 px-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 border transition-all ${
                          alertMode === 'off'
                            ? 'bg-slate-700 text-white border-slate-700 shadow-sm'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <BellOff className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">إيقاف</span>
                      </button>
                    </div>

                    {/* Muezzin Selector Dropdown & Preview */}
                    <div className="space-y-1.5 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
                        اختر الشيخ المؤذن لـ ({item.label}):
                      </label>

                      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                        <select
                          value={currentMuezzinId}
                          onChange={(e) =>
                            onUpdatePrayerMuezzin(key, e.target.value)
                          }
                          className="w-full min-w-0 max-w-full sm:flex-1 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm truncate"
                        >
                          {MUEZZINS.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} — {m.location}
                            </option>
                          ))}
                        </select>

                        {/* Test Button */}
                        <button
                          type="button"
                          onClick={() => handlePlayAdhan(key)}
                          className={`w-full sm:w-auto justify-center px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm shrink-0 ${
                            isPlaying
                              ? 'bg-rose-600 hover:bg-rose-700 text-white'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          {isPlaying ? (
                            <>
                              <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                              <span>إيقاف</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="w-3.5 h-3.5 shrink-0" />
                              <span>استماع للأذان</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Sheikh Note and Offline Status */}
                      <div className="flex items-center justify-between gap-2 flex-wrap bg-amber-50 dark:bg-amber-950/40 p-2 rounded-xl border border-amber-200/50 dark:border-amber-900/40">
                        <p className="text-[11px] text-amber-700 dark:text-amber-300 flex-1 min-w-0">
                          {activeMuezzin.previewNote}
                        </p>
                        {offlineAdhans[activeMuezzin.id] ? (
                          <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/70 px-2 py-0.5 rounded-lg shrink-0">
                            يعمل بدون نت ✓
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleDownloadMuezzin(activeMuezzin.id)}
                            disabled={typeof downloadingMuezzins[activeMuezzin.id] === 'number'}
                            className="text-[10px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 px-2 py-1 rounded-lg flex items-center gap-1 shrink-0"
                          >
                            <Download className="w-3 h-3" />
                            <span>
                              {typeof downloadingMuezzins[activeMuezzin.id] === 'number'
                                ? `${toArabicDigits(downloadingMuezzins[activeMuezzin.id])}٪`
                                : 'حفظ بدون نت'}
                            </span>
                          </button>
                        )}
                      </div>

                      {/* Pre-Prayer Alert Toggle */}
                      {onTogglePrePrayerAlert && prePrayerAlerts && (
                        <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-slate-200/60 dark:border-slate-800 text-xs">
                          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 min-w-0 flex-1">
                            <BellRing
                              className={`w-3.5 h-3.5 shrink-0 ${
                                prePrayerAlerts[key]
                                  ? 'text-amber-500'
                                  : 'text-slate-400'
                              }`}
                            />
                            <span>
                              تنبيه قبل الأذان بـ {toArabicDigits(prePrayerAlerts.minutesBefore)} دقيقة (إشعار نظام)
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onTogglePrePrayerAlert(key)}
                            className={`px-3 py-1 rounded-lg font-bold text-[11px] transition-colors shrink-0 ${
                              prePrayerAlerts[key]
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                                : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-400'
                            }`}
                          >
                            {prePrayerAlerts[key] ? 'مفعّل ✓' : 'معطّل'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Prayer & Wudu Guide */}
      {activeTab === 'guide' && (
        <div className="space-y-4">
          {/* Wudu Guide */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-3">
            <h3 className="text-base font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
              <span>كيفية الوضوء الصحيح خطوة بخطوة</span>
            </h3>
            <ol className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 space-y-2 list-decimal list-inside leading-relaxed">
              <li><strong>النية والتسمية:</strong> استحضار النية في القلب والقول: «بسم الله».</li>
              <li><strong>غسل الكفين:</strong> غسل الكفين ثلاث مرات وتخليل الأصابع.</li>
              <li><strong>المضمضة والاستنشاق:</strong> المضمضة والاستنشاق ثلاث مرات بيمينك واستنثار بشمالك.</li>
              <li><strong>غسل الوجه:</strong> غسل كامل الوجه من منابت شعر الرأس إلى أسفل الذقن، ومن الأذن إلى الأذن.</li>
              <li><strong>غسل اليدين للمرفقين:</strong> البدء باليد اليمنى ثم اليسرى ثلاث مرات متضمنة المرفق.</li>
              <li><strong>مسح الرأس والأذنين:</strong> مسح الرأس من الأمام إلى الخلف ثم العودة، ومسح الأذنين ظاهراً وباطناً.</li>
              <li><strong>غسل القدمين للكعبين:</strong> البدء بالرجل اليمنى ثم اليسرى وتخليل أصابع القدمين.</li>
            </ol>
          </div>

          {/* Common Mistakes */}
          <div className="bg-amber-50/70 dark:bg-amber-950/20 rounded-3xl p-5 border border-amber-200/60 dark:border-amber-900/40 text-xs sm:text-sm text-slate-800 dark:text-slate-200 space-y-2">
            <h3 className="text-sm font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-amber-600" />
              <span>أخطاء شائعة في الصلاة تجنب الوقوع فيها</span>
            </h3>
            <ul className="list-disc list-inside space-y-1 text-slate-700 dark:text-slate-300 text-xs leading-relaxed">
              <li>العجلة ونقر الصلاة دون استقرار وطمأنينة في الركوع والسجود.</li>
              <li>مسابقة الإمام في الركوع أو السجود في صلاة الجماعة.</li>
              <li>عدم تمكين الأعضاء السبعة من الأرض في السجود (الجبهة والأنف، الكفان، الركبتان، أطراف القدمين).</li>
              <li>الالتفات بالبصر أو الحركة الزائدة بدون حاجة.</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
