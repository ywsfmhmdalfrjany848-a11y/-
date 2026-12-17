import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Volume2,
  VolumeX,
  Repeat,
  Headphones,
  Search,
  CheckCircle,
  AlertCircle,
  Download,
  Trash2,
  WifiOff,
  BookOpen,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
  Check,
} from 'lucide-react';
import { ALL_SURAHS, DETAILED_SURAHS, RECITERS } from '../data/islamicData';
import {
  getCompleteQuranSurahs,
  getSurahMuyassarTafsir,
  JUZ_INDEX,
  MushafSurah,
  normalizeArabicForSearch,
  QURAN_SURAHS,
} from '../data/quranService';
import { toArabicDigits } from '../utils/prayerTimes';
import { Reciter } from '../types';
import {
  buildQuranOfflineKey,
  deleteOfflineAudio,
  downloadAudioOffline,
  getOfflineAudioObjectUrl,
  getOfflineReciterStatsMap,
  OFFLINE_AUDIO_EVENT,
  ReciterOfflineSummary,
} from '../utils/offlineAudio';

interface AudioRecitationsViewProps {
  currentReciterId: string;
  onSelectReciter: (id: string) => void;
  initialSurahNumber?: number | null;
}

type RecitationSubTab = 'mushaf' | 'downloads';

