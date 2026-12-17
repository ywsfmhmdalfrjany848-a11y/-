import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Clock,
  Compass,
  BookOpen,
  Headphones,
  Radio,
  HelpCircle,
  Heart,
  Sparkles,
  ChevronLeft,
  Volume2,
  Bookmark,
  Share2,
  CheckCircle2,
  Circle,
  MapPin,
  Square,
  RotateCcw,
  Coins,
  Trees,
  Mic,
  Film,
} from 'lucide-react';
import { CityInfo, NextPrayerInfo, PrayerTimes, WirdTask } from '../types';
import {
  formatPrayerTime,
  getLocationTimeParts,
  getNextPrayer,
  toArabicDigits,
} from '../utils/prayerTimes';
import { playBeadClick, triggerHaptic, playCompletionChime } from '../utils/audio';
import {
  loadFavorites,
  loadHomeDhikrCount,
  saveFavorites,
  saveHomeDhikrCount,
} from '../utils/storage';
import { DAILY_GOOD_DEEDS, HADITHS } from '../data/islamicData';
import { PWAInstallBanner } from './PWAInstallBanner';
import fajrAtmosphereImg from '../assets/images/prayer_fajr_dawn_1796837000111.jpg';
import sunriseAtmosphereImg from '../assets/images/prayer_sunrise_morning_1796837000662.jpg';
import dhuhrAtmosphereImg from '../assets/images/prayer_dhuhr_noon_1796837002994.jpg';
import asrAtmosphereImg from '../assets/images/prayer_asr_afternoon_1796837001590.jpg';
import maghribAtmosphereImg from '../assets/images/prayer_maghrib_sunset_1796837001065.jpg';
import ishaAtmosphereImg from '../assets/images/prayer_isha_night_1796837001862.jpg';

const PRAYER_ATMOSPHERE_IMAGES: Record<string, string> = {
  fajr: fajrAtmosphereImg,
  sunrise: sunriseAtmosphereImg,
  dhuhr: dhuhrAtmosphereImg,
  asr: asrAtmosphereImg,
  maghrib: maghribAtmosphereImg,
  isha: ishaAtmosphereImg,
};

const DAILY_VERSES = [
  {
    id: 'daily_ayat_kursi',
    title: 'سورة البقرة: ٢٥٥ (آية الكرسي)',
    text: '«اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ»',
    tafsir: 'الله الذي لا معبود بحق سواه، المتصف بالحياة الكاملة الدائمة والقيومية المطلقة، لا يعتريه نعاس ولا نوم، له ملك السموات والأرض خالصاً.',
    globalAyahNumber: 262,
  },
  {
    id: 'daily_inshirah',
    title: 'سورة الشرح: ٥ - ٦',
    text: '«فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا»',
    tafsir: 'بشرى من الله بأن كل ضيق وعسر يقترن به يسر وفرج من الله، ولن يغلب عسر واحد يسرين.',
    globalAyahNumber: 6095,
  },
  {
    id: 'daily_ikhlas',
    title: 'سورة الإخلاص: ١ - ٢',
    text: '«قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ»',
    tafsir: 'إعلان التوحيد الخالص بأن الله واحد أحد لا شريك له، والسيد الكامل الذي تقصده الخلائق في جميع حوائجها.',
    globalAyahNumber: 6222,
  },
  {
    id: 'daily_baqarah_152',
    title: 'سورة البقرة: ١٥٢',
    text: '«فَاذْكُرُونِي أَذْكُرْكُمْ وَاشْكُرُوا لِي وَلَا تَكْفُرُونِ»',
    tafsir: 'أعظم شرف للعبد أن يذكره ربه في الملأ الأعلى جزاءً على ذكره الله وشكره لنعمه.',
    globalAyahNumber: 159,
  },
  {
    id: 'daily_zumar_53',
    title: 'سورة الزمر: ٥٣',
    text: '«قُلْ يَا عِبَادِيَ الَّذِينَ أَسْرَفُوا عَلَىٰ أَنفُسِهِمْ لَا تَقْنَطُوا مِن رَّحْمَةِ اللَّهِ ۚ إِنَّ اللَّهَ يَغْفِرُ الذُّنُوبَ جَمِيعًا»',
    tafsir: 'نداء رباني حانٍ يفتح باب الرجاء والتوبة لكل مذنب؛ فرحمة الله تسع كل ذنب لمن تاب وأناب.',
    globalAyahNumber: 4111,
  },
];

