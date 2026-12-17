import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Search,
  Volume2,
  Bookmark,
  Share2,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Square,
  Trash2,
  Headphones,
  ArrowDownCircle,
  PauseCircle,
  BookOpen,
  Loader2,
  X,
  Download,
  CheckCircle,
  Bell,
  Calendar,
  Sparkles,
  WifiOff,
  Check,
  RotateCcw,
} from 'lucide-react';
import {
  QURAN_SURAHS,
  getCompleteQuranSurahs,
  getMultiSurahMuyassarTafsir,
  getSurahMuyassarTafsir,
  MushafSurah,
  MushafAyah,
  normalizeArabicForSearch,
} from '../data/quranService';
import { ALL_SURAHS, DETAILED_SURAHS, RECITERS } from '../data/islamicData';
import { toArabicDigits } from '../utils/prayerTimes';
import { playCompletionChime } from '../utils/audio';
import {
  LastReadInfo,
  loadQuranBookmarks,
  saveQuranBookmarks,
  KhatmaPlan,
  loadKhatmaPlan,
  saveKhatmaPlan,
} from '../utils/storage';
import {
  buildQuranOfflineKey,
  deleteReciterOfflineQuran,
  downloadAudioOffline,
  formatBytesArabic,
  getOfflineReciterStatsMap,
  OFFLINE_AUDIO_EVENT,
  ReciterOfflineSummary,
} from '../utils/offlineAudio';
import { QuranBookmark, Reciter } from '../types';
import { grantJannahQuranPage } from '../utils/jannahStorage';
import quranArtHeader from '../assets/images/quran_art_header_1793402427371.jpg';

interface QuranViewProps {
  lastRead: LastReadInfo;
  onSaveLastRead: (info: LastReadInfo) => void;
  onPlayAyahAudio: (surahNumber: number, ayahNumber: number) => void;
  initialSurahNumber?: number | null;
  onBookmarksChanged?: () => void;
  onConfigureKhatmaReminder?: (
    time: string,
    enabled: boolean,
    dailyPages: number,
    startSurahName: string
  ) => Promise<void> | void;
  openKhatmaSignal?: number;
}

interface ActiveAyahViewItem {
  number: number;
  globalNumber: number;
  page: number;
  juz: number;
  hizbQuarter: number;
  sajda: boolean;
  displayText: string;
  fullText: string;
  tafsirFallback: string;
}

type AutoScrollSpeed = 'slow' | 'medium' | 'fast';

const AUTO_SCROLL_SPEED_PX: Record<AutoScrollSpeed, number> = {
  slow: 22,
  medium: 44,
  fast: 78,
};

interface FlattenedWirdAyah extends MushafAyah {
  surahNumber: number;
  surahName: string;
  revelationType: 'Meccan' | 'Medinan';
}

interface BatchAudioProgress {
  reciterId: string;
  reciterName: string;
  completedCount: number;
  currentSurahName: string;
  currentFilePct: number;
}