export const AudioRecitationsView: React.FC<AudioRecitationsViewProps> = ({
  currentReciterId,
  onSelectReciter,
  initialSurahNumber = null,
}) => {
  const [selectedSurahNumber, setSelectedSurahNumber] = useState<number>(
    initialSurahNumber && initialSurahNumber >= 1 && initialSurahNumber <= 114
      ? initialSurahNumber
      : 1
  );
  const [activeSubTab, setActiveSubTab] = useState<RecitationSubTab>('mushaf');

  // Audio playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isOfflineSource, setIsOfflineSource] = useState<boolean>(false);
  const [resolvedAudioSrc, setResolvedAudioSrc] = useState<string | undefined>(undefined);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isRepeat, setIsRepeat] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  // Reciters & Surahs search / filters
  const [surahSearch, setSurahSearch] = useState<string>('');
  const [reciterSearch, setReciterSearch] = useState<string>('');
  const [reciterFilter, setReciterFilter] = useState<'all' | 'downloaded'>('all');
  const [surahFilter, setSurahFilter] = useState<'all' | 'downloaded'>('all');

  // Offline audio stats & download state
  const [reciterStats, setReciterStats] = useState<Record<string, ReciterOfflineSummary>>({});
  const [activeDownloads, setActiveDownloads] = useState<Record<string, number>>({});
  const [downloadNotice, setDownloadNotice] = useState<{ ok: boolean; text: string } | null>(null);

  // Complete Mushaf reader state
  const [mushafSurahs, setMushafSurahs] = useState<MushafSurah[]>(QURAN_SURAHS);
  const [mushafFontSize, setMushafFontSize] = useState<
    'text-lg sm:text-xl' | 'text-xl sm:text-2xl' | 'text-2xl sm:text-3xl' | 'text-3xl sm:text-4xl'
  >('text-xl sm:text-2xl');
  const [selectedAyahNumber, setSelectedAyahNumber] = useState<number | null>(null);
  const [surahTafsirMap, setSurahTafsirMap] = useState<Record<number, string>>({});
  const [isTafsirLoading, setIsTafsirLoading] = useState<boolean>(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const shouldAutoPlayRef = useRef<boolean>(false);

  useEffect(() => {
    if (initialSurahNumber && initialSurahNumber >= 1 && initialSurahNumber <= 114) {
      setSelectedSurahNumber(initialSurahNumber);
    }
  }, [initialSurahNumber]);

  // Load complete Mushaf (114 surahs / 6,236 ayahs)
  useEffect(() => {
    getCompleteQuranSurahs().then((data) => {
      if (data && data.length === 114) {
        setMushafSurahs(data);
      }
    });
  }, []);

  const refreshOfflineStats = useCallback(async () => {
    const stats = await getOfflineReciterStatsMap();
    setReciterStats(stats);
  }, []);

  useEffect(() => {
    void refreshOfflineStats();
    const handler = () => {
      void refreshOfflineStats();
    };
    window.addEventListener(OFFLINE_AUDIO_EVENT, handler);
    return () => {
      window.removeEventListener(OFFLINE_AUDIO_EVENT, handler);
    };
  }, [refreshOfflineStats]);

  // Load Tafsir Muyassar for active Mushaf surah
  useEffect(() => {
    let cancelled = false;
    setIsTafsirLoading(true);
    setSelectedAyahNumber(null);
    getSurahMuyassarTafsir(selectedSurahNumber)
      .then((map) => {
        if (!cancelled) setSurahTafsirMap(map);
      })
      .finally(() => {
        if (!cancelled) setIsTafsirLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSurahNumber]);

  const activeReciter: Reciter =
    RECITERS.find((r) => r.id === currentReciterId) || RECITERS[0];
  const activeSurah =
    ALL_SURAHS.find((s) => s.number === selectedSurahNumber) || ALL_SURAHS[0];

  const activeMushafSurah = useMemo(
    () => mushafSurahs.find((s) => s.number === selectedSurahNumber) || mushafSurahs[0],
    [mushafSurahs, selectedSurahNumber]
  );

  const activeReciterOffline = reciterStats[activeReciter.id] || {
    count: 0,
    totalBytes: 0,
    surahs: [],
  };
  const downloadedSurahsSet = useMemo(
    () => new Set<number>(activeReciterOffline.surahs),
    [activeReciterOffline.surahs]
  );

  const paddedSurah = selectedSurahNumber.toString().padStart(3, '0');
  const remoteAudioUrl = `${activeReciter.serverUrl}/${paddedSurah}.mp3`;
  const isCurrentSurahOffline = downloadedSurahsSet.has(selectedSurahNumber);

  const isPlayingRef = useRef<boolean>(false);
  isPlayingRef.current = isPlaying;
  const loadedOfflineKeyRef = useRef<string | null>(null);

  // Resolve offline Blob URL first whenever Surah or Reciter changes
  useEffect(() => {
    let cancelled = false;
    const key = buildQuranOfflineKey(activeReciter.id, selectedSurahNumber);

    const revokePreviousUrl = () => {
      if (activeObjectUrlRef.current) {
        try {
          URL.revokeObjectURL(activeObjectUrlRef.current);
        } catch {
          // Ignore
        }
        activeObjectUrlRef.current = null;
      }
    };

    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setAudioError(null);
    loadedOfflineKeyRef.current = null;

    void (async () => {
      const offlineResult = await getOfflineAudioObjectUrl(key);
      if (cancelled) {
        if (offlineResult) URL.revokeObjectURL(offlineResult.objectUrl);
        return;
      }

      revokePreviousUrl();
      if (offlineResult) {
        activeObjectUrlRef.current = offlineResult.objectUrl;
        loadedOfflineKeyRef.current = key;
        setIsOfflineSource(true);
        setResolvedAudioSrc(offlineResult.objectUrl);
      } else {
        setIsOfflineSource(false);
        setResolvedAudioSrc(remoteAudioUrl);
      }
    })();

    return () => {
      cancelled = true;
      revokePreviousUrl();
    };
  }, [activeReciter.id, selectedSurahNumber, remoteAudioUrl]);

  // If the user downloads the currently viewed surah while idle (paused at 0s), seamlessly switch it to offline Blob URL
  useEffect(() => {
    const key = buildQuranOfflineKey(activeReciter.id, selectedSurahNumber);
    if (!isCurrentSurahOffline || loadedOfflineKeyRef.current === key) return;
    if (isPlayingRef.current || (audioRef.current && audioRef.current.currentTime > 0)) return;

    let cancelled = false;
    void (async () => {
      const offlineResult = await getOfflineAudioObjectUrl(key);
      if (cancelled || !offlineResult) {
        if (offlineResult) URL.revokeObjectURL(offlineResult.objectUrl);
        return;
      }
      if (activeObjectUrlRef.current) {
        try {
          URL.revokeObjectURL(activeObjectUrlRef.current);
        } catch {
          // Ignore
        }
      }
      activeObjectUrlRef.current = offlineResult.objectUrl;
      loadedOfflineKeyRef.current = key;
      setIsOfflineSource(true);
      setResolvedAudioSrc(offlineResult.objectUrl);
    })();

    return () => {
      cancelled = true;
    };
  }, [isCurrentSurahOffline, activeReciter.id, selectedSurahNumber]);

  // Trigger audio load/autoplay when resolvedAudioSrc updates
  useEffect(() => {
    if (!resolvedAudioSrc || !audioRef.current) return;
    audioRef.current.load();
    if (shouldAutoPlayRef.current) {
      shouldAutoPlayRef.current = false;
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  }, [resolvedAudioSrc]);

  const showNotice = useCallback((ok: boolean, text: string) => {
    setDownloadNotice({ ok, text });
    setTimeout(() => {
      setDownloadNotice((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const togglePlay = () => {
    if (!audioRef.current || !resolvedAudioSrc) return;
    setAudioError(null);
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          setIsPlaying(false);
          setAudioError(
            isOfflineSource
              ? 'تعذر تشغيل الملف المحفوظ لهذه السورة.'
              : 'تعذر تشغيل التلاوة حالياً. يرجى التحقق من الإنترنت أو تنزيل السورة مسبقاً.'
          );
        });
    }
  };

  const handleSelectSurahAndPlay = (surahNum: number, autoPlay: boolean = false) => {
    shouldAutoPlayRef.current = autoPlay;
    setSelectedSurahNumber(surahNum);
  };

  const handleNextSurah = () => {
    shouldAutoPlayRef.current = isPlaying;
    setSelectedSurahNumber((prev) => (prev < 114 ? prev + 1 : 1));
  };

  const handlePrevSurah = () => {
    shouldAutoPlayRef.current = isPlaying;
    setSelectedSurahNumber((prev) => (prev > 1 ? prev - 1 : 114));
  };

  const formatSec = (seconds: number) => {
    if (isNaN(seconds)) return '00:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleDownloadSingleSurah = async (
    reciter: Reciter,
    surahNumber: number,
    signal?: AbortSignal
  ) => {
    const key = buildQuranOfflineKey(reciter.id, surahNumber);
    const padded = surahNumber.toString().padStart(3, '0');
    const url = `${reciter.serverUrl}/${padded}.mp3`;

    setActiveDownloads((prev) => ({ ...prev, [key]: 1 }));
    try {
      await downloadAudioOffline({
        key,
        category: 'quran',
        url,
        reciterId: reciter.id,
        surahNumber,
        signal,
        onProgress: (pct) => {
          setActiveDownloads((prev) => ({ ...prev, [key]: pct }));
        },
      });
      await refreshOfflineStats();
      return true;
    } catch (err) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        showNotice(false, `تعذر تحميل سورة رقم ${toArabicDigits(surahNumber)} بصوت ${reciter.name}.`);
      }
      return false;
    } finally {
      setActiveDownloads((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleDeleteSingleSurah = async (reciterId: string, surahNumber: number) => {
    await deleteOfflineAudio(buildQuranOfflineKey(reciterId, surahNumber));
    await refreshOfflineStats();
  };

  const filteredReciters = useMemo(() => {
    const q = normalizeArabicForSearch(reciterSearch);
    return RECITERS.filter((r) => {
      if (reciterFilter === 'downloaded' && !(reciterStats[r.id]?.count > 0)) {
        return false;
      }
      if (!q) return true;
      return (
        normalizeArabicForSearch(r.name).includes(q) ||
        normalizeArabicForSearch(r.subname).includes(q)
      );
    });
  }, [reciterSearch, reciterFilter, reciterStats]);

  const filteredSurahs = useMemo(() => {
    const q = normalizeArabicForSearch(surahSearch);
    return ALL_SURAHS.filter((s) => {
      if (surahFilter === 'downloaded' && !downloadedSurahsSet.has(s.number)) {
        return false;
      }
      if (!q) return true;
      return (
        normalizeArabicForSearch(s.name).includes(q) ||
        s.number.toString().includes(surahSearch.trim())
      );
    });
  }, [surahSearch, surahFilter, downloadedSurahsSet]);

  const activeSurahAyahs = activeMushafSurah?.ayahs || [];
  const selectedAyahObj = useMemo(
    () =>
      selectedAyahNumber
        ? activeSurahAyahs.find((a) => a.numberInSurah === selectedAyahNumber) || null
        : null,
    [selectedAyahNumber, activeSurahAyahs]
  );

  const selectedAyahTafsir = useMemo(() => {
    if (!selectedAyahObj) return '';
    if (surahTafsirMap[selectedAyahObj.numberInSurah]) {
      return surahTafsirMap[selectedAyahObj.numberInSurah];
    }
    const localDetailed = DETAILED_SURAHS[selectedSurahNumber]?.ayahs.find(
      (a) => a.number === selectedAyahObj.numberInSurah
    );
    if (localDetailed?.tafsir) return localDetailed.tafsir;
    return 'جاري تحميل التفسير الميسر لهذه الآية عند توفر الاتصال، أو يمكنك مواصلة التلاوة والتدبر.';
  }, [selectedAyahObj, surahTafsirMap, selectedSurahNumber]);

  const currentDownloadKey = buildQuranOfflineKey(activeReciter.id, selectedSurahNumber);
  const currentDownloadPct = activeDownloads[currentDownloadKey];
  const isCurrentSurahDownloading = typeof currentDownloadPct === 'number';

  const handleZoomIn = () => {
    if (mushafFontSize === 'text-lg sm:text-xl') setMushafFontSize('text-xl sm:text-2xl');
    else if (mushafFontSize === 'text-xl sm:text-2xl') setMushafFontSize('text-2xl sm:text-3xl');
    else if (mushafFontSize === 'text-2xl sm:text-3xl') setMushafFontSize('text-3xl sm:text-4xl');
  };

  const handleZoomOut = () => {
    if (mushafFontSize === 'text-3xl sm:text-4xl') setMushafFontSize('text-2xl sm:text-3xl');
    else if (mushafFontSize === 'text-2xl sm:text-3xl') setMushafFontSize('text-xl sm:text-2xl');
    else if (mushafFontSize === 'text-xl sm:text-2xl') setMushafFontSize('text-lg sm:text-xl');
  };

  return (
    <div className="space-y-5 pb-28">
      {/* Hidden Audio Element */}
      <audio
        ref={audioRef}
        src={resolvedAudioSrc || undefined}
        onTimeUpdate={() => {
          if (audioRef.current) setCurrentTime(audioRef.current.currentTime);
        }}
        onLoadedMetadata={() => {
          if (audioRef.current) setDuration(audioRef.current.duration);
        }}
        onError={() => {
          setIsPlaying(false);
          if (resolvedAudioSrc) {
            setAudioError(
              isOfflineSource
                ? 'تعذر تشغيل الملف المحفوظ.'
                : 'تعذر تحميل التلاوة الصوتية. تأكد من الاتصال بالإنترنت أو حمّل السورة مسبقاً.'
            );
          }
        }}
        onEnded={() => {
          if (isRepeat) {
            audioRef.current?.play().catch(() => {});
          } else {
            shouldAutoPlayRef.current = true;
            setSelectedSurahNumber((prev) => (prev < 114 ? prev + 1 : 1));
          }
        }}
        muted={isMuted}
      />

      {audioError && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{audioError}</span>
        </div>
      )}

      {downloadNotice && (
        <div
          className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-center text-center gap-2 ${
            downloadNotice.ok
              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          {downloadNotice.ok ? (
            <CheckCircle className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{downloadNotice.text}</span>
        </div>
      )}

      {/* Audio Reciter Showcase Player Header */}
      <div className="bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900 rounded-3xl p-5 sm:p-6 text-white shadow-xl relative overflow-hidden">
        <div className="absolute inset-0 bg-islamic-pattern opacity-10 pointer-events-none" />
        <div className="relative z-10 flex flex-col items-center text-center">
          <div className="flex items-center gap-2 mb-2 flex-wrap justify-center">
            <span className="text-[11px] bg-white/10 border border-white/15 text-amber-300 px-3 py-1 rounded-full font-bold tracking-wider flex items-center gap-1.5">
              <Headphones className="w-3.5 h-3.5" />
              <span>التلاوات والمصحف الكامل</span>
            </span>
            {isOfflineSource && (
              <span className="text-[11px] bg-emerald-500/25 border border-emerald-300/40 text-emerald-200 px-2.5 py-1 rounded-full font-bold flex items-center gap-1">
                <WifiOff className="w-3 h-3" />
                <span>يعمل بدون إنترنت ✓</span>
              </span>
            )}
          </div>

          <h2 className="text-2xl font-bold font-cairo mt-0.5">
            سورة {activeSurah.name}
          </h2>
          <p className="text-xs text-emerald-200/85 mt-0.5">
            بصوت القارئ: {activeReciter.name}
          </p>

          {/* Progress Slider */}
          <div className="w-full max-w-sm mt-4 space-y-1">
            <input
              type="range"
              min="0"
              max={duration || 100}
              value={currentTime}
              onChange={(e) => {
                const target = Number(e.target.value);
                if (audioRef.current) audioRef.current.currentTime = target;
                setCurrentTime(target);
              }}
              className="w-full accent-amber-400 h-1.5 bg-emerald-950 rounded-lg cursor-pointer"
            />
            <div className="flex items-center justify-between text-[11px] text-emerald-200/70 font-mono">
              <span>{formatSec(currentTime)}</span>
              <span>{formatSec(duration)}</span>
            </div>
          </div>

          {/* Player Controls + Active Surah Offline Download Button */}
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 mt-3">
            <button
              onClick={() => setIsRepeat(!isRepeat)}
              title={isRepeat ? 'إلغاء التكرار' : 'تكرار السورة'}
              className={`p-2 rounded-full transition-colors ${
                isRepeat ? 'text-amber-400 bg-white/10' : 'text-white/60 hover:text-white'
              }`}
            >
              <Repeat className="w-4 h-4" />
            </button>

            <button
              onClick={handlePrevSurah}
              className="p-3 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors"
              title="السورة السابقة"
            >
              <SkipForward className="w-5 h-5" />
            </button>

            <button
              onClick={togglePlay}
              className="w-14 h-14 rounded-full bg-gradient-to-tr from-amber-400 to-amber-500 text-slate-950 font-bold flex items-center justify-center shadow-lg shadow-amber-500/30 hover:scale-105 active:scale-95 transition-all"
            >
              {isPlaying ? (
                <Pause className="w-6 h-6 fill-current" />
              ) : (
                <Play className="w-6 h-6 fill-current mr-0.5" />
              )}
            </button>

            <button
              onClick={handleNextSurah}
              className="p-3 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors"
              title="السورة التالية"
            >
              <SkipBack className="w-5 h-5" />
            </button>

            <button
              onClick={() => setIsMuted(!isMuted)}
              title={isMuted ? 'إلغاء الكتم' : 'كتم الصوت'}
              className="p-2 rounded-full text-white/60 hover:text-white transition-colors"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          {/* Active Surah Quick Offline Action */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {isCurrentSurahOffline ? (
              <div className="flex items-center gap-1.5 bg-emerald-500/20 border border-emerald-400/40 px-3 py-1.5 rounded-xl text-[11px] font-bold text-emerald-100">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-300" />
                <span>السورة محفوظة بدون إنترنت</span>
                <button
                  type="button"
                  onClick={() => void handleDeleteSingleSurah(activeReciter.id, selectedSurahNumber)}
                  title="حذف تنزيل هذه السورة"
                  className="mr-1 p-1 rounded-lg hover:bg-rose-500/30 text-rose-200 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isCurrentSurahDownloading}
                onClick={() => void handleDownloadSingleSurah(activeReciter, selectedSurahNumber)}
                className="px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-amber-300/40 text-amber-200 text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-70"
              >
                {isCurrentSurahDownloading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>جارٍ حفظ السورة ({toArabicDigits(currentDownloadPct)}٪)...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>تحميل سورة {activeSurah.name} بدون نت</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Primary Two-View Switcher: Complete Mushaf OR Reciters & Offline Downloads */}
      <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-2xl">
        <button
          type="button"
          onClick={() => setActiveSubTab('mushaf')}
          className={`py-2.5 px-2 text-xs font-extrabold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
            activeSubTab === 'mushaf'
              ? 'bg-white dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>المصحف الكامل (١١٤ سورة)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('downloads')}
          className={`py-2.5 px-2 text-xs font-extrabold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
            activeSubTab === 'downloads'
              ? 'bg-white dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>القراء والسور والتحميل ({toArabicDigits(RECITERS.length)})</span>
        </button>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: COMPLETE EMBEDDED MUSHAF INSIDE RECITATIONS                    */}
      {/* ===================================================================== */}
      {activeSubTab === 'mushaf' && (
        <div className="space-y-4">
          {/* Quick Surah, Juz, Reciter & Zoom Controls Bar */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 sm:p-4 border border-slate-100 dark:border-slate-800 shadow-sm space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {/* Quick Surah Picker */}
              <select
                value={selectedSurahNumber}
                onChange={(e) => handleSelectSurahAndPlay(Number(e.target.value), isPlaying)}
                aria-label="اختر السورة من المصحف"
                className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {ALL_SURAHS.map((s) => (
                  <option key={s.number} value={s.number}>
                    {toArabicDigits(s.number)}. سورة {s.name} ({toArabicDigits(s.numberOfAyahs)} آية)
                  </option>
                ))}
              </select>

              {/* Quick Juz Picker */}
              <select
                value={activeMushafSurah?.startJuz || 1}
                onChange={(e) => {
                  const targetJuz = JUZ_INDEX.find((j) => j.juz === Number(e.target.value));
                  if (targetJuz) {
                    handleSelectSurahAndPlay(targetJuz.startSurahNumber, isPlaying);
                  }
                }}
                aria-label="الانتقال إلى الجزء"
                className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {JUZ_INDEX.map((j) => (
                  <option key={j.juz} value={j.juz}>
                    الجزء {toArabicDigits(j.juz)} — سورة {j.startSurahName}
                  </option>
                ))}
              </select>

              {/* Quick Reciter Picker inside Mushaf */}
              <select
                value={activeReciter.id}
                onChange={(e) => onSelectReciter(e.target.value)}
                aria-label="اختر القارئ"
                className="w-full text-xs font-bold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {RECITERS.map((r) => {
                  const count = reciterStats[r.id]?.count || 0;
                  return (
                    <option key={r.id} value={r.id}>
                      القارئ: {r.name} {count > 0 ? `(${toArabicDigits(count)}/١١٤ بدون نت)` : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <span>المصحف الشريف كاملاً · ٦٠٤ صفحة</span>
                <span>·</span>
                <span className="text-emerald-700 dark:text-emerald-400">
                  اضغط على أي آية لقراءة التفسير الميسر
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  title="تصغير خط المصحف"
                  className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  title="تكبير خط المصحف"
                  className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Complete Framed Mushaf Page Container */}
          <div className="bg-[#fdf8ec] dark:bg-[#11192c] rounded-3xl border-2 border-amber-500/45 dark:border-amber-500/25 ring-1 ring-inset ring-amber-700/15 dark:ring-amber-400/10 shadow-md overflow-hidden">
            {/* Ornamental Surah Plate Header */}
            <div className="mx-3 sm:mx-6 mt-4 sm:mt-6 rounded-2xl bg-gradient-to-b from-emerald-900 via-emerald-800 to-teal-900 text-white py-4 px-4 text-center relative overflow-hidden border border-amber-400/50 shadow-sm">
              <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
              <div className="relative z-10 space-y-1">
                <div className="text-[11px] sm:text-xs text-amber-200/95 font-semibold">
                  {activeMushafSurah?.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} ·{' '}
                  {toArabicDigits(activeMushafSurah?.numberOfAyahs || activeSurah.numberOfAyahs)} آية · الجزء{' '}
                  {toArabicDigits(activeMushafSurah?.startJuz || 1)} · ص{' '}
                  {toArabicDigits(activeMushafSurah?.startPage || activeSurah.startPage)}
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold font-quran text-amber-300">
                  سورة {activeSurah.name}
                </h2>
              </div>
            </div>

            {/* Basmala (for all Surahs except Al-Fatiha & At-Tawbah) */}
            {selectedSurahNumber !== 1 && selectedSurahNumber !== 9 && (
              <div className="text-center pt-5 pb-1 px-4">
                <p className="font-quran text-xl sm:text-2xl text-emerald-900 dark:text-amber-200">
                  بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                </p>
              </div>
            )}

            {/* Continuous Flowing Uthmani Mushaf Verses */}
            <div className="px-4 py-5 sm:px-8 sm:py-7">
              <div
                dir="rtl"
                className={`font-quran ${mushafFontSize} text-slate-900 dark:text-amber-50/95 leading-[2.5] sm:leading-[2.75] text-justify select-text`}
              >
                {activeSurahAyahs.map((ayah) => {
                  const isSelected = selectedAyahNumber === ayah.numberInSurah;
                  return (
                    <span
                      key={ayah.numberInSurah}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedAyahNumber(ayah.numberInSurah)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedAyahNumber(ayah.numberInSurah);
                        }
                      }}
                      className={`inline cursor-pointer rounded-md transition-colors px-0.5 ${
                        isSelected
                          ? 'bg-amber-200/75 dark:bg-amber-500/25 text-amber-950 dark:text-amber-100'
                          : 'hover:bg-amber-100/70 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      {ayah.displayText}
                      {ayah.sajda && (
                        <span
                          title="موضع سجدة تلاوة"
                          className="text-emerald-700 dark:text-emerald-300 mx-0.5 select-none"
                        >
                          ۩
                        </span>
                      )}
                      <span className="inline whitespace-nowrap select-none font-quran text-[0.9em] mx-1.5 text-amber-700 dark:text-amber-400">
                        ﴿{toArabicDigits(ayah.numberInSurah)}﴾
                      </span>{' '}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Surah Navigation Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 pt-1">
            {selectedSurahNumber > 1 ? (
              <button
                type="button"
                onClick={() => handleSelectSurahAndPlay(selectedSurahNumber - 1, isPlaying)}
                className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 flex items-center gap-1"
              >
                <ChevronRight className="w-4 h-4" />
                <span>السورة السابقة</span>
              </button>
            ) : (
              <div />
            )}

            {selectedSurahNumber < 114 ? (
              <button
                type="button"
                onClick={() => handleSelectSurahAndPlay(selectedSurahNumber + 1, isPlaying)}
                className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 flex items-center gap-1"
              >
                <span>السورة التالية</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            ) : (
              <div />
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: RECITERS, PER-SURAH & FULL-MUSHAF OFFLINE DOWNLOADS            */}
      {/* ===================================================================== */}
      {activeSubTab === 'downloads' && (
        <div className="space-y-5">
          {/* Reciters Selector Carousel with Per-Reciter Offline Progress Badges */}
          <div className="space-y-3 bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                اختر القارئ ({toArabicDigits(RECITERS.length)} قارئاً) وحمّل تلاواته:
              </h3>

              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setReciterFilter('all')}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    reciterFilter === 'all'
                      ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  الكل
                </button>
                <button
                  type="button"
                  onClick={() => setReciterFilter('downloaded')}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    reciterFilter === 'downloaded'
                      ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  محمّل لديهم
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={reciterSearch}
                onChange={(e) => setReciterSearch(e.target.value)}
                placeholder="ابحث عن اسم الشيخ القارئ (العفاسي، المنشاوي، الشريم، الدوسري...)"
                className="w-full pl-3 pr-9 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {filteredReciters.length === 0 ? (
              <p className="text-center text-xs text-slate-500 dark:text-slate-400 py-4">
                لا يوجد قارئ مطابق للبحث أو الفلتر الحالي
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-0.5">
                {filteredReciters.map((rec) => {
                  const isSelected = rec.id === activeReciter.id;
                  const recOffline = reciterStats[rec.id];
                  const downloadedCount = recOffline?.count || 0;
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => onSelectReciter(rec.id)}
                      className={`min-w-0 p-3 rounded-2xl border text-right transition-all flex flex-col justify-between gap-1 ${
                        isSelected
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-950 dark:text-emerald-100 shadow-sm'
                          : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 w-full min-w-0">
                        <span className="text-xs font-bold truncate block min-w-0 flex-1">
                          {rec.name}
                        </span>
                        {isSelected && (
                          <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                        {rec.subname}
                      </span>
                      {downloadedCount > 0 && (
                        <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-900/50 px-1.5 py-0.5 rounded-md w-fit">
                          <WifiOff className="w-2.5 h-2.5" />
                          <span>{toArabicDigits(downloadedCount)}/١١٤</span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 114 Surahs List with Per-Surah Download & Read in Mushaf */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  سور المصحف الشريف ({toArabicDigits(filteredSurahs.length)} سورة)
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  بصوت القارئ: {activeReciter.name}
                </p>
              </div>

              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setSurahFilter('all')}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    surahFilter === 'all'
                      ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  الكل (١١٤)
                </button>
                <button
                  type="button"
                  onClick={() => setSurahFilter('downloaded')}
                  className={`px-2.5 py-1 rounded-lg transition-colors ${
                    surahFilter === 'downloaded'
                      ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  المحمّلة ({toArabicDigits(activeReciterOffline.count)})
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={surahSearch}
                onChange={(e) => setSurahSearch(e.target.value)}
                placeholder="ابحث عن السورة بالاسم أو الرقم..."
                className="w-full pl-3 pr-9 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {filteredSurahs.length === 0 ? (
              <p className="text-center text-xs text-slate-500 dark:text-slate-400 py-5">
                {surahFilter === 'downloaded'
                  ? 'لا توجد سور محمّلة لهذا القارئ بعد — اضغط أيقونة التنزيل بجانب أي سورة أو حمّل المصحف كاملاً.'
                  : 'لا توجد سورة مطابقة للبحث.'}
              </p>
            ) : (
              <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 pr-1">
                {filteredSurahs.map((s) => {
                  const isCurrent = s.number === selectedSurahNumber;
                  const key = buildQuranOfflineKey(activeReciter.id, s.number);
                  const dlPct = activeDownloads[key];
                  const isDl = typeof dlPct === 'number';
                  const isSavedOffline = downloadedSurahsSet.has(s.number);

                  return (
                    <div
                      key={s.number}
                      className={`py-2.5 px-2 flex items-center justify-between gap-2 rounded-xl transition-colors ${
                        isCurrent
                          ? 'bg-emerald-50 dark:bg-emerald-950/60'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectSurahAndPlay(s.number, true)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-right"
                      >
                        <span
                          className={`w-8 h-8 rounded-lg text-xs flex items-center justify-center font-mono shrink-0 font-bold ${
                            isCurrent
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {toArabicDigits(s.number)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-xs truncate ${
                                isCurrent
                                  ? 'font-extrabold text-emerald-800 dark:text-emerald-200'
                                  : 'font-bold text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              سورة {s.name}
                            </span>
                            {isCurrent && isPlaying && (
                              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping shrink-0" />
                            )}
                          </div>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                            {s.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} · {toArabicDigits(s.numberOfAyahs)} آية · ص {toArabicDigits(s.startPage)}
                          </span>
                        </div>
                      </button>

                      {/* Row Actions: Read in Mushaf + Download / Offline Badge / Delete */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSurahNumber(s.number);
                            setActiveSubTab('mushaf');
                          }}
                          title="قراءة السورة في المصحف"
                          className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 hover:bg-amber-100 text-xs font-bold transition-colors"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                        </button>

                        {isSavedOffline ? (
                          <div className="flex items-center gap-1">
                            <span
                              title="متاحة بدون إنترنت"
                              className="px-2 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold flex items-center gap-1"
                            >
                              <Check className="w-3 h-3" />
                              <span className="hidden sm:inline">بدون نت</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleDeleteSingleSurah(activeReciter.id, s.number)}
                              title="حذف الملف المحفوظ"
                              className="p-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300 hover:bg-rose-100 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={isDl}
                            onClick={() => void handleDownloadSingleSurah(activeReciter, s.number)}
                            title="تحميل السورة بدون إنترنت"
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-70 text-white text-[11px] font-bold flex items-center gap-1 transition-colors"
                          >
                            {isDl ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>{toArabicDigits(dlPct)}٪</span>
                              </>
                            ) : (
                              <>
                                <Download className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">تحميل</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Ayah Tafsir Modal inside Recitations */}
      {selectedAyahObj && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedAyahNumber(null)}
        >
          <div
            className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-amber-300/60 dark:border-slate-700 shadow-2xl max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />

            <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
                    سورة {activeSurah.name} · الآية {toArabicDigits(selectedAyahObj.numberInSurah)}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    الجزء {toArabicDigits(selectedAyahObj.juz)} · صفحة{' '}
                    {toArabicDigits(selectedAyahObj.page)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedAyahNumber(null)}
                aria-label="إغلاق التفسير"
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
              <div className="bg-[#fdf8ec] dark:bg-slate-800/80 border border-amber-300/60 dark:border-amber-500/20 rounded-2xl p-4 text-right">
                <p className="font-quran text-xl sm:text-2xl text-slate-900 dark:text-amber-50 leading-[2.3]">
                  {selectedAyahObj.text}{' '}
                  <span className="text-amber-700 dark:text-amber-400">
                    ﴿{toArabicDigits(selectedAyahObj.numberInSurah)}﴾
                  </span>
                </p>
              </div>

              <div className="bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-800/40 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-emerald-900 dark:text-emerald-300">
                    التفسير الميسر للآية:
                  </span>
                  {isTafsirLoading && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>جاري التحميل...</span>
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-[1.9] text-right">
                  {selectedAyahTafsir}
                </p>
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/95 flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-bold">
                التنقل بين الآيات:
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={selectedAyahObj.numberInSurah <= 1}
                  onClick={() => setSelectedAyahNumber(selectedAyahObj.numberInSurah - 1)}
                  title="الآية السابقة"
                  className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-35"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={selectedAyahObj.numberInSurah >= activeSurahAyahs.length}
                  onClick={() => setSelectedAyahNumber(selectedAyahObj.numberInSurah + 1)}
                  title="الآية التالية"
                  className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-35"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