const DAILY_ADHKAR_ROTATION = [
  {
    text: '«سُبْحَانَ اللَّهِ وَبِحَمْدِهِ»',
    virtue: 'من قالها مائة مرة حين يصبح وحين يمسي لم يأتِ أحد يوم القيامة بأفضل مما جاء به إلا أحد قال مثل ما قال أو زاد عليه.',
  },
  {
    text: '«لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ»',
    virtue: 'كنز من كنوز الجنة، تفتح أبواب التوفيق والعون وتفويض الأمر إلى الله.',
  },
  {
    text: '«أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ»',
    virtue: 'تغفر بها الذنوب وتُفرّج بها الهموم ويُرزق قائلها من حيث لا يحتسب.',
  },
  {
    text: '«لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ»',
    virtue: 'حرز من الشيطان وسبب للرفعة وكتابة الحسنات ومحو السيئات.',
  },
];

interface HomeViewProps {
  prayerTimes: PrayerTimes;
  nextPrayer?: NextPrayerInfo;
  currentCity: CityInfo;
  wirdTasks: WirdTask[];
  onToggleWirdTask: (id: string) => void;
  onNavigate: (section: string) => void;
  lastReadSurahName: string;
  lastReadAyahNumber: number;
  onOpenAllPrayers: () => void;
  onPlayAdhan: (prayerName: string) => void;
  activeAdhanPrayerKey?: string | null;
  timeFormat?: '12h' | '24h';
  onFavoritesChanged?: () => void;
}