export const QuranView: React.FC<QuranViewProps> = ({
  lastRead,
  onSaveLastRead,
  onPlayAyahAudio,
  initialSurahNumber = null,
  onBookmarksChanged,
  onConfigureKhatmaReminder,
  openKhatmaSignal = 0,
}) => {
  const [selectedSurahNumber, setSelectedSurahNumber] = useState<number | null>(
    initialSurahNumber
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [fontSizeClass, setFontSizeClass] = useState<
    'text-lg sm:text-xl' | 'text-xl sm:text-2xl' | 'text-2xl sm:text-3xl' | 'text-3xl sm:text-4xl'
  >('text-xl sm:text-2xl');

  const [selectedAyahNumber, setSelectedAyahNumber] = useState<number | null>(null);
  const [selectedTafsirSurahNum, setSelectedTafsirSurahNum] = useState<number | null>(null);
  const [surahTafsirMap, setSurahTafsirMap] = useState<Record<number, string>>({});
  const [wirdTafsirBySurah, setWirdTafsirBySurah] = useState<
    Record<number, Record<number, string>>
  >({});
  const [isTafsirLoading, setIsTafsirLoading] = useState(false);
  const [showInlineTafsir, setShowInlineTafsir] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('yalla_salli_inline_tafsir_v1');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });

  const handleToggleInlineTafsir = useCallback(() => {
    setShowInlineTafsir((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('yalla_salli_inline_tafsir_v1', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const [bookmarks, setBookmarks] = useState<QuranBookmark[]>(loadQuranBookmarks);
  const [savedBookmarkAyah, setSavedBookmarkAyah] = useState<number | null>(null);
  const [sharingAyah, setSharingAyah] = useState<{ number: number; text: string } | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);
  const [surahsList, setSurahsList] = useState<MushafSurah[]>(QURAN_SURAHS);
  const [playingGlobalAyah, setPlayingGlobalAyah] = useState<number | null>(null);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);

  // Khatma System State («إنشاء ختمة» + «تكملة الورد»)
  const [khatmaPlan, setKhatmaPlan] = useState<KhatmaPlan>(loadKhatmaPlan);
  const [khatmaScreen, setKhatmaScreen] = useState<'none' | 'setup' | 'wird'>('none');
  const [setupDays, setSetupDays] = useState<number>(() => loadKhatmaPlan().targetDays || 30);
  const [setupStartMode, setSetupStartMode] = useState<'beginning' | 'surah'>(() =>
    (loadKhatmaPlan().startSurahNumber || 1) > 1 ? 'surah' : 'beginning'
  );
  const [setupStartSurah, setSetupStartSurah] = useState<number>(
    () => loadKhatmaPlan().startSurahNumber || 1
  );
  const [setupReminderEnabled, setSetupReminderEnabled] = useState<boolean>(
    () => loadKhatmaPlan().reminderEnabled !== false
  );
  const [setupReminderTime, setSetupReminderTime] = useState<string>(
    () => loadKhatmaPlan().reminderTime || '20:00'
  );
  const [isSavingKhatma, setIsSavingKhatma] = useState(false);
  const [confirmResetKhatma, setConfirmResetKhatma] = useState(false);

  // Full Mushaf Offline Download Modal State
  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
  const [selectedDownloadReciterId, setSelectedDownloadReciterId] = useState<string>(
    RECITERS[0].id
  );
  const [reciterSearchQuery, setReciterSearchQuery] = useState('');
  const [reciterStats, setReciterStats] = useState<Record<string, ReciterOfflineSummary>>({});
  const [batchAudio, setBatchAudio] = useState<BatchAudioProgress | null>(null);
  const [textDownloadProgress, setTextDownloadProgress] = useState<{
    running: boolean;
    completed: number;
    done: boolean;
  }>({ running: false, completed: 0, done: false });
  const [confirmDeleteReciterId, setConfirmDeleteReciterId] = useState<string | null>(null);

  // Auto-scroll («النزول الآلي») state
  const [isAutoScrolling, setIsAutoScrolling] = useState(false);
  const [autoScrollSpeed, setAutoScrollSpeed] = useState<AutoScrollSpeed>('medium');

  const ayahAudioRef = useRef<HTMLAudioElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const pendingScrollAyahRef = useRef<number | null>(null);
  const batchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (initialSurahNumber && initialSurahNumber >= 1 && initialSurahNumber <= 114) {
      setSelectedSurahNumber(initialSurahNumber);
      setKhatmaScreen('none');
    }
  }, [initialSurahNumber]);

  // Open Khatma Wird directly when arriving from notification click
  useEffect(() => {
    if (!openKhatmaSignal) return;
    const latest = loadKhatmaPlan();
    setKhatmaPlan(latest);
    setSelectedSurahNumber(null);
    if (latest.isActive && !latest.isFinished) {
      setKhatmaScreen('wird');
    } else {
      setKhatmaScreen('setup');
    }
  }, [openKhatmaSignal]);

  useEffect(() => {
    getCompleteQuranSurahs().then((data) => {
      if (data && data.length > 0) {
        setSurahsList(data);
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
      batchAbortRef.current?.abort();
      if (ayahAudioRef.current) {
        ayahAudioRef.current.pause();
        ayahAudioRef.current = null;
      }
    };
  }, [refreshOfflineStats]);

  // Fetch & cache التفسير الميسر whenever a surah (or Wird ayah surah) is opened
  const activeTafsirSurah = selectedTafsirSurahNum || selectedSurahNumber;
  useEffect(() => {
    if (!activeTafsirSurah) {
      setSurahTafsirMap({});
      setIsTafsirLoading(false);
      return;
    }

    let cancelled = false;
    setIsTafsirLoading(true);
    getSurahMuyassarTafsir(activeTafsirSurah)
      .then((map) => {
        if (!cancelled) {
          setSurahTafsirMap(map);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsTafsirLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeTafsirSurah]);

  const stopInlineAudio = useCallback(() => {
    if (ayahAudioRef.current) {
      ayahAudioRef.current.pause();
      ayahAudioRef.current.currentTime = 0;
      ayahAudioRef.current = null;
    }
    setPlayingGlobalAyah(null);
  }, []);

  // Auto-scroll animation loop («النزول الآلي») with fractional accumulator for ultra-smooth frame-accurate gliding
  useEffect(() => {
    if (!isAutoScrolling || !selectedSurahNumber || selectedAyahNumber !== null || sharingAyah !== null) {
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let remainder = 0;

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      const maxScrollY =
        document.documentElement.scrollHeight - window.innerHeight;
      if (window.scrollY >= maxScrollY - 3) {
        setIsAutoScrolling(false);
        setAudioNotice('وصلت إلى نهاية السورة المباركة');
        setTimeout(() => setAudioNotice(null), 2400);
        return;
      }

      remainder += AUTO_SCROLL_SPEED_PX[autoScrollSpeed] * dt;
      if (remainder >= 1) {
        const whole = Math.floor(remainder);
        remainder -= whole;
        window.scrollBy(0, whole);
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);

    const handleWheel = () => {
      setIsAutoScrolling(false);
    };
    const handleTouchStart = (e: TouchEvent) => {
      touchStartYRef.current = e.touches[0]?.clientY ?? null;
    };
    const handleTouchMove = (e: TouchEvent) => {
      if (touchStartYRef.current === null) return;
      const dy = Math.abs((e.touches[0]?.clientY ?? 0) - touchStartYRef.current);
      if (dy > 14) {
        setIsAutoScrolling(false);
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, [isAutoScrolling, autoScrollSpeed, selectedSurahNumber, selectedAyahNumber, sharingAyah]);

  // Stop auto-scroll cleanly if user switches out of reading view
  useEffect(() => {
    if (!selectedSurahNumber) {
      setIsAutoScrolling(false);
    }
  }, [selectedSurahNumber]);

  // Scroll to target ayah when jumping from resume card or bookmark
  useEffect(() => {
    if (!selectedSurahNumber || !pendingScrollAyahRef.current) return;
    const targetAyah = pendingScrollAyahRef.current;
    pendingScrollAyahRef.current = null;
    if (targetAyah <= 1) return;

    const timer = setTimeout(() => {
      const el = document.querySelector(`[data-mushaf-ayah="${targetAyah}"]`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [selectedSurahNumber]);

  const handleToggleInlineAyahAudio = (globalNumber: number) => {
    if (playingGlobalAyah === globalNumber) {
      stopInlineAudio();
      return;
    }
    stopInlineAudio();
    try {
      const audio = new Audio(
        `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${globalNumber}.mp3`
      );
      ayahAudioRef.current = audio;
      setPlayingGlobalAyah(globalNumber);
      audio.onended = () => setPlayingGlobalAyah(null);
      audio.onerror = () => {
        setPlayingGlobalAyah(null);
        setAudioNotice('تعذر تشغيل التلاوة الصوتية للآية. تأكد من الاتصال بالإنترنت.');
        setTimeout(() => setAudioNotice(null), 2600);
      };
      audio.play().catch(() => {
        setPlayingGlobalAyah(null);
        setAudioNotice('يرجى التحقق من الاتصال بالإنترنت لتشغيل الآية.');
        setTimeout(() => setAudioNotice(null), 2600);
      });
    } catch {
      setPlayingGlobalAyah(null);
    }
  };

  const flatQuranAyahs = useMemo<FlattenedWirdAyah[]>(() => {
    const out: FlattenedWirdAyah[] = [];
    for (const s of surahsList) {
      for (const a of s.ayahs) {
        out.push({
          ...a,
          surahNumber: s.number,
          surahName: s.name,
          revelationType: s.revelationType,
        });
      }
    }
    return out;
  }, [surahsList]);

  // Compute current active Wird ayahs strictly AFTER previously completed ayahs
  const currentWirdSlice = useMemo(() => {
    if (!khatmaPlan.isActive || khatmaPlan.isFinished || flatQuranAyahs.length === 0) {
      return {
        ayahs: [] as FlattenedWirdAyah[],
        groups: [] as {
          surahNumber: number;
          surahName: string;
          revelationType: 'Meccan' | 'Medinan';
          showFullHeader: boolean;
          showBasmala: boolean;
          ayahs: FlattenedWirdAyah[];
        }[],
        startPage: 1,
        endPage: 1,
        pagesCount: 0,
        lastAyah: null as FlattenedWirdAyah | null,
      };
    }

    const pointerGlobal = Math.max(1, khatmaPlan.currentAyahGlobal || 1);
    const startIdx = flatQuranAyahs.findIndex((a) => a.globalNumber >= pointerGlobal);
    if (startIdx < 0) {
      return {
        ayahs: [],
        groups: [],
        startPage: 604,
        endPage: 604,
        pagesCount: 0,
        lastAyah: null,
      };
    }

    const firstAyah = flatQuranAyahs[startIdx];
    const dailyPages = Math.max(1, khatmaPlan.pagesPerDay || 1);
    const startPage = firstAyah.page;
    const targetEndPage = Math.min(604, startPage + dailyPages - 1);

    const slice: FlattenedWirdAyah[] = [];
    for (let i = startIdx; i < flatQuranAyahs.length; i++) {
      const a = flatQuranAyahs[i];
      if (a.page > targetEndPage) break;
      slice.push(a);
    }

    // Group sequentially by Surah for crisp Mushaf presentation
    const groups: {
      surahNumber: number;
      surahName: string;
      revelationType: 'Meccan' | 'Medinan';
      showFullHeader: boolean;
      showBasmala: boolean;
      ayahs: FlattenedWirdAyah[];
    }[] = [];

    for (const item of slice) {
      const prevGroup = groups[groups.length - 1];
      if (prevGroup && prevGroup.surahNumber === item.surahNumber) {
        prevGroup.ayahs.push(item);
      } else {
        const startsAtFirst = item.numberInSurah === 1;
        groups.push({
          surahNumber: item.surahNumber,
          surahName: item.surahName,
          revelationType: item.revelationType,
          showFullHeader: startsAtFirst,
          showBasmala: startsAtFirst && item.surahNumber !== 1 && item.surahNumber !== 9,
          ayahs: [item],
        });
      }
    }

    const lastAyah = slice.length > 0 ? slice[slice.length - 1] : null;
    const actualEndPage = lastAyah ? lastAyah.page : startPage;
    return {
      ayahs: slice,
      groups,
      startPage,
      endPage: actualEndPage,
      pagesCount: Math.max(1, actualEndPage - startPage + 1),
      lastAyah,
    };
  }, [khatmaPlan, flatQuranAyahs]);

  // Preload complete التفسير الميسر for all Surahs appearing in the current Khatma Wird
  useEffect(() => {
    if (khatmaScreen !== 'wird' || currentWirdSlice.groups.length === 0) return;
    let cancelled = false;
    const surahNums = currentWirdSlice.groups.map((g) => g.surahNumber);
    void getMultiSurahMuyassarTafsir(surahNums).then((res) => {
      if (!cancelled) {
        setWirdTafsirBySurah(res);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [khatmaScreen, currentWirdSlice.groups]);

  // Live preview of daily pages during Khatma setup
  const setupPreview = useMemo(() => {
    const safeDays = Math.max(1, Math.min(365, Math.round(setupDays) || 30));
    const chosenSurahNum = setupStartMode === 'beginning' ? 1 : setupStartSurah;
    const surahObj =
      surahsList.find((s) => s.number === chosenSurahNum) || surahsList[0];
    const startPage = surahObj?.startPage || 1;
    const remainingPages = Math.max(1, 604 - startPage + 1);
    const pagesPerDay = Math.max(1, Math.ceil(remainingPages / safeDays));
    return {
      safeDays,
      startSurahNumber: surahObj?.number || 1,
      startSurahName: surahObj?.name || 'الفاتحة',
      startPage,
      remainingPages,
      pagesPerDay,
      startAyahGlobal: surahObj?.ayahs?.[0]?.globalNumber || 1,
    };
  }, [setupDays, setupStartMode, setupStartSurah, surahsList]);

  const handleOpenKhatmaSetup = () => {
    setSetupDays(khatmaPlan.targetDays || 30);
    setSetupStartMode((khatmaPlan.startSurahNumber || 1) > 1 ? 'surah' : 'beginning');
    setSetupStartSurah(khatmaPlan.startSurahNumber || 1);
    setSetupReminderEnabled(khatmaPlan.reminderEnabled !== false);
    setSetupReminderTime(khatmaPlan.reminderTime || '20:00');
    setSelectedSurahNumber(null);
    setKhatmaScreen('setup');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveNewKhatma = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingKhatma(true);
    try {
      const nextPlan: KhatmaPlan = {
        id: `khatma_${Date.now()}`,
        isActive: true,
        targetDays: setupPreview.safeDays,
        currentPage: setupPreview.startPage,
        totalPages: 604,
        startDate: new Date().toISOString().slice(0, 10),
        startSurahNumber: setupPreview.startSurahNumber,
        startSurahName: setupPreview.startSurahName,
        startPage: setupPreview.startPage,
        currentAyahGlobal: setupPreview.startAyahGlobal,
        pagesPerDay: setupPreview.pagesPerDay,
        reminderEnabled: setupReminderEnabled,
        reminderTime: setupReminderTime || '20:00',
        completedWirdsCount: 0,
        isFinished: false,
      };
      setKhatmaPlan(nextPlan);
      saveKhatmaPlan(nextPlan);

      await onConfigureKhatmaReminder?.(
        nextPlan.reminderTime || '20:00',
        Boolean(nextPlan.reminderEnabled),
        nextPlan.pagesPerDay || 1,
        nextPlan.startSurahName || 'الفاتحة'
      );

      playCompletionChime();
      setKhatmaScreen('none');
      setAudioNotice(
        `تم إنشاء ختمتك بنجاح! الورد اليومي: ${toArabicDigits(setupPreview.pagesPerDay)} صفحة ✓`
      );
      setTimeout(() => setAudioNotice(null), 3500);
    } finally {
      setIsSavingKhatma(false);
    }
  };

  const handleCompleteCurrentWird = () => {
    if (!currentWirdSlice.lastAyah) return;

    const lastCompletedGlobal = currentWirdSlice.lastAyah.globalNumber;
    const totalAyahsCount = flatQuranAyahs.length || 6236;
    const nextAyahGlobal = lastCompletedGlobal + 1;
    const isNowFinished = nextAyahGlobal > totalAyahsCount;
    const nextStartAyah = isNowFinished
      ? null
      : flatQuranAyahs.find((a) => a.globalNumber >= nextAyahGlobal) || null;

    const updatedPlan: KhatmaPlan = {
      ...khatmaPlan,
      currentAyahGlobal: nextAyahGlobal,
      currentPage: nextStartAyah ? nextStartAyah.page : 604,
      completedWirdsCount: (khatmaPlan.completedWirdsCount || 0) + 1,
      lastCompletedDate: new Date().toISOString().slice(0, 10),
      isFinished: isNowFinished,
    };

    setKhatmaPlan(updatedPlan);
    saveKhatmaPlan(updatedPlan);
    playCompletionChime();
    setSelectedAyahNumber(null);
    setSelectedTafsirSurahNum(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Award Jannah Hasanat (+50 per page read in this Wird)
    const startP = currentWirdSlice.startPage || 1;
    const endP = currentWirdSlice.endPage || startP;
    let totalHasanatEarned = 0;
    for (let p = startP; p <= endP; p++) {
      const res = grantJannahQuranPage(p, currentWirdSlice.lastAyah?.surahName);
      if (res.awarded) totalHasanatEarned += res.hasanatAdded;
    }

    if (isNowFinished) {
      setAudioNotice('ما شاء الله! مبارك إتمامك ختمة القرآن الكريم كاملة 🎉');
    } else {
      setAudioNotice(
        totalHasanatEarned > 0
          ? `أحسنت! تم إتمام الورد (+${toArabicDigits(totalHasanatEarned)} حسنة في جنتك) والانتقال للورد التالي ✓`
          : `أحسنت! تم إتمام الورد والانتقال للورد التالي (من ص ${toArabicDigits(updatedPlan.currentPage)}) ✓`
      );
    }
    setTimeout(() => setAudioNotice(null), 3600);
  };

  const handleCancelKhatma = () => {
    const cleared: KhatmaPlan = {
      ...khatmaPlan,
      isActive: false,
      isFinished: false,
    };
    setKhatmaPlan(cleared);
    saveKhatmaPlan(cleared);
    setConfirmResetKhatma(false);
    setKhatmaScreen('none');
  };

  // Full Mushaf offline text + tafsir cache
  const handleDownloadCompleteTextOffline = async () => {
    if (textDownloadProgress.running) return;
    setTextDownloadProgress({ running: true, completed: 0, done: false });
    try {
      await getCompleteQuranSurahs();
      for (let s = 1; s <= 114; s++) {
        await getSurahMuyassarTafsir(s).catch(() => ({}));
        setTextDownloadProgress({ running: true, completed: s, done: false });
      }
      setTextDownloadProgress({ running: false, completed: 114, done: true });
      setAudioNotice('تم حفظ المصحف كاملاً بالتفسير الميسر للعمل بدون إنترنت ✓');
      setTimeout(() => setAudioNotice(null), 3200);
    } catch {
      setTextDownloadProgress((prev) => ({ ...prev, running: false }));
    }
  };

  // Full Mushaf audio batch download from QuranView
  const handleDownloadFullMushafAudio = async (reciter: Reciter) => {
    if (batchAudio) {
      batchAbortRef.current?.abort();
      setBatchAudio(null);
      return;
    }

    const existingSet = new Set(reciterStats[reciter.id]?.surahs || []);
    const pendingSurahs = ALL_SURAHS.filter((s) => !existingSet.has(s.number));
    if (pendingSurahs.length === 0) {
      setAudioNotice(`المصحف محمّل بالكامل بصوت ${reciter.name} بدون نت ✓`);
      setTimeout(() => setAudioNotice(null), 3000);
      return;
    }

    const controller = new AbortController();
    batchAbortRef.current = controller;
    let doneInBatch = 0;

    setBatchAudio({
      reciterId: reciter.id,
      reciterName: reciter.name,
      completedCount: existingSet.size,
      currentSurahName: pendingSurahs[0].name,
      currentFilePct: 0,
    });

    try {
      let idx = 0;
      const worker = async () => {
        while (idx < pendingSurahs.length && !controller.signal.aborted) {
          const surah = pendingSurahs[idx++];
          if (!surah) break;
          const key = buildQuranOfflineKey(reciter.id, surah.number);
          const url = `${reciter.serverUrl}/${surah.number.toString().padStart(3, '0')}.mp3`;
          setBatchAudio((prev) =>
            prev ? { ...prev, currentSurahName: surah.name, currentFilePct: 1 } : null
          );
          try {
            await downloadAudioOffline({
              key,
              category: 'quran',
              url,
              reciterId: reciter.id,
              surahNumber: surah.number,
              signal: controller.signal,
              onProgress: (pct) => {
                setBatchAudio((prev) =>
                  prev && prev.currentSurahName === surah.name
                    ? { ...prev, currentFilePct: pct }
                    : prev
                );
              },
            });
            doneInBatch += 1;
            setBatchAudio((prev) =>
              prev ? { ...prev, completedCount: existingSet.size + doneInBatch } : null
            );
          } catch (err) {
            if (err instanceof Error && err.name === 'AbortError') break;
          }
        }
      };

      await Promise.all([worker(), worker()]);
      await refreshOfflineStats();
      setAudioNotice(
        controller.signal.aborted
          ? `تم إيقاف التحميل وحفظ ${toArabicDigits(existingSet.size + doneInBatch)} سورة`
          : `اكتمل تنزيل المصحف كاملاً بصوت ${reciter.name} بدون إنترنت ✓`
      );
      setTimeout(() => setAudioNotice(null), 3600);
    } finally {
      setBatchAudio(null);
      batchAbortRef.current = null;
    }
  };

  const handleClearReciterAudio = async (reciterId: string) => {
    await deleteReciterOfflineQuran(reciterId);
    setConfirmDeleteReciterId(null);
    await refreshOfflineStats();
    setAudioNotice('تم حذف التلاوات المحفوظة لهذا القارئ');
    setTimeout(() => setAudioNotice(null), 2600);
  };

  const filteredDownloadReciters = useMemo(() => {
    const q = normalizeArabicForSearch(reciterSearchQuery);
    if (!q) return RECITERS;
    return RECITERS.filter(
      (r) =>
        normalizeArabicForSearch(r.name).includes(q) ||
        normalizeArabicForSearch(r.subname).includes(q)
    );
  }, [reciterSearchQuery]);

  const filteredSurahs = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return surahsList;
    const qLower = q.toLowerCase();
    return surahsList.filter(
      (s) =>
        s.name.includes(q) ||
        s.number.toString().includes(q) ||
        s.englishName.toLowerCase().includes(qLower)
    );
  }, [surahsList, searchQuery]);

  const activeSurahMeta = useMemo(
    () =>
      selectedSurahNumber
        ? surahsList.find((s) => s.number === selectedSurahNumber) || null
        : null,
    [surahsList, selectedSurahNumber]
  );

  const detailedMeta = selectedSurahNumber ? DETAILED_SURAHS[selectedSurahNumber] : undefined;

  const activeSurahAyahs = useMemo<ActiveAyahViewItem[]>(() => {
    if (!activeSurahMeta) return [];
    const detailedByNum = new Map<number, string>();
    detailedMeta?.ayahs.forEach((da) => {
      if (da.tafsir) detailedByNum.set(da.number, da.tafsir);
    });

    return activeSurahMeta.ayahs.map((a) => {
      const sajdaNote = a.sajda ? ' · موضع سجدة تلاوة' : '';
      return {
        number: a.numberInSurah,
        globalNumber: a.globalNumber,
        page: a.page,
        juz: a.juz,
        hizbQuarter: a.hizbQuarter,
        sajda: Boolean(a.sajda),
        displayText: a.displayText || a.text,
        fullText: a.text,
        tafsirFallback:
          detailedByNum.get(a.numberInSurah) ||
          `الآية الكريمة رقم ${toArabicDigits(a.numberInSurah)} من سورة ${activeSurahMeta.name} — الجزء ${toArabicDigits(a.juz)}، الصفحة ${toArabicDigits(a.page)} من المصحف الشريف برواية حفص عن عاصم${sajdaNote}.`,
      };
    });
  }, [activeSurahMeta, detailedMeta]);

  const selectedAyahObj = useMemo<ActiveAyahViewItem | null>(() => {
    if (selectedAyahNumber === null) return null;
    if (khatmaScreen === 'wird' && selectedTafsirSurahNum) {
      const found = currentWirdSlice.ayahs.find(
        (a) => a.surahNumber === selectedTafsirSurahNum && a.numberInSurah === selectedAyahNumber
      );
      if (!found) return null;
      return {
        number: found.numberInSurah,
        globalNumber: found.globalNumber,
        page: found.page,
        juz: found.juz,
        hizbQuarter: found.hizbQuarter,
        sajda: Boolean(found.sajda),
        displayText: found.displayText || found.text,
        fullText: found.text,
        tafsirFallback: `الآية رقم ${toArabicDigits(found.numberInSurah)} من سورة ${found.surahName} — الجزء ${toArabicDigits(found.juz)}، الصفحة ${toArabicDigits(found.page)}.`,
      };
    }
    return activeSurahAyahs.find((a) => a.number === selectedAyahNumber) || null;
  }, [activeSurahAyahs, selectedAyahNumber, khatmaScreen, selectedTafsirSurahNum, currentWirdSlice.ayahs]);

  const selectedModalSurahMeta = useMemo(() => {
    if (khatmaScreen === 'wird' && selectedTafsirSurahNum) {
      return surahsList.find((s) => s.number === selectedTafsirSurahNum) || null;
    }
    return activeSurahMeta;
  }, [khatmaScreen, selectedTafsirSurahNum, surahsList, activeSurahMeta]);

  const bookmarkSet = useMemo(() => {
    const set = new Set<string>();
    bookmarks.forEach((b) => set.add(b.id));
    return set;
  }, [bookmarks]);

  const buildShareText = (text: string, ayahNum: number) =>
    `﴿ سورة ${activeSurahMeta?.name || ''} - الآية ${toArabicDigits(ayahNum)} ﴾\n\n${text}\n\n[تطبيق يلا صلي - رفيقك اليومي]`;

  const handleCopyAyah = async (text: string, ayahNum: number) => {
    const fullText = buildShareText(text, ayahNum);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(fullText);
      }
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2500);
    } catch {
      setCopySuccess(false);
    }
  };

  const handleNativeShare = (text: string, ayahNum: number) => {
    const fullText = buildShareText(text, ayahNum);
    if (navigator.share) {
      navigator
        .share({ title: `سورة ${activeSurahMeta?.name || 'القرآن الكريم'}`, text: fullText })
        .catch(() => {});
    } else {
      handleCopyAyah(text, ayahNum);
    }
  };

  const handleOpenSurah = (surahNumber: number, ayahNum = 1) => {
    stopInlineAudio();
    setIsAutoScrolling(false);
    pendingScrollAyahRef.current = ayahNum > 1 ? ayahNum : null;
    setSelectedSurahNumber(surahNumber);
    setSelectedAyahNumber(null);
    if (ayahNum <= 1) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    const surah = surahsList.find((s) => s.number === surahNumber);
    if (surah) {
      onSaveLastRead({
        surahNumber,
        surahName: surah.name,
        ayahNumber: ayahNum,
        pageNumber: surah.startPage,
        timestamp: Date.now(),
      });
    }
  };

  const handleTapAyah = (ayah: ActiveAyahViewItem) => {
    setIsAutoScrolling(false);
    setSelectedAyahNumber(ayah.number);
    if (activeSurahMeta) {
      grantJannahQuranPage(ayah.page, activeSurahMeta.name);
      onSaveLastRead({
        surahNumber: activeSurahMeta.number,
        surahName: activeSurahMeta.name,
        ayahNumber: ayah.number,
        pageNumber: ayah.page,
        timestamp: Date.now(),
      });
    }
  };

  const handleToggleAyahBookmark = (ayahNumber: number, pageNumber: number) => {
    if (!activeSurahMeta) return;
    const bookmarkId = `${activeSurahMeta.number}:${ayahNumber}`;
    const exists = bookmarks.some((b) => b.id === bookmarkId);

    const updated = exists
      ? bookmarks.filter((b) => b.id !== bookmarkId)
      : [
          {
            id: bookmarkId,
            surahNumber: activeSurahMeta.number,
            surahName: activeSurahMeta.name,
            ayahNumber,
            pageNumber,
            createdAt: Date.now(),
          },
          ...bookmarks,
        ];

    setBookmarks(updated);
    saveQuranBookmarks(updated);
    onBookmarksChanged?.();

    onSaveLastRead({
      surahNumber: activeSurahMeta.number,
      surahName: activeSurahMeta.name,
      ayahNumber,
      pageNumber,
      timestamp: Date.now(),
    });

    if (!exists) {
      setSavedBookmarkAyah(ayahNumber);
      setTimeout(() => setSavedBookmarkAyah(null), 2400);
    }
  };

  const handleDeleteBookmark = (id: string) => {
    const updated = bookmarks.filter((b) => b.id !== id);
    setBookmarks(updated);
    saveQuranBookmarks(updated);
    onBookmarksChanged?.();
  };

  const handleZoomOut = () => {
    setFontSizeClass((prev) => {
      if (prev === 'text-3xl sm:text-4xl') return 'text-2xl sm:text-3xl';
      if (prev === 'text-2xl sm:text-3xl') return 'text-xl sm:text-2xl';
      return 'text-lg sm:text-xl';
    });
  };

  const handleZoomIn = () => {
    setFontSizeClass((prev) => {
      if (prev === 'text-lg sm:text-xl') return 'text-xl sm:text-2xl';
      if (prev === 'text-xl sm:text-2xl') return 'text-2xl sm:text-3xl';
      return 'text-3xl sm:text-4xl';
    });
  };

  const selectedAyahTafsir = selectedAyahObj
    ? (selectedModalSurahMeta &&
        wirdTafsirBySurah[selectedModalSurahMeta.number]?.[selectedAyahObj.number]) ||
      surahTafsirMap[selectedAyahObj.number] ||
      selectedAyahObj.tafsirFallback
    : '';

  const isSelectedAyahPlaying =
    selectedAyahObj !== null && playingGlobalAyah === selectedAyahObj.globalNumber;
  const isSelectedAyahBookmarked =
    selectedAyahObj !== null &&
    selectedModalSurahMeta !== null &&
    bookmarkSet.has(`${selectedModalSurahMeta.number}:${selectedAyahObj.number}`);

  const selectedDownloadReciter =
    RECITERS.find((r) => r.id === selectedDownloadReciterId) || RECITERS[0];
  const selectedReciterStats = reciterStats[selectedDownloadReciter.id] || {
    count: 0,
    totalBytes: 0,
    surahs: [],
  };
  const khatmaCompletedWirds = khatmaPlan.completedWirdsCount || 0;
  const khatmaRemainingWirds = khatmaPlan.isActive
    ? khatmaPlan.isFinished
      ? 0
      : Math.max(
          1,
          Math.ceil(
            Math.max(1, 604 - (khatmaPlan.currentPage || 1) + 1) /
              Math.max(1, khatmaPlan.pagesPerDay || 1)
          )
        )
    : 0;

  const khatmaProgressPct = khatmaPlan.isActive
    ? khatmaPlan.isFinished
      ? 100
      : Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((Math.max(1, khatmaPlan.currentAyahGlobal || 1) -
                (surahsList.find((s) => s.number === (khatmaPlan.startSurahNumber || 1))
                  ?.ayahs?.[0]?.globalNumber || 1)) /
                Math.max(
                  1,
                  6236 -
                    (surahsList.find((s) => s.number === (khatmaPlan.startSurahNumber || 1))
                      ?.ayahs?.[0]?.globalNumber || 1) +
                    1
                )) *
                100
            )
          )
        )
    : 0;

  return (
    <div className="space-y-5 pb-28">
      {audioNotice && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] bg-slate-900 text-white text-xs px-4 py-2 rounded-full shadow-lg text-center">
          {audioNotice}
        </div>
      )}

      {/* ===================================================================== */}
      {/* DEDICATED INDEPENDENT SCREEN 1: KHATMA SETUP («إنشاء ختمة»)           */}
      {/* ===================================================================== */}
      {khatmaScreen === 'setup' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl border border-emerald-200/70 dark:border-slate-800 shadow-sm">
            <button
              type="button"
              onClick={() => setKhatmaScreen('none')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-200 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
              <span>رجوع للمصحف</span>
            </button>
            <h2 className="text-sm sm:text-base font-extrabold text-emerald-950 dark:text-emerald-100 font-cairo">
              إنشاء ختمة القرآن الكريم
            </h2>
            <div className="w-14" />
          </div>

          <form onSubmit={handleSaveNewKhatma} className="space-y-4">
            {/* Step 1: Days Target */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    ١. حدد عدد الأيام التي تريد ختم المصحف فيها
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    سيقوم التطبيق بحساب الورد اليومي تلقائياً حسب اختيارك
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {[7, 15, 30, 45, 60].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSetupDays(d)}
                    className={`py-2.5 rounded-xl text-xs font-extrabold border transition-all ${
                      setupDays === d
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                    }`}
                  >
                    {toArabicDigits(d)} يوم
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <label
                  htmlFor="khatma-days-input"
                  className="text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0"
                >
                  أو أدخل عدداً مخصصاً:
                </label>
                <input
                  id="khatma-days-input"
                  type="number"
                  min={1}
                  max={365}
                  value={setupDays}
                  onChange={(e) => setSetupDays(Math.max(1, Math.min(365, Number(e.target.value) || 1)))}
                  className="w-24 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center text-sm font-extrabold text-emerald-800 dark:text-emerald-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <span className="text-xs text-slate-500">يوماً</span>
              </div>
            </div>

            {/* Step 2: Start Point (Beginning or Specific Surah) */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    ٢. من أين تريد أن تبدأ الختمة؟
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    اختر البدء من أول المصحف أو من أي سورة وصلت إليها
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSetupStartMode('beginning')}
                  className={`p-3.5 rounded-2xl border text-right transition-all flex items-center justify-between ${
                    setupStartMode === 'beginning'
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-950 dark:text-emerald-100 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <div>
                    <div className="text-xs font-extrabold">من أول المصحف الشريف</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      سورة الفاتحة · صفحة ١
                    </div>
                  </div>
                  {setupStartMode === 'beginning' && (
                    <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setSetupStartMode('surah')}
                  className={`p-3.5 rounded-2xl border text-right transition-all flex items-center justify-between ${
                    setupStartMode === 'surah'
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-950 dark:text-emerald-100 shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <div>
                    <div className="text-xs font-extrabold">من سورة محددة</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      اختر السورة التي ستبدأ منها
                    </div>
                  </div>
                  {setupStartMode === 'surah' && (
                    <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                  )}
                </button>
              </div>

              {setupStartMode === 'surah' && (
                <div className="pt-1">
                  <select
                    value={setupStartSurah}
                    onChange={(e) => setSetupStartSurah(Number(e.target.value))}
                    aria-label="اختر سورة بداية الختمة"
                    className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-emerald-300 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {surahsList.map((s) => (
                      <option key={s.number} value={s.number}>
                        {toArabicDigits(s.number)}. سورة {s.name} — تبدأ من صفحة {toArabicDigits(s.startPage)} ({toArabicDigits(s.numberOfAyahs)} آية)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Step 3: Daily Background Push Notification Time */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                      ٣. موعد الإشعار اليومي لتذكيرك بالورد
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      يصلك تنبيه يومي بالورد حتى لو كان التطبيق أو الموقع مغلقاً
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSetupReminderEnabled((prev) => !prev)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-colors shrink-0 ${
                    setupReminderEnabled
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {setupReminderEnabled ? 'مفعّل ✓' : 'متوقف'}
                </button>
              </div>

              {setupReminderEnabled && (
                <div className="flex items-center justify-between gap-3 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 rounded-2xl border border-emerald-200/70 dark:border-emerald-800/40">
                  <label
                    htmlFor="khatma-reminder-time"
                    className="text-xs font-bold text-emerald-900 dark:text-emerald-200"
                  >
                    ساعة التذكير اليومية:
                  </label>
                  <input
                    id="khatma-reminder-time"
                    type="time"
                    value={setupReminderTime}
                    onChange={(e) => setSetupReminderTime(e.target.value || '20:00')}
                    className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-emerald-300 dark:border-slate-600 text-sm font-extrabold text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}
            </div>

            {/* Auto-Calculated Live Summary */}
            <div className="rounded-3xl bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900 text-white p-5 shadow-lg border border-amber-400/40 space-y-2">
              <div className="flex items-center gap-2 text-amber-300 text-xs font-extrabold">
                <Sparkles className="w-4 h-4" />
                <span>الحساب التلقائي للورد اليومي</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                <div className="bg-white/10 rounded-2xl p-2.5">
                  <div className="text-[11px] text-emerald-100">الورد اليومي</div>
                  <div className="text-base sm:text-lg font-extrabold text-amber-300">
                    {toArabicDigits(setupPreview.pagesPerDay)} صفحة
                  </div>
                </div>
                <div className="bg-white/10 rounded-2xl p-2.5">
                  <div className="text-[11px] text-emerald-100">البداية من</div>
                  <div className="text-xs sm:text-sm font-extrabold text-white truncate pt-0.5">
                    {setupPreview.startSurahName}
                  </div>
                </div>
                <div className="bg-white/10 rounded-2xl p-2.5">
                  <div className="text-[11px] text-emerald-100">الصفحات المتبقية</div>
                  <div className="text-base sm:text-lg font-extrabold text-emerald-200">
                    {toArabicDigits(setupPreview.remainingPages)}
                  </div>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSavingKhatma}
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-70 text-white font-extrabold text-sm shadow-lg flex items-center justify-center gap-2 transition-all"
            >
              {isSavingKhatma ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جارٍ حفظ الختمة وتفعيل التذكير...</span>
                </>
              ) : (
                <>
                  <CheckCircle className="w-5 h-5" />
                  <span>حفظ وبدء الختمة الآن</span>
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {/* ===================================================================== */}
      {/* DEDICATED SCREEN 2: CURRENT KHATMA WIRD READER («تكملة الورد»)          */}
      {/* Shows ONLY current Wird ayahs/pages — zero overlap with finished Wirds */}
      {/* ===================================================================== */}
      {khatmaScreen === 'wird' && (
        <div className="space-y-4">
          {/* Sticky Top Bar */}
          <div className="sticky top-16 z-20 bg-white/[0.97] dark:bg-slate-900/[0.97] p-2.5 sm:px-3.5 rounded-2xl border border-emerald-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-2 transform-gpu">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => {
                  stopInlineAudio();
                  setSelectedAyahNumber(null);
                  setSelectedTafsirSurahNum(null);
                  setKhatmaScreen('none');
                }}
                className="shrink-0 flex items-center gap-1 text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 px-3 py-2 rounded-xl transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
                <span>خروج</span>
              </button>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-extrabold text-emerald-950 dark:text-emerald-100 truncate">
                  الورد اليومي ({toArabicDigits(currentWirdSlice.pagesCount)} صفحة)
                </h3>
                {!khatmaPlan.isFinished && (
                  <p className="text-[10px] sm:text-[11px] text-emerald-700 dark:text-emerald-300 font-bold">
                    من صفحة {toArabicDigits(currentWirdSlice.startPage)} إلى صفحة{' '}
                    {toArabicDigits(currentWirdSlice.endPage)} · {toArabicDigits(currentWirdSlice.ayahs.length)} آية
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleToggleInlineTafsir}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 transition-colors ${
                  showInlineTafsir
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{showInlineTafsir ? 'التفسير مفعّل' : 'إظهار التفسير'}</span>
              </button>
              <button
                type="button"
                onClick={handleZoomOut}
                title="تصغير الخط"
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleZoomIn}
                title="تكبير الخط"
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          </div>

          {khatmaPlan.isFinished || currentWirdSlice.ayahs.length === 0 ? (
            <div className="bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900 text-white rounded-3xl p-7 text-center space-y-4 shadow-xl border border-amber-400/50">
              <div className="w-16 h-16 rounded-full bg-amber-400/20 text-amber-300 flex items-center justify-center mx-auto text-3xl">
                🎉
              </div>
              <h2 className="text-2xl font-extrabold font-cairo text-amber-300">
                تقبل الله منك! أتممت الختمة المباركة
              </h2>
              <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed max-w-md mx-auto">
                الحمد لله الذي بنعمته تتم الصالحات؛ لقد أنهيت تلاوة ورد ختمتك بالكامل خلال{' '}
                {toArabicDigits(khatmaPlan.completedWirdsCount || 1)} ورداً.
              </p>
              <div className="flex items-center justify-center gap-2 pt-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleOpenKhatmaSetup}
                  className="px-5 py-2.5 rounded-2xl bg-amber-400 text-slate-950 text-xs font-extrabold shadow hover:bg-amber-300"
                >
                  بدء ختمة جديدة
                </button>
                <button
                  type="button"
                  onClick={() => setKhatmaScreen('none')}
                  className="px-5 py-2.5 rounded-2xl bg-white/15 text-white text-xs font-bold hover:bg-white/25"
                >
                  العودة للمصحف
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="bg-[#fdf8ec] dark:bg-[#11192c] rounded-3xl border-2 border-amber-500/45 dark:border-amber-500/25 ring-1 ring-inset ring-amber-700/15 shadow-md overflow-hidden divide-y divide-amber-500/20">
                {currentWirdSlice.groups.map((grp, gIdx) => (
                  <div key={`${grp.surahNumber}_${gIdx}`} className="pb-4">
                    {grp.showFullHeader ? (
                      <div className="mx-3 sm:mx-6 mt-4 rounded-2xl bg-gradient-to-b from-emerald-900 via-emerald-800 to-teal-900 text-white py-4 px-4 text-center relative overflow-hidden border border-amber-400/50 shadow-sm">
                        <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
                        <div className="relative z-10">
                          <span className="text-[11px] text-amber-200 font-semibold block">
                            {grp.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} · الجزء{' '}
                            {toArabicDigits(grp.ayahs[0]?.juz || 1)}
                          </span>
                          <h3 className="text-2xl font-extrabold font-quran text-amber-300">
                            سورة {grp.surahName}
                          </h3>
                        </div>
                      </div>
                    ) : (
                      <div className="mx-4 mt-4 px-4 py-2 rounded-xl bg-emerald-900/10 dark:bg-emerald-950/60 border border-emerald-700/20 flex items-center justify-between text-xs font-extrabold text-emerald-900 dark:text-amber-300">
                        <span>تكملة سورة {grp.surahName}</span>
                        <span>
                          من الآية {toArabicDigits(grp.ayahs[0]?.numberInSurah || 1)} · ص{' '}
                          {toArabicDigits(grp.ayahs[0]?.page || 1)}
                        </span>
                      </div>
                    )}

                    {grp.showBasmala && (
                      <div className="text-center pt-4 pb-1 px-4">
                        <p className="font-quran text-xl sm:text-2xl text-emerald-900 dark:text-amber-200">
                          بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                        </p>
                      </div>
                    )}

                    <div className="px-4 py-4 sm:px-8 sm:py-6">
                      {showInlineTafsir ? (
                        <div dir="rtl" className="divide-y divide-amber-500/20 space-y-4">
                          {grp.ayahs.map((ayah) => {
                            const isSelected =
                              selectedTafsirSurahNum === ayah.surahNumber &&
                              selectedAyahNumber === ayah.numberInSurah;
                            const ayahTafsir =
                              wirdTafsirBySurah[ayah.surahNumber]?.[ayah.numberInSurah] || '';
                            return (
                              <div
                                key={ayah.globalNumber}
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                  setSelectedTafsirSurahNum(ayah.surahNumber);
                                  setSelectedAyahNumber(ayah.numberInSurah);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setSelectedTafsirSurahNum(ayah.surahNumber);
                                    setSelectedAyahNumber(ayah.numberInSurah);
                                  }
                                }}
                                className={`pt-4 first:pt-0 space-y-2.5 cursor-pointer rounded-2xl transition-colors ${
                                  isSelected ? 'bg-amber-100/60 dark:bg-amber-500/10 p-3' : ''
                                }`}
                              >
                                <p
                                  className={`font-quran ${fontSizeClass} text-slate-900 dark:text-amber-50/95 leading-[2.3] select-text`}
                                >
                                  {ayah.displayText || ayah.text}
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
                                  </span>
                                </p>
                                {ayahTafsir && (
                                  <div className="bg-emerald-50/75 dark:bg-emerald-950/35 border-r-4 border-emerald-600 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-[1.85]">
                                    <span className="font-extrabold text-emerald-800 dark:text-emerald-300 ml-1.5">
                                      التفسير:
                                    </span>
                                    <span>{ayahTafsir}</span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div
                          dir="rtl"
                          className={`font-quran ${fontSizeClass} text-slate-900 dark:text-amber-50/95 leading-[2.5] sm:leading-[2.75] text-justify select-text`}
                        >
                          {grp.ayahs.map((ayah) => {
                            const isSelected =
                              selectedTafsirSurahNum === ayah.surahNumber &&
                              selectedAyahNumber === ayah.numberInSurah;
                            return (
                              <span
                                key={ayah.globalNumber}
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                  setSelectedTafsirSurahNum(ayah.surahNumber);
                                  setSelectedAyahNumber(ayah.numberInSurah);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    setSelectedTafsirSurahNum(ayah.surahNumber);
                                    setSelectedAyahNumber(ayah.numberInSurah);
                                  }
                                }}
                                className={`inline cursor-pointer rounded-md transition-colors px-0.5 ${
                                  isSelected
                                    ? 'bg-amber-200/75 dark:bg-amber-500/25 text-amber-950 dark:text-amber-100'
                                    : 'hover:bg-amber-100/70 dark:hover:bg-slate-800/70'
                                }`}
                              >
                                {ayah.displayText || ayah.text}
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
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Complete Current Wird CTA — immediately transitions to NEXT Wird */}
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 border border-emerald-200 dark:border-emerald-800/60 shadow-lg space-y-2.5 text-center">
                <p className="text-xs text-slate-600 dark:text-slate-300 font-semibold">
                  انتهى هذا الورد عند سورة {currentWirdSlice.lastAyah?.surahName} — الآية{' '}
                  {toArabicDigits(currentWirdSlice.lastAyah?.numberInSurah || 1)} (صفحة{' '}
                  {toArabicDigits(currentWirdSlice.endPage)})
                </p>
                <button
                  type="button"
                  onClick={handleCompleteCurrentWird}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold text-sm shadow-lg flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
                >
                  <CheckCircle className="w-5 h-5" />
                  <span>أتممت الورد (الانتقال للورد التالي) ✓</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Quran Header Art */}
      {khatmaScreen === 'none' && !selectedSurahNumber && (
        <div className="rounded-3xl overflow-hidden shadow-xl border border-amber-400/40 relative bg-slate-900 text-white">
          <img
            src={quranArtHeader}
            alt="المصحف الشريف"
            className="w-full h-44 sm:h-52 object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-emerald-950 via-emerald-950/45 to-transparent flex flex-col justify-end p-5">
            <span className="text-xs text-amber-300 font-bold tracking-wider mb-1">
              كتاب الله المبين
            </span>
            <h2 className="text-2xl font-bold font-cairo text-white">
              المصحف الشريف وتفسير الآيات
            </h2>
            <p className="text-xs text-emerald-100/90 mt-0.5">
              «خيركم من تعلم القرآن وعلمه» - برواية حفص عن عاصم بتصميم المصحف المتصل
            </p>
          </div>
        </div>
      )}

      {/* Surah List View */}
      {khatmaScreen === 'none' && !selectedSurahNumber ? (
        <div className="space-y-4">
          {/* Primary Mushaf Actions: تنزيل المصحف كامل + إنشاء ختمة */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setIsDownloadModalOpen(true)}
              className="py-3 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold shadow-md flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>تنزيل المصحف كامل</span>
            </button>

            <button
              type="button"
              onClick={handleOpenKhatmaSetup}
              className="py-3 px-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs sm:text-sm font-extrabold shadow-md flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
            >
              <Calendar className="w-4 h-4 shrink-0" />
              <span>{khatmaPlan.isActive ? 'ختمة جديدة' : 'إنشاء ختمة'}</span>
            </button>
          </div>

          {/* Compact Active Khatma Box («مربع صغير في المصحف») */}
          {khatmaPlan.isActive && (
            <div className="bg-gradient-to-br from-amber-50 via-white to-emerald-50 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/40 p-3.5 sm:p-4 rounded-2xl border-2 border-amber-400/60 dark:border-amber-500/35 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 shadow-xs">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100">
                        {khatmaPlan.isFinished ? 'ختمة القرآن مكتملة 🎉' : 'ختمة القرآن النشطة'}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 text-[10px] font-extrabold">
                        الورد: {toArabicDigits(khatmaPlan.pagesPerDay || 1)} صفحة/يوم
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">
                      {khatmaPlan.isFinished
                        ? `تم بحمد الله إتمام ${toArabicDigits(khatmaPlan.completedWirdsCount || 1)} ورداً`
                        : `صفحة ${toArabicDigits(khatmaPlan.currentPage)} من ٦٠٤ · أتممت ${toArabicDigits(khatmaPlan.completedWirdsCount || 0)} ورداً`}
                      {khatmaPlan.reminderEnabled && khatmaPlan.reminderTime
                        ? ` · 🔔 ${toArabicDigits(khatmaPlan.reminderTime)}`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {!khatmaPlan.isFinished ? (
                    <button
                      type="button"
                      onClick={() => {
                        setKhatmaScreen('wird');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm transition-colors"
                    >
                      تكملة الورد
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleOpenKhatmaSetup}
                      className="px-3.5 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold shadow-sm"
                    >
                      ختمة جديدة
                    </button>
                  )}

                  {confirmResetKhatma ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleCancelKhatma}
                        className="px-2 py-1.5 rounded-lg bg-rose-600 text-white text-[10px] font-bold"
                      >
                        تأكيد
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetKhatma(false)}
                        className="px-2 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold"
                      >
                        لا
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmResetKhatma(true)}
                      title="إلغاء الختمة"
                      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-600 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Two small stat boxes: الأوراد المكتملة & الأوراد الباقية */}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-200/80 dark:border-emerald-800/50 px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
                    الأوراد المكتملة
                  </span>
                  <span className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    {toArabicDigits(khatmaCompletedWirds)}
                  </span>
                </div>

                <div className="rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-700/40 px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-amber-800 dark:text-amber-200">
                    الأوراد الباقية
                  </span>
                  <span className="text-sm font-extrabold text-amber-700 dark:text-amber-300 tabular-nums">
                    {toArabicDigits(khatmaRemainingWirds)}
                  </span>
                </div>
              </div>

              {/* Compact Progress Bar */}
              <div className="space-y-1">
                <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-l from-emerald-500 to-amber-400 transition-all duration-300"
                    style={{ width: `${khatmaProgressPct}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Quick Resume Card */}
          <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-slate-900 dark:to-emerald-950/50 p-4 rounded-2xl border border-emerald-200/60 dark:border-emerald-800/40 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Bookmark className="w-5 h-5 fill-current" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-xs text-slate-500 dark:text-slate-400 block">
                  موضع القراءة السابق
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100 block truncate">
                  سورة {lastRead.surahName} (الآية {toArabicDigits(lastRead.ayahNumber)})
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleOpenSurah(lastRead.surahNumber, lastRead.ayahNumber)}
              className="shrink-0 px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors shadow-sm"
            >
              استكمال
            </button>
          </div>

          {/* Saved Quran Bookmarks */}
          {bookmarks.length > 0 && (
            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-amber-200/60 dark:border-amber-900/40 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                  <Bookmark className="w-3.5 h-3.5 fill-current" />
                  العلامات المرجعية المحفوظة ({toArabicDigits(bookmarks.length)})
                </span>
              </div>
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                {bookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-slate-800 border border-amber-200/70 dark:border-slate-700 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenSurah(bm.surahNumber, bm.ayahNumber)}
                      className="font-bold text-emerald-900 dark:text-emerald-200 hover:text-emerald-600"
                    >
                      سورة {bm.surahName} · آية {toArabicDigits(bm.ayahNumber)}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBookmark(bm.id)}
                      title="حذف العلامة"
                      className="text-slate-400 hover:text-rose-500 p-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Search Box */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث عن اسم السورة، رقمها أو اسمها بالإنجليزية..."
              className="w-full pl-4 pr-10 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm"
            />
          </div>

          {/* Surah Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {filteredSurahs.map((surah) => (
              <button
                key={surah.number}
                type="button"
                onClick={() => handleOpenSurah(surah.number)}
                className="cv-auto flex items-center justify-between gap-2 p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 shadow-sm transition-colors text-right group"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 flex items-center justify-center font-bold text-xs shrink-0 border border-emerald-100 dark:border-slate-700">
                    {toArabicDigits(surah.number)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 transition-colors truncate">
                      سورة {surah.name}
                    </h3>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
                      <span>{surah.revelationType === 'Meccan' ? 'مكية' : 'مدنية'}</span>
                      <span>·</span>
                      <span>{toArabicDigits(surah.numberOfAyahs)} آية</span>
                    </div>
                  </div>
                </div>

                <div className="text-left shrink-0">
                  <span className="text-xs text-slate-400 dark:text-slate-500 block font-mono">
                    {surah.englishName}
                  </span>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
                    ص {toArabicDigits(surah.startPage)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : khatmaScreen === 'none' && selectedSurahNumber ? (
        /* Continuous Mushaf Reading Mode */
        <div className="space-y-4">
          {/* Sticky Reader Control Bar */}
          <div className="sticky top-16 z-20 bg-white/[0.97] dark:bg-slate-900/[0.97] p-2.5 sm:px-3.5 rounded-2xl border border-emerald-100 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-2 transform-gpu">
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={() => {
                  stopInlineAudio();
                  setIsAutoScrolling(false);
                  setSelectedAyahNumber(null);
                  setSelectedSurahNumber(null);
                }}
                className="shrink-0 flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-slate-800 px-2.5 py-2 rounded-xl transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
                <span>السور</span>
              </button>

              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
                سورة {activeSurahMeta?.name}
              </h3>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
              {/* Auto-scroll toggle button («النزول الآلي») */}
              <button
                type="button"
                onClick={() => setIsAutoScrolling((prev) => !prev)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs ${
                  isAutoScrolling
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-700/60 hover:bg-amber-100'
                }`}
              >
                {isAutoScrolling ? (
                  <>
                    <PauseCircle className="w-4 h-4" />
                    <span>إيقاف النزول الآلي</span>
                  </>
                ) : (
                  <>
                    <ArrowDownCircle className="w-4 h-4" />
                    <span>النزول الآلي</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleToggleInlineTafsir}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center gap-1 transition-colors ${
                  showInlineTafsir
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{showInlineTafsir ? 'التفسير الميسر ✓' : 'إظهار التفسير'}</span>
              </button>

              {activeSurahMeta && (
                <button
                  type="button"
                  onClick={() => onPlayAyahAudio(activeSurahMeta.number, 1)}
                  title="تشغيل تلاوة السورة كاملة"
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1 hover:bg-emerald-100"
                >
                  <Headphones className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">تلاوة</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleZoomOut}
                title="تصغير الخط"
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleZoomIn}
                title="تكبير الخط"
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          </div>

          {savedBookmarkAyah && (
            <div className="p-3 bg-emerald-600 text-white text-xs font-semibold rounded-xl text-center shadow-md">
              تم حفظ العلامة المرجعية عند الآية {toArabicDigits(savedBookmarkAyah)} بنجاح!
            </div>
          )}

          {/* Classic Framed Mushaf Page Container */}
          <div className="bg-[#fdf8ec] dark:bg-[#11192c] rounded-3xl border-2 border-amber-500/45 dark:border-amber-500/25 ring-1 ring-inset ring-amber-700/15 dark:ring-amber-400/10 shadow-md overflow-hidden">
            {/* Ornamental Surah Plate Header */}
            <div className="mx-3 sm:mx-6 mt-4 sm:mt-6 rounded-2xl bg-gradient-to-b from-emerald-900 via-emerald-800 to-teal-900 text-white py-5 px-4 text-center relative overflow-hidden border border-amber-400/50 shadow-sm">
              <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
              <div className="relative z-10 space-y-1.5">
                <div className="text-[11px] sm:text-xs text-amber-200/95 font-semibold">
                  {activeSurahMeta?.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} ·{' '}
                  {toArabicDigits(activeSurahMeta?.numberOfAyahs || 0)} آية · الجزء{' '}
                  {toArabicDigits(activeSurahMeta?.startJuz || 1)} · ص{' '}
                  {toArabicDigits(activeSurahMeta?.startPage || 1)}
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold font-quran text-amber-300">
                  سورة {activeSurahMeta?.name}
                </h2>
              </div>
            </div>

            {/* Basmala (for all Surahs except Al-Fatiha & At-Tawbah) */}
            {activeSurahMeta &&
              activeSurahMeta.number !== 1 &&
              activeSurahMeta.number !== 9 && (
                <div className="text-center pt-5 pb-1 px-4">
                  <p className="font-quran text-xl sm:text-2xl text-emerald-900 dark:text-amber-200">
                    بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                  </p>
                </div>
              )}

            {/* Subtle Instruction Line */}
            <div className="text-center px-4 pt-2 pb-3 border-b border-amber-500/15 dark:border-amber-500/10">
              <span className="text-[11px] text-amber-800/75 dark:text-amber-300/70 font-medium">
                اضغط على أي آية لقراءة تفسيرها والاستماع إليها أو حفظ علامة
              </span>
            </div>

            {/* Continuous or Interpreted Mushaf Verses */}
            <div className="px-4 py-5 sm:px-8 sm:py-7">
              {showInlineTafsir ? (
                <div dir="rtl" className="divide-y divide-amber-500/20 space-y-5">
                  {activeSurahAyahs.map((ayah) => {
                    const isSelected = selectedAyahNumber === ayah.number;
                    const isPlayingThis = playingGlobalAyah === ayah.globalNumber;
                    const isBookmarked =
                      activeSurahMeta !== null &&
                      bookmarkSet.has(`${activeSurahMeta.number}:${ayah.number}`);
                    const ayahTafsir =
                      surahTafsirMap[ayah.number] || ayah.tafsirFallback;

                    return (
                      <div
                        key={ayah.number}
                        data-mushaf-ayah={ayah.number}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleTapAyah(ayah)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleTapAyah(ayah);
                          }
                        }}
                        className={`pt-4 first:pt-0 space-y-2.5 cursor-pointer rounded-2xl transition-colors ${
                          isPlayingThis
                            ? 'bg-emerald-100/70 dark:bg-emerald-500/15 p-3'
                            : isSelected
                            ? 'bg-amber-100/70 dark:bg-amber-500/15 p-3'
                            : ''
                        }`}
                      >
                        <p
                          className={`font-quran ${fontSizeClass} text-slate-900 dark:text-amber-50/95 leading-[2.3] select-text`}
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
                          <span
                            className={`inline whitespace-nowrap select-none font-quran text-[0.9em] mx-1.5 ${
                              isBookmarked
                                ? 'text-emerald-700 dark:text-emerald-300 underline decoration-amber-500 decoration-2 underline-offset-4'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            ﴿{toArabicDigits(ayah.number)}﴾
                          </span>
                        </p>

                        <div className="bg-emerald-50/75 dark:bg-emerald-950/35 border-r-4 border-emerald-600 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-[1.9]">
                          <span className="font-extrabold text-emerald-800 dark:text-emerald-300 ml-1.5">
                            التفسير الميسر:
                          </span>
                          <span>{ayahTafsir}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div
                  dir="rtl"
                  className={`font-quran ${fontSizeClass} text-slate-900 dark:text-amber-50/95 leading-[2.5] sm:leading-[2.75] text-justify select-text`}
                >
                  {activeSurahAyahs.map((ayah) => {
                    const isSelected = selectedAyahNumber === ayah.number;
                    const isPlayingThis = playingGlobalAyah === ayah.globalNumber;
                    const isBookmarked =
                      activeSurahMeta !== null &&
                      bookmarkSet.has(`${activeSurahMeta.number}:${ayah.number}`);

                    return (
                      <span
                        key={ayah.number}
                        data-mushaf-ayah={ayah.number}
                        role="button"
                        tabIndex={0}
                        onClick={() => handleTapAyah(ayah)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleTapAyah(ayah);
                          }
                        }}
                        className={`inline cursor-pointer rounded-md transition-colors px-0.5 ${
                          isPlayingThis
                            ? 'bg-emerald-200/75 dark:bg-emerald-500/25 text-emerald-950 dark:text-emerald-100'
                            : isSelected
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
                        <span
                          className={`inline whitespace-nowrap select-none font-quran text-[0.9em] mx-1.5 ${
                            isBookmarked
                              ? 'text-emerald-700 dark:text-emerald-300 underline decoration-amber-500 decoration-2 underline-offset-4'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          ﴿{toArabicDigits(ayah.number)}﴾
                        </span>{' '}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Surah Navigation Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 pt-2">
            {activeSurahMeta && activeSurahMeta.number > 1 ? (
              <button
                type="button"
                onClick={() => handleOpenSurah(activeSurahMeta.number - 1)}
                className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 flex items-center gap-1"
              >
                <ChevronRight className="w-4 h-4" />
                <span>السورة السابقة</span>
              </button>
            ) : (
              <div />
            )}

            {activeSurahMeta && activeSurahMeta.number < 114 ? (
              <button
                type="button"
                onClick={() => handleOpenSurah(activeSurahMeta.number + 1)}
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
      ) : null}

      {/* Floating Thumb-Zone Auto-Scroll Controls (visible only while «النزول الآلي» is active) */}
      {khatmaScreen === 'none' && selectedSurahNumber && isAutoScrolling && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-1.5rem)] bg-emerald-950/95 text-white px-3 py-2 rounded-2xl shadow-xl border border-amber-400/50 flex items-center gap-2 text-xs transform-gpu">
          <span className="text-[11px] font-bold text-amber-300 hidden sm:inline whitespace-nowrap">
            النزول الآلي:
          </span>
          <div className="flex items-center gap-1 bg-white/10 p-0.5 rounded-xl">
            {(
              [
                { id: 'slow', label: 'بطيء' },
                { id: 'medium', label: 'متوسط' },
                { id: 'fast', label: 'سريع' },
              ] as const
            ).map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => setAutoScrollSpeed(sp.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors whitespace-nowrap ${
                  autoScrollSpeed === sp.id
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-emerald-100 hover:bg-white/10'
                }`}
              >
                {sp.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsAutoScrolling(false)}
            className="px-3 py-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] flex items-center gap-1 shrink-0"
          >
            <Square className="w-3 h-3 fill-current" />
            <span>إيقاف</span>
          </button>
        </div>
      )}

      {/* Ayah Tafsir Sheet / Modal (opens when tapping any ayah in Mushaf or Wird) */}
      {selectedAyahObj && selectedModalSurahMeta && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => {
            setSelectedAyahNumber(null);
            setSelectedTafsirSurahNum(null);
          }}
        >
          <div
            className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-amber-300/60 dark:border-slate-700 shadow-2xl max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Mobile Drag Handle */}
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />

            {/* Sheet Header */}
            <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
                    سورة {selectedModalSurahMeta.name} · الآية {toArabicDigits(selectedAyahObj.number)}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    الجزء {toArabicDigits(selectedAyahObj.juz)} · صفحة{' '}
                    {toArabicDigits(selectedAyahObj.page)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedAyahNumber(null);
                  setSelectedTafsirSurahNum(null);
                }}
                aria-label="إغلاق التفسير"
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sheet Body */}
            <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
              {/* Ayah Text Box */}
              <div className="bg-[#fdf8ec] dark:bg-slate-800/80 border border-amber-300/60 dark:border-amber-500/20 rounded-2xl p-4 text-right">
                <p className="font-quran text-xl sm:text-2xl text-slate-900 dark:text-amber-50 leading-[2.3]">
                  {selectedAyahObj.fullText}{' '}
                  <span className="text-amber-700 dark:text-amber-400">
                    ﴿{toArabicDigits(selectedAyahObj.number)}﴾
                  </span>
                </p>
              </div>

              {/* Tafsir Section */}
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

            {/* Sheet Footer Actions */}
            <div className="px-4 sm:px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/95 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleToggleInlineAyahAudio(selectedAyahObj.globalNumber)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors ${
                    isSelectedAyahPlaying
                      ? 'bg-rose-600 text-white'
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {isSelectedAyahPlaying ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>إيقاف</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>استماع</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleToggleAyahBookmark(selectedAyahObj.number, selectedAyahObj.page)
                  }
                  className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors ${
                    isSelectedAyahBookmarked
                      ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-400 text-amber-800 dark:text-amber-300'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <Bookmark
                    className={`w-3.5 h-3.5 ${isSelectedAyahBookmarked ? 'fill-current' : ''}`}
                  />
                  <span>{isSelectedAyahBookmarked ? 'محفوظة' : 'علامة'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const target = {
                      number: selectedAyahObj.number,
                      text: selectedAyahObj.fullText,
                    };
                    setSelectedAyahNumber(null);
                    setSharingAyah(target);
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 flex items-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>مشاركة</span>
                </button>
              </div>

              {/* Prev / Next Ayah Navigation */}
              {khatmaScreen !== 'wird' && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={selectedAyahObj.number <= 1}
                    onClick={() => setSelectedAyahNumber(selectedAyahObj.number - 1)}
                    title="الآية السابقة"
                    className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-35"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={selectedAyahObj.number >= activeSurahAyahs.length}
                    onClick={() => setSelectedAyahNumber(selectedAyahObj.number + 1)}
                    title="الآية التالية"
                    className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-35"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Share Ayah Modal */}
      {sharingAyah && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 shadow-2xl border-2 border-amber-400/50 space-y-5 relative overflow-hidden">
            <div className="absolute inset-0 bg-islamic-pattern opacity-10 pointer-events-none" />

            <div className="flex items-center justify-between relative z-10 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                  <Share2 className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo">
                  مشاركة آية كريمة
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSharingAyah(null)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:bg-slate-200 flex items-center justify-center text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="bg-gradient-to-br from-emerald-900 via-teal-900 to-emerald-950 text-white p-6 rounded-2xl relative overflow-hidden shadow-inner text-center space-y-4 border border-amber-300/30">
              <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
              <div className="relative z-10 space-y-3">
                <span className="text-xs text-amber-300 font-semibold tracking-wider block">
                  ﴿ سورة {activeSurahMeta?.name} · الآية {toArabicDigits(sharingAyah.number)} ﴾
                </span>
                <p className="font-quran text-2xl text-amber-100 leading-[2.4]">
                  {sharingAyah.text}
                </p>
                <div className="pt-2 border-t border-emerald-700/60 flex items-center justify-center gap-1.5 text-[11px] text-emerald-200">
                  <span>تطبيق يلا صلي</span>
                  <span>·</span>
                  <span>صلاتك نور حياتك</span>
                </div>
              </div>
            </div>

            {copySuccess && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 text-emerald-800 dark:text-emerald-300 text-xs font-bold rounded-xl text-center">
                تم نسخ الآية وتنسيقها إلى الحافظة بنجاح! 📋
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1 relative z-10">
              <button
                type="button"
                onClick={() => handleCopyAyah(sharingAyah.text, sharingAyah.number)}
                className="py-3 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-colors flex items-center justify-center gap-1.5"
              >
                <span>نسخ الآية</span>
              </button>

              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                  buildShareText(sharingAyah.text, sharingAyah.number)
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-3 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-sm transition-colors flex items-center justify-center gap-1.5"
              >
                <span>مشاركة عبر واتساب</span>
              </a>

              <button
                type="button"
                onClick={() => handleNativeShare(sharingAyah.text, sharingAyah.number)}
                className="col-span-2 sm:col-span-1 py-3 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold shadow-sm transition-colors flex items-center justify-center gap-1.5"
              >
                <span>مشاركة عامة</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Mushaf Offline Download Modal («تنزيل المصحف كامل» من صفحة المصحف الشريف) */}
      {isDownloadModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => {
            if (!batchAudio && !textDownloadProgress.running) {
              setIsDownloadModalOpen(false);
            }
          }}
        >
          <div
            className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border border-emerald-300/60 dark:border-slate-700 shadow-2xl max-h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />

            <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                  <Download className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">
                    تنزيل المصحف الشريف كاملاً بدون إنترنت
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    احفظ النص والتفسير والتلاوات الصوتية للعمل بدون اتصال
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDownloadModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
              {/* 1. Complete Mushaf Text & Tafsir Offline */}
              <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold text-emerald-950 dark:text-emerald-100">
                      المصحف المكتوب (١١٤ سورة) + التفسير الميسر
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                      نص المصحف والتفسير الميسر لجميع الآيات (٦٢٣٦ آية) مدمجان للعمل بدون إنترنت
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={textDownloadProgress.running}
                    onClick={() => void handleDownloadCompleteTextOffline()}
                    className={`px-3 py-2 rounded-xl text-xs font-extrabold shrink-0 flex items-center gap-1.5 ${
                      textDownloadProgress.done
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {textDownloadProgress.running ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{toArabicDigits(textDownloadProgress.completed)}/١١٤</span>
                      </>
                    ) : textDownloadProgress.done ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>مكتمل ✓</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        <span>حفظ التفسير كامل</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* 2. Complete Audio Mushaf (114 Surahs) per Reciter */}
              <div className="rounded-2xl bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <WifiOff className="w-4 h-4 text-emerald-600" />
                    <span>تنزيل المصحف صوتياً (١١٤ سورة)</span>
                  </span>
                  {selectedReciterStats.count > 0 && (
                    <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-lg">
                      {toArabicDigits(selectedReciterStats.count)}/١١٤ ({formatBytesArabic(selectedReciterStats.totalBytes)})
                    </span>
                  )}
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={reciterSearchQuery}
                    onChange={(e) => setReciterSearchQuery(e.target.value)}
                    placeholder="ابحث عن القارئ..."
                    className="w-full pr-8 pl-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
                  {filteredDownloadReciters.map((rec) => {
                    const stats = reciterStats[rec.id];
                    const isSelected = rec.id === selectedDownloadReciter.id;
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => setSelectedDownloadReciterId(rec.id)}
                        className={`p-2.5 rounded-xl border text-right transition-all ${
                          isSelected
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-950 dark:text-emerald-100'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div className="text-xs font-bold truncate">{rec.name}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center justify-between mt-0.5">
                          <span className="truncate">{rec.subname}</span>
                          {stats?.count ? (
                            <span className="text-emerald-700 dark:text-emerald-300 font-bold shrink-0">
                              {toArabicDigits(stats.count)}/١١٤
                            </span>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {batchAudio && (
                  <div className="space-y-1.5 bg-emerald-50 dark:bg-emerald-950/40 p-3 rounded-xl border border-emerald-200 dark:border-emerald-800">
                    <div className="flex items-center justify-between text-[11px] font-bold text-emerald-900 dark:text-emerald-200">
                      <span>
                        بصوت {batchAudio.reciterName} — سورة {batchAudio.currentSurahName} ({toArabicDigits(batchAudio.currentFilePct)}٪)
                      </span>
                      <span>{toArabicDigits(batchAudio.completedCount)} / ١١٤</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-l from-emerald-500 to-amber-400 transition-all"
                        style={{
                          width: `${Math.min(100, Math.round((batchAudio.completedCount / 114) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDownloadFullMushafAudio(selectedDownloadReciter)}
                    disabled={
                      selectedReciterStats.count >= 114 &&
                      batchAudio?.reciterId !== selectedDownloadReciter.id
                    }
                    className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
                      batchAudio
                        ? 'bg-rose-600 hover:bg-rose-700 text-white'
                        : selectedReciterStats.count >= 114
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow'
                    }`}
                  >
                    {batchAudio ? (
                      <>
                        <X className="w-4 h-4" />
                        <span>إيقاف التحميل</span>
                      </>
                    ) : selectedReciterStats.count >= 114 ? (
                      <>
                        <CheckCircle className="w-4 h-4" />
                        <span>المصحف محمّل بالكامل لهذا القارئ ✓</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4" />
                        <span>
                          {selectedReciterStats.count > 0
                            ? `إكمال تنزيل المصحف (${toArabicDigits(114 - selectedReciterStats.count)} متبقية)`
                            : `تنزيل ١١٤ سورة بصوت ${selectedDownloadReciter.name}`}
                        </span>
                      </>
                    )}
                  </button>

                  {selectedReciterStats.count > 0 && !batchAudio && (
                    confirmDeleteReciterId === selectedDownloadReciter.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleClearReciterAudio(selectedDownloadReciter.id)}
                          className="px-2.5 py-2.5 rounded-xl bg-rose-600 text-white text-[11px] font-bold"
                        >
                          حذف الكل
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteReciterId(null)}
                          className="px-2 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-[11px] font-bold"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteReciterId(selectedDownloadReciter.id)}
                        title="حذف المحفوظ"
                        className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-300"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