const LivePrayerCountdownText: React.FC<{
  prayerTimes: PrayerTimes;
  activePrayerKey: string;
  timezoneHours?: number;
  timezoneName?: string;
  onPrayerChanged: (updated: NextPrayerInfo) => void;
}> = ({ prayerTimes, activePrayerKey, timezoneHours, timezoneName, onPrayerChanged }) => {
  const [formatted, setFormatted] = useState<string>(() =>
    getNextPrayer(prayerTimes, new Date(), timezoneHours, timezoneName).formattedCountdown
  );

  useEffect(() => {
    const update = () => {
      const next = getNextPrayer(prayerTimes, new Date(), timezoneHours, timezoneName);
      setFormatted(next.formattedCountdown);
      if (next.name !== activePrayerKey) {
        onPrayerChanged(next);
      }
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [prayerTimes, activePrayerKey, timezoneHours, timezoneName, onPrayerChanged]);

  return (
    <span className="font-mono text-sm font-bold text-amber-300 tracking-wider tabular-nums">
      {toArabicDigits(formatted)}
    </span>
  );
};

export const HomeView: React.FC<HomeViewProps> = ({
  prayerTimes,
  nextPrayer: externalNextPrayer,
  currentCity,
  wirdTasks,
  onToggleWirdTask,
  onNavigate,
  lastReadSurahName,
  lastReadAyahNumber,
  onOpenAllPrayers,
  onPlayAdhan,
  activeAdhanPrayerKey = null,
  timeFormat = '12h',
  onFavoritesChanged,
}) => {
  const [localNextPrayer, setLocalNextPrayer] = useState<NextPrayerInfo>(() =>
    externalNextPrayer ||
    getNextPrayer(prayerTimes, new Date(), currentCity.timezone, currentCity.timezoneName)
  );

  useEffect(() => {
    setLocalNextPrayer(
      externalNextPrayer ||
        getNextPrayer(prayerTimes, new Date(), currentCity.timezone, currentCity.timezoneName)
    );
  }, [prayerTimes, externalNextPrayer, currentCity.timezone, currentCity.timezoneName]);

  const [previewPrayerKey, setPreviewPrayerKey] = useState<string | null>(null);

  useEffect(() => {
    Object.values(PRAYER_ATMOSPHERE_IMAGES).forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  const nextPrayer = externalNextPrayer || localNextPrayer;
  const hour = getLocationTimeParts(
    new Date(),
    currentCity.timezoneName,
    currentCity.timezone
  ).hours;
  const activeSceneKey = previewPrayerKey || activeAdhanPrayerKey || nextPrayer.name;
  const dynamicAtmosphereImg = useMemo(() => {
    if (PRAYER_ATMOSPHERE_IMAGES[activeSceneKey]) {
      return PRAYER_ATMOSPHERE_IMAGES[activeSceneKey];
    }
    if (hour >= 4 && hour < 6) return PRAYER_ATMOSPHERE_IMAGES.fajr;
    if (hour >= 6 && hour < 11) return PRAYER_ATMOSPHERE_IMAGES.sunrise;
    if (hour >= 11 && hour < 15) return PRAYER_ATMOSPHERE_IMAGES.dhuhr;
    if (hour >= 15 && hour < 17) return PRAYER_ATMOSPHERE_IMAGES.asr;
    if (hour >= 17 && hour < 19) return PRAYER_ATMOSPHERE_IMAGES.maghrib;
    return PRAYER_ATMOSPHERE_IMAGES.isha;
  }, [activeSceneKey, hour]);
  const daySeed = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    return Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  }, []);

  const dailyVerse = DAILY_VERSES[daySeed % DAILY_VERSES.length];
  const dailyHadith = HADITHS[daySeed % HADITHS.length] || HADITHS[0];
  const dailyDhikr = DAILY_ADHKAR_ROTATION[daySeed % DAILY_ADHKAR_ROTATION.length];
  const dailyGoodDeed = DAILY_GOOD_DEEDS[daySeed % DAILY_GOOD_DEEDS.length] || DAILY_GOOD_DEEDS[0];

  const [dhikrCount, setDhikrCount] = useState<number>(loadHomeDhikrCount);
  const [showTafsir, setShowTafsir] = useState(false);
  const [verseSaved, setVerseSaved] = useState<boolean>(() =>
    loadFavorites().some((f) => f.id === dailyVerse.id)
  );
  const [hadithSaved, setHadithSaved] = useState<boolean>(() =>
    loadFavorites().some((f) => f.id === `hadith_${dailyHadith.id}`)
  );
  const [isPlayingDailyVerse, setIsPlayingDailyVerse] = useState(false);
  const [hadithExpanded, setHadithExpanded] = useState(false);
  const [sharedToast, setSharedToast] = useState<string | null>(null);
  const verseAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    saveHomeDhikrCount(dhikrCount);
  }, [dhikrCount]);

  useEffect(() => {
    return () => {
      if (verseAudioRef.current) {
        verseAudioRef.current.pause();
        verseAudioRef.current = null;
      }
    };
  }, []);

  const handleToggleDailyVerseAudio = () => {
    if (isPlayingDailyVerse && verseAudioRef.current) {
      verseAudioRef.current.pause();
      verseAudioRef.current.currentTime = 0;
      setIsPlayingDailyVerse(false);
      return;
    }
    try {
      const audio = new Audio(
        `https://cdn.islamic.network/quran/audio/128/ar.alafasy/${dailyVerse.globalAyahNumber}.mp3`
      );
      verseAudioRef.current = audio;
      audio.onended = () => setIsPlayingDailyVerse(false);
      audio.onerror = () => {
        setIsPlayingDailyVerse(false);
        setSharedToast('تعذر تشغيل التلاوة بدون إنترنت');
        setTimeout(() => setSharedToast(null), 2500);
      };
      setIsPlayingDailyVerse(true);
      audio.play().catch(() => {
        setIsPlayingDailyVerse(false);
        setSharedToast('يرجى التحقق من الاتصال بالإنترنت لتشغيل التلاوة');
        setTimeout(() => setSharedToast(null), 2500);
      });
    } catch {
      setIsPlayingDailyVerse(false);
    }
  };

  const handleToggleSaveVerse = () => {
    const current = loadFavorites();
    const exists = current.some((f) => f.id === dailyVerse.id);
    const updated = exists
      ? current.filter((f) => f.id !== dailyVerse.id)
      : [
          ...current,
          {
            id: dailyVerse.id,
            type: 'verse' as const,
            title: dailyVerse.title,
            content: dailyVerse.text,
            timestamp: Date.now(),
          },
        ];
    saveFavorites(updated);
    setVerseSaved(!exists);
    onFavoritesChanged?.();
    setSharedToast(exists ? 'تمت إزالة الآية من المفضلة' : 'تم حفظ الآية في المفضلة ✓');
    setTimeout(() => setSharedToast(null), 2200);
  };

  const handleToggleSaveDailyHadith = () => {
    const favId = `hadith_${dailyHadith.id}`;
    const current = loadFavorites();
    const exists = current.some((f) => f.id === favId);
    const updated = exists
      ? current.filter((f) => f.id !== favId)
      : [
          ...current,
          {
            id: favId,
            type: 'hadith' as const,
            title: dailyHadith.title,
            subtitle: `${dailyHadith.source} · ${dailyHadith.narrator}`,
            content: `«${dailyHadith.text}»`,
            timestamp: Date.now(),
          },
        ];
    saveFavorites(updated);
    setHadithSaved(!exists);
    onFavoritesChanged?.();
    setSharedToast(exists ? 'تمت إزالة الحديث من المفضلة' : 'تم حفظ الحديث في المفضلة ✓');
    setTimeout(() => setSharedToast(null), 2200);
  };

  const completedCount = wirdTasks.filter((t) => t.completed).length;
  const progressPercent =
    wirdTasks.length > 0 ? Math.round((completedCount / wirdTasks.length) * 100) : 0;

  const prayerIcons: Record<string, string> = {
    fajr: '🌅',
    sunrise: '☀️',
    dhuhr: '☀️',
    asr: '🌤️',
    maghrib: '🌇',
    isha: '🌙',
  };

  const prayersList = [
    { key: 'fajr', label: 'الفجر', time: prayerTimes.fajr },
    { key: 'sunrise', label: 'الشروق', time: prayerTimes.sunrise },
    { key: 'dhuhr', label: 'الظهر', time: prayerTimes.dhuhr },
    { key: 'asr', label: 'العصر', time: prayerTimes.asr },
    { key: 'maghrib', label: 'المغرب', time: prayerTimes.maghrib },
    { key: 'isha', label: 'العشاء', time: prayerTimes.isha },
  ];

  const shortcuts = [
    { id: 'build_jannah', title: 'ابني جنتك', icon: Trees, color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60' },
    { id: 'memorize_quran', title: 'مصحفي بيحفظني', icon: Mic, color: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60' },
    { id: 'noor', title: 'نور', icon: Film, color: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60' },
    { id: 'daily_tasks', title: 'المهام اليومية', icon: Coins, color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60' },
    { id: 'quran', title: 'القرآن', icon: BookOpen, color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60' },
    { id: 'tasbeeh', title: 'السبحة', icon: Sparkles, color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60' },
    { id: 'azkar', title: 'الأذكار', icon: Bookmark, color: 'text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60' },
    { id: 'qibla', title: 'القبلة', icon: Compass, color: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/60' },
    { id: 'recitations', title: 'التلاوات', icon: Headphones, color: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60' },
    { id: 'radio', title: 'الإذاعة', icon: Radio, color: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60' },
    { id: 'quizzes', title: 'الاختبارات', icon: HelpCircle, color: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60' },
    { id: 'salawat', title: 'الصلاة على النبي', icon: Heart, color: 'text-pink-600 dark:text-pink-400 bg-pink-50 dark:bg-pink-950/60' },
  ];

  const handleShare = (text: string) => {
    if (navigator.share) {
      navigator.share({ title: 'يلا صلي', text }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(text);
      setSharedToast('تم نسخ النص للمشاركة بنجاح');
      setTimeout(() => setSharedToast(null), 2500);
    }
  };

  const handleDhikrTap = () => {
    playBeadClick();
    triggerHaptic(20);
    setDhikrCount((prev) => {
      const next = prev + 1;
      if (next === 33 || next === 100) {
        playCompletionChime();
      }
      return next;
    });
  };

  return (
    <div className="space-y-6 pb-28 pt-0">
      {/* Toast feedback */}
      {sharedToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] bg-slate-900 text-white text-xs px-4 py-2 rounded-full shadow-lg text-center">
          {sharedToast}
        </div>
      )}

      {/* ② و ③ مشهد الصلاة الرئيسي ممتد بعرض الشاشة ومن تحت الشريط العلوي بشكل مدمج */}
      <section className="prayer-full-bleed relative overflow-hidden -mt-20 pt-20 pb-4 sm:pb-5 rounded-b-3xl shadow-xl text-white bg-slate-950 transform-gpu group">
        <img
          src={dynamicAtmosphereImg}
          alt="جو الصلاة اليوم"
          referrerPolicy="no-referrer"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover opacity-80 group-hover:scale-105 transition-all duration-700"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-emerald-950/35 to-emerald-950/90" />
        <div className="absolute inset-0 bg-islamic-pattern opacity-10 pointer-events-none" />

        <div className="relative z-10 w-full max-w-4xl mx-auto px-3 sm:px-4 pt-2.5 space-y-3">
          {/* Top header row inside full-bleed prayer hero */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs text-emerald-100 bg-emerald-950/65 backdrop-blur-md px-3 py-1 rounded-full border border-emerald-500/40 min-w-0 max-w-full shadow-md">
              <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">{currentCity.name}</span>
              <span className="text-emerald-200/80 shrink-0">({currentCity.country})</span>
            </div>

            <button
              type="button"
              onClick={onOpenAllPrayers}
              className="text-xs text-amber-300 hover:text-amber-200 font-semibold flex items-center gap-1 bg-black/45 backdrop-blur-md hover:bg-black/60 px-3 py-1 rounded-full transition-colors shrink-0 shadow-md border border-amber-400/35 cursor-pointer"
            >
              <span>كل المواقيت</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Center Next Prayer Focal Anchor */}
          <div className="text-center py-1">
            <span className="text-xs tracking-wider text-emerald-100/95 font-semibold block mb-0.5 drop-shadow">
              {nextPrayer.name === 'sunrise' ? '☀️ موعد الشروق القادم' : '🕌 الصلاة القادمة'}
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white font-cairo drop-shadow-lg">
              {nextPrayer.name === 'sunrise' ? 'الشروق (نهاية وقت الفجر)' : nextPrayer.nameArabic}
            </h2>
            <div className="text-lg sm:text-xl font-bold text-amber-300 mt-0.5 tabular-nums drop-shadow">
              الساعة {formatPrayerTime(nextPrayer.time, timeFormat)}
            </div>

            {/* Countdown badge */}
            <div className="inline-flex items-center gap-2 mt-2.5 px-4 py-1 rounded-full bg-emerald-950/75 backdrop-blur-md border border-emerald-400/50 shadow-lg">
              <Clock className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-xs text-emerald-100">
                {nextPrayer.name === 'sunrise' ? 'متبقي على الشروق:' : 'متبقي على الصلاة:'}
              </span>
              <LivePrayerCountdownText
                prayerTimes={prayerTimes}
                activePrayerKey={nextPrayer.name}
                timezoneHours={currentCity.timezone}
                timezoneName={currentCity.timezoneName}
                onPrayerChanged={setLocalNextPrayer}
              />
            </div>
          </div>

          {/* ③ شريط الصلوات الخمس جنباً إلى جنب في أسفل مشهد الصلاة */}
          <div className="rounded-2xl bg-emerald-950/55 backdrop-blur-md border border-white/15 p-2 sm:p-2.5 shadow-xl">
            <div className="flex flex-row overflow-x-auto gap-1.5 sm:gap-2 py-0.5 px-0.5 scrollbar-none snap-x items-center justify-between">
              {prayersList.map((p) => {
                const isNext = p.key === nextPrayer.name;
                const isPlayingThis = activeAdhanPrayerKey === p.key;
                const isPreviewingThis = previewPrayerKey === p.key;
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => {
                      if (p.key === 'sunrise') {
                        setPreviewPrayerKey((prev) => (prev === 'sunrise' ? null : 'sunrise'));
                        return;
                      }
                      setPreviewPrayerKey(isPlayingThis ? null : p.key);
                      onPlayAdhan(p.label);
                    }}
                    title={
                      p.key === 'sunrise'
                        ? 'عرض صورة وقت الشروق'
                        : isPlayingThis
                        ? `إيقاف أذان ${p.label}`
                        : `عرض صورة واستماع لأذان ${p.label}`
                    }
                    className={`flex-1 min-w-[62px] sm:min-w-[84px] py-2 px-1.5 rounded-xl transition-all flex flex-col items-center justify-between relative snap-center cursor-pointer ${
                      isPlayingThis
                        ? 'bg-amber-500 text-emerald-950 font-bold shadow-lg ring-2 ring-amber-300 scale-[1.03]'
                        : isPreviewingThis
                        ? 'bg-emerald-500/80 text-white font-bold shadow-lg ring-2 ring-amber-200/80 scale-[1.02]'
                        : isNext
                        ? 'bg-emerald-600/95 text-white font-bold shadow-lg ring-2 ring-amber-300/70 scale-[1.03]'
                        : 'bg-white/10 hover:bg-white/20 text-white border border-white/10'
                    }`}
                  >
                    <span className="text-base sm:text-lg mb-0.5">
                      {isPlayingThis ? '🔊' : prayerIcons[p.key] || '🕌'}
                    </span>
                    <span
                      className={`text-[11px] sm:text-xs font-bold truncate w-full ${
                        isPlayingThis ? 'text-emerald-950' : 'text-white'
                      }`}
                    >
                      {p.label}
                    </span>
                    <span
                      className={`text-[10px] sm:text-xs font-semibold tabular-nums truncate max-w-full ${
                        isPlayingThis
                          ? 'text-emerald-950'
                          : isNext
                          ? 'text-amber-300'
                          : 'text-emerald-100/90'
                      }`}
                    >
                      {formatPrayerTime(p.time, timeFormat)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* PWA In-App Install Prompt Banner */}
      <PWAInstallBanner />

      {/* ④ الخدمات السريعة */}
      <section>
        <div className="flex items-center justify-between gap-2 flex-wrap mb-3 px-1">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            الخدمات السريعة
          </h3>
          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
            كل ما تحتاجه في مكان واحد
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {shortcuts.map((sc) => {
            const Icon = sc.icon;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onNavigate(sc.id)}
                className="min-w-0 flex flex-col items-center justify-start py-2 px-1 sm:py-2.5 sm:px-2 islamic-inner-box shadow-sm transition-all hover:scale-[1.03] active:scale-[0.98]"
              >
                <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center mb-1 shrink-0 ${sc.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-[10px] sm:text-[11px] font-bold text-slate-800 dark:text-slate-200 leading-tight line-clamp-2 w-full text-center">
                  {sc.title}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* ⑤ بطاقة وردك اليومي */}
      <section className="islamic-card p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">🌿</span>
            <div>
              <h3 className="text-base font-bold text-emerald-950 dark:text-emerald-100">
                وردك اليومي
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {completedCount} من {wirdTasks.length} مهام منجزة
              </p>
            </div>
          </div>

          <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/70 px-3 py-1 rounded-full">
            {progressPercent}%
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 mb-4 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Tasks List */}
        <div className="space-y-2">
          {wirdTasks.map((task) => (
            <button
              key={task.id}
              type="button"
              onClick={() => onToggleWirdTask(task.id)}
              className={`w-full flex items-center justify-between p-3 rounded-xl border text-right transition-all ${
                task.completed
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                  : 'bg-slate-50/70 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-800 hover:border-emerald-300'
              }`}
            >
              <div className="flex items-center gap-3">
                {task.completed ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <Circle className="w-5 h-5 text-slate-400 shrink-0" />
                )}
                <div>
                  <span
                    className={`text-xs sm:text-sm font-semibold block ${
                      task.completed ? 'line-through text-slate-400 dark:text-slate-500' : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {task.title}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                    {task.desc}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>

        <p className="text-center text-xs text-emerald-700 dark:text-emerald-400/90 font-medium mt-3 italic">
          «استمر في الخير، ولو بالقليل؛ فأحب الأعمال إلى الله أدومها وإن قل»
        </p>
      </section>

      {/* ⑥ آية اليوم */}
      <section className="islamic-card p-5">
        <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
          <div className="flex items-center gap-2">
            <span className="text-amber-500 text-lg">✨</span>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              آية اليوم
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            {dailyVerse.title}
          </span>
        </div>

        <blockquote className="font-quran text-lg sm:text-xl text-emerald-950 dark:text-emerald-100 leading-loose text-center py-2 px-2 bg-emerald-50/40 dark:bg-emerald-950/20 rounded-2xl border border-emerald-100/50 dark:border-emerald-900/30">
          {dailyVerse.text}
        </blockquote>

        {showTafsir && (
          <div className="mt-3 p-3 rounded-xl bg-amber-50 dark:bg-slate-800/80 border border-amber-200/50 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 leading-relaxed animate-fadeIn">
            <strong className="block text-amber-800 dark:text-amber-300 mb-1">التفسير الميسر:</strong>
            {dailyVerse.tafsir}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 flex-wrap mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleToggleDailyVerseAudio}
              className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors ${
                isPlayingDailyVerse
                  ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                  : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
              }`}
            >
              {isPlayingDailyVerse ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>إيقاف التلاوة</span>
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
              onClick={() => setShowTafsir(!showTafsir)}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition-colors"
            >
              {showTafsir ? 'إخفاء التفسير' : 'التفسير'}
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleToggleSaveVerse}
              className={`p-2 rounded-lg text-slate-500 hover:text-amber-500 transition-colors ${verseSaved ? 'text-amber-500' : ''}`}
              title="حفظ في المفضلة"
            >
              <Bookmark className={`w-4 h-4 ${verseSaved ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => handleShare(`${dailyVerse.text} (${dailyVerse.title}) - تطبيق يلا صلي`)}
              className="p-2 rounded-lg text-slate-500 hover:text-emerald-600 transition-colors"
              title="مشاركة"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* ⑦ حديث اليوم */}
      <section className="islamic-card p-5">
        <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
          <div className="flex items-center gap-2">
            <span className="text-emerald-600 text-lg">📜</span>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              حديث اليوم: {dailyHadith.title}
            </h3>
          </div>
          <span className="text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 rounded-md">
            {dailyHadith.source}
          </span>
        </div>

        <p className="text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-200 leading-relaxed font-cairo">
          «{dailyHadith.text}»
        </p>

        <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          راوي الحديث: {dailyHadith.narrator}
        </div>

        {hadithExpanded && (
          <div className="mt-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-700 dark:text-slate-300 leading-relaxed border border-slate-200/50 dark:border-slate-700">
            <strong className="block text-emerald-800 dark:text-emerald-300 mb-1">الشرح المبسط:</strong>
            {dailyHadith.explanation}
          </div>
        )}

        <div className="flex items-center justify-between mt-3 pt-2">
          <button
            type="button"
            onClick={() => setHadithExpanded(!hadithExpanded)}
            className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            {hadithExpanded ? 'عرض أقل' : 'اقرأ المزيد والشرح'}
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleToggleSaveDailyHadith}
              title="حفظ في المفضلة"
              className={`p-1.5 rounded-lg text-slate-500 hover:text-amber-500 transition-colors ${hadithSaved ? 'text-amber-500' : ''}`}
            >
              <Bookmark className={`w-4 h-4 ${hadithSaved ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => handleShare(`«${dailyHadith.text}» (${dailyHadith.source}) - تطبيق يلا صلي`)}
              title="مشاركة"
              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 transition-colors"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* ⑧ ذكر اليوم التفاعلي */}
      <section className="bg-gradient-to-r from-emerald-50 via-teal-50 to-amber-50/50 dark:from-slate-900 dark:to-emerald-950/40 rounded-3xl p-5 border border-amber-400/20 dark:border-emerald-900/40 shadow-sm relative overflow-hidden">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
            <span>🌸</span> ذكر اليوم
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            الهدف: ٣٣ مرة
          </span>
        </div>

        <div className="text-center py-2">
          <h4 className="text-xl sm:text-2xl font-extrabold text-emerald-950 dark:text-emerald-100 font-cairo mb-2">
            {dailyDhikr.text}
          </h4>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm mx-auto">
            {dailyDhikr.virtue}
          </p>
        </div>

        <div className="flex items-center justify-center gap-4 mt-3">
          <button
            type="button"
            onClick={handleDhikrTap}
            className="px-6 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md shadow-emerald-700/20 active:scale-95 transition-all flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>تسبيح ({toArabicDigits(dhikrCount)})</span>
          </button>
          {dhikrCount > 0 && (
            <button
              type="button"
              onClick={() => setDhikrCount(0)}
              className="text-xs text-slate-500 hover:text-rose-500"
            >
              تصفير
            </button>
          )}
        </div>
      </section>

      {/* ⑨ آخر ما قرأت */}
      <section className="islamic-card p-4 sm:p-5 flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <span className="text-xs text-slate-500 dark:text-slate-400 block">
              آخر ما قرأت في المصحف
            </span>
            <h4 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              سورة {lastReadSurahName}
            </h4>
            <span className="text-xs text-emerald-600 dark:text-emerald-400">
              الآية رقم {toArabicDigits(lastReadAyahNumber)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('quran')}
          className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-bold hover:bg-slate-800 transition-colors shrink-0"
        >
          متابعة القراءة
        </button>
      </section>

      {/* ⑩ اقتراح اليوم (عمل صالح) */}
      <section className="islamic-card p-5">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-lg">✨</span>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            عمل صالح اليوم
          </h3>
        </div>
        <h4 className="text-base font-bold text-emerald-800 dark:text-emerald-300 mb-1">
          {dailyGoodDeed.title}
        </h4>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
          {dailyGoodDeed.desc}
        </p>
        <div className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
          <strong>الدليل:</strong> {dailyGoodDeed.daleel}
        </div>
      </section>
    </div>
  );
};
