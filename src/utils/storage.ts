import {
  AdhanAlertMode,
  CustomLocationInfo,
  LocationMode,
  PostAdhanDuaSettings,
  PrayerAdhanModeSettings,
  PrayerAdhanToggleSettings,
  PrayerMuezzinSettings,
  PrePrayerAlertSettings,
  QuranBookmark,
  QuranWirdReminderSettings,
  WirdTask,
} from '../types';
import { getLocalDateKey } from './prayerMath';

const STORAGE_KEYS = {
  SETTINGS: 'yalla_salli_settings',
  WIRD: 'yalla_salli_wird_state',
  LAST_READ: 'yalla_salli_last_read',
  FAVORITES: 'yalla_salli_favorites',
  BOOKMARKS: 'yalla_salli_bookmarks',
  TASBEEH: 'yalla_salli_tasbeeh',
  SALAWAT: 'yalla_salli_salawat',
  KHATMA: 'yalla_salli_khatma',
  PRAYER_COMMITMENT: 'yalla_salli_prayer_commitment',
  AZKAR_COUNTS: 'yalla_salli_azkar_counts',
  HOME_DHIKR: 'yalla_salli_home_dhikr',
  READ_PROPHETS: 'yalla_salli_read_prophets',
  KIDS_PROGRESS: 'yalla_salli_kids_progress',
};

export const DEFAULT_PRAYER_MUEZZINS: PrayerMuezzinSettings = {
  fajr: 'nasr_eldin_tobar',
  dhuhr: 'makkah_ali_mulla',
  asr: 'madinah_essam_bukhari',
  maghrib: 'abdulbasit',
  isha: 'alafasy',
};

export const DEFAULT_PRE_PRAYER_ALERTS: PrePrayerAlertSettings = {
  fajr: true,
  dhuhr: true,
  asr: true,
  maghrib: true,
  isha: true,
  minutesBefore: 15,
};

export const DEFAULT_ADHAN_ENABLED: PrayerAdhanToggleSettings = {
  fajr: true,
  dhuhr: true,
  asr: true,
  maghrib: true,
  isha: true,
};

export const DEFAULT_ADHAN_MODES: PrayerAdhanModeSettings = {
  fajr: 'full',
  dhuhr: 'full',
  asr: 'full',
  maghrib: 'full',
  isha: 'full',
};

export const DEFAULT_POST_ADHAN_DUA: PostAdhanDuaSettings = {
  enabled: true,
  selectedDuaId: 'wasilah',
  showAfterPrayerEnd: true,
};

export const DEFAULT_QURAN_WIRD_REMINDER: QuranWirdReminderSettings = {
  enabled: true,
  time: '20:00',
};

export interface AppSettings {
  theme: 'light' | 'dark' | 'system';
  cityName: string;
  locationMode: LocationMode;
  customLocation: CustomLocationInfo | null;
  calcMethod: string;
  fontSize: 'small' | 'medium' | 'large';
  soundEnabled: boolean;
  vibrateEnabled: boolean;
  reciterId: string;
  notificationsEnabled: boolean;
  timeFormat: '12h' | '24h';
  prayerMuezzins: PrayerMuezzinSettings;
  prePrayerAlerts: PrePrayerAlertSettings;
  adhanEnabled: PrayerAdhanToggleSettings;
  adhanModes: PrayerAdhanModeSettings;
  postAdhanDua: PostAdhanDuaSettings;
  quranWirdReminder: QuranWirdReminderSettings;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  cityName: 'القاهرة',
  locationMode: 'city',
  customLocation: null,
  calcMethod: 'egypt',
  fontSize: 'medium',
  soundEnabled: true,
  vibrateEnabled: true,
  reciterId: 'alafasy',
  notificationsEnabled: true,
  timeFormat: '12h',
  prayerMuezzins: DEFAULT_PRAYER_MUEZZINS,
  prePrayerAlerts: DEFAULT_PRE_PRAYER_ALERTS,
  adhanEnabled: DEFAULT_ADHAN_ENABLED,
  adhanModes: DEFAULT_ADHAN_MODES,
  postAdhanDua: DEFAULT_POST_ADHAN_DUA,
  quranWirdReminder: DEFAULT_QURAN_WIRD_REMINDER,
};

function sanitizeAdhanMode(val: unknown, fallbackBool: boolean): AdhanAlertMode {
  if (val === 'full' || val === 'silent' || val === 'off') return val;
  return fallbackBool ? 'full' : 'off';
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);

    const mergedAdhanEnabled: PrayerAdhanToggleSettings = {
      ...DEFAULT_ADHAN_ENABLED,
      ...(parsed.adhanEnabled || {}),
    };

    const rawModes = parsed.adhanModes || {};
    const mergedAdhanModes: PrayerAdhanModeSettings = {
      fajr: sanitizeAdhanMode(rawModes.fajr, mergedAdhanEnabled.fajr),
      dhuhr: sanitizeAdhanMode(rawModes.dhuhr, mergedAdhanEnabled.dhuhr),
      asr: sanitizeAdhanMode(rawModes.asr, mergedAdhanEnabled.asr),
      maghrib: sanitizeAdhanMode(rawModes.maghrib, mergedAdhanEnabled.maghrib),
      isha: sanitizeAdhanMode(rawModes.isha, mergedAdhanEnabled.isha),
    };

    // Keep legacy adhanEnabled synced with adhanModes (mode !== 'off')
    const syncedAdhanEnabled: PrayerAdhanToggleSettings = {
      fajr: mergedAdhanModes.fajr !== 'off',
      dhuhr: mergedAdhanModes.dhuhr !== 'off',
      asr: mergedAdhanModes.asr !== 'off',
      maghrib: mergedAdhanModes.maghrib !== 'off',
      isha: mergedAdhanModes.isha !== 'off',
    };

    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      locationMode: parsed.locationMode === 'gps' && parsed.customLocation ? 'gps' : 'city',
      customLocation: parsed.customLocation || null,
      timeFormat: parsed.timeFormat || '12h',
      prayerMuezzins: {
        ...DEFAULT_PRAYER_MUEZZINS,
        ...(parsed.prayerMuezzins || {}),
      },
      prePrayerAlerts: {
        ...DEFAULT_PRE_PRAYER_ALERTS,
        ...(parsed.prePrayerAlerts || {}),
      },
      adhanEnabled: syncedAdhanEnabled,
      adhanModes: mergedAdhanModes,
      postAdhanDua: {
        ...DEFAULT_POST_ADHAN_DUA,
        ...(parsed.postAdhanDua || {}),
      },
      quranWirdReminder: {
        ...DEFAULT_QURAN_WIRD_REMINDER,
        ...(parsed.quranWirdReminder || {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

export const INITIAL_WIRD_TASKS: WirdTask[] = [
  { id: 'quran', title: 'قراءة القرآن الكريم', desc: 'تلاوة جزء أو وردك اليومي بتدبر', completed: false },
  { id: 'azkar_sabah', title: 'أذكار الصباح والمساء', desc: 'تحصين النفس والذكر اليومي', completed: false },
  { id: 'istighfar', title: 'الاستغفار (١٠٠ مرة)', desc: 'استغفر الله العظيم وأتوب إليه', completed: false },
  { id: 'salawat', title: 'الصلاة على النبي ﷺ (١٠٠ مرة)', desc: 'اللهم صلّ وسلم على نبينا محمد', completed: false },
  { id: 'hadith', title: 'مراجعة وتدبر حديث نبوي', desc: 'العمل بسنة المصطفى صلى الله عليه وسلم', completed: false },
];

export interface DailyWirdState {
  date: string;
  tasks: WirdTask[];
}

export function loadDailyWird(): DailyWirdState {
  const todayStr = getLocalDateKey();
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.WIRD);
    if (raw) {
      const parsed: DailyWirdState = JSON.parse(raw);
      if (parsed.date === todayStr) {
        return parsed;
      }
    }
  } catch {
    // Reset
  }
  // New day reset
  const fresh: DailyWirdState = {
    date: todayStr,
    tasks: INITIAL_WIRD_TASKS.map((t) => ({ ...t, completed: false })),
  };
  saveDailyWird(fresh);
  return fresh;
}

export function saveDailyWird(state: DailyWirdState): void {
  try {
    localStorage.setItem(STORAGE_KEYS.WIRD, JSON.stringify(state));
  } catch {
    // Ignore
  }
}

export interface LastReadInfo {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  pageNumber: number;
  timestamp: number;
}

export const DEFAULT_LAST_READ: LastReadInfo = {
  surahNumber: 1,
  surahName: 'الفاتحة',
  ayahNumber: 1,
  pageNumber: 1,
  timestamp: Date.now(),
};

export function loadLastRead(): LastReadInfo {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LAST_READ);
    if (!raw) return DEFAULT_LAST_READ;
    return JSON.parse(raw);
  } catch {
    return DEFAULT_LAST_READ;
  }
}

export function saveLastRead(info: LastReadInfo): void {
  try {
    localStorage.setItem(STORAGE_KEYS.LAST_READ, JSON.stringify(info));
  } catch {
    // Ignore
  }
}

export function loadQuranBookmarks(): QuranBookmark[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.BOOKMARKS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveQuranBookmarks(bookmarks: QuranBookmark[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.BOOKMARKS, JSON.stringify(bookmarks));
  } catch {
    // Ignore
  }
}

export interface FavoriteItem {
  id: string;
  type: 'verse' | 'hadith' | 'dhikr' | 'prophet' | 'asma';
  title: string;
  subtitle?: string;
  content: string;
  timestamp: number;
}

export function loadFavorites(): FavoriteItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FAVORITES);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveFavorites(favs: FavoriteItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify(favs));
  } catch {
    // Ignore
  }
}

export interface TasbeehHistoryItem {
  date: string; // YYYY-MM-DD
  dayName: string; // e.g. السبت، الأحد...
  count: number;
  goal: number;
}

export interface TasbeehData {
  count: number;
  totalToday: number;
  currentDhikrIndex: number;
  target: number; // e.g. 33, 100 per cycle
  dailyGoal: number; // e.g. 300 or 500 per day
  hapticStrength: 'subtle' | 'medium' | 'strong';
  lastActiveDate: string;
  history: TasbeehHistoryItem[];
  ownedTasbeehIds?: string[];
  equippedTasbeehId?: string;
}

const ARABIC_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export function getTodayDateStr(): string {
  return getLocalDateKey();
}

export function getDayArabicName(dateObj: Date): string {
  return ARABIC_DAYS[dateObj.getDay()];
}

function generateInitialHistory(dailyGoal: number): TasbeehHistoryItem[] {
  const result: TasbeehHistoryItem[] = [];
  const baseDate = new Date();
  
  // Seed past 6 days with realistic numbers for a rich first impression
  const sampleCounts = [180, 310, 250, 420, 290, 340];
  
  for (let i = 6; i >= 1; i--) {
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() - i);
    result.push({
      date: d.toISOString().slice(0, 10),
      dayName: getDayArabicName(d),
      count: sampleCounts[6 - i] || 250,
      goal: dailyGoal,
    });
  }

  // Today
  result.push({
    date: baseDate.toISOString().slice(0, 10),
    dayName: 'اليوم',
    count: 66,
    goal: dailyGoal,
  });

  return result;
}

export function loadTasbeehData(): TasbeehData {
  const todayStr = getTodayDateStr();
  const defaultGoal = 300;

  const defaults: TasbeehData = {
    count: 0,
    totalToday: 66,
    currentDhikrIndex: 0,
    target: 33,
    dailyGoal: defaultGoal,
    hapticStrength: 'medium',
    lastActiveDate: todayStr,
    history: generateInitialHistory(defaultGoal),
    ownedTasbeehIds: ['tasbeeh_starter_emerald'],
    equippedTasbeehId: 'tasbeeh_starter_emerald',
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TASBEEH);
    if (!raw) return defaults;
    const parsed: TasbeehData = JSON.parse(raw);

    // Merge defaults
    const ownedSet = new Set<string>([
      'tasbeeh_starter_emerald',
      ...(Array.isArray(parsed.ownedTasbeehIds) ? parsed.ownedTasbeehIds : []),
    ]);
    const merged: TasbeehData = {
      ...defaults,
      ...parsed,
      dailyGoal: parsed.dailyGoal || defaultGoal,
      hapticStrength: parsed.hapticStrength || 'medium',
      history: parsed.history && parsed.history.length > 0 ? parsed.history : generateInitialHistory(parsed.dailyGoal || defaultGoal),
      ownedTasbeehIds: Array.from(ownedSet),
      equippedTasbeehId: parsed.equippedTasbeehId || 'tasbeeh_starter_emerald',
    };

    // If day changed, reset today's round & add new day to history if needed
    if (merged.lastActiveDate !== todayStr) {
      merged.lastActiveDate = todayStr;
      merged.totalToday = 0;
      merged.count = 0;

      // Ensure today exists in history
      const existsToday = merged.history.some((h) => h.date === todayStr);
      if (!existsToday) {
        merged.history.push({
          date: todayStr,
          dayName: 'اليوم',
          count: 0,
          goal: merged.dailyGoal,
        });
        // Keep only last 14 days
        if (merged.history.length > 14) {
          merged.history = merged.history.slice(-14);
        }
      }
    }

    return merged;
  } catch {
    return defaults;
  }
}

export function saveTasbeehData(data: TasbeehData): void {
  try {
    localStorage.setItem(STORAGE_KEYS.TASBEEH, JSON.stringify(data));
  } catch {
    // Ignore
  }
}

export interface SalawatData {
  count: number;
  totalToday: number;
  target: number;
  history: { date: string; count: number }[];
}

export function loadSalawatData(): SalawatData {
  const defaults: SalawatData = {
    count: 0,
    totalToday: 0,
    target: 100,
    history: [],
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SALAWAT);
    return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
  } catch {
    return defaults;
  }
}

export function saveSalawatData(data: SalawatData): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SALAWAT, JSON.stringify(data));
  } catch {
    // Ignore
  }
}

export interface KhatmaPlan {
  id?: string;
  isActive?: boolean;
  targetDays: number;
  currentPage: number;
  totalPages: number;
  startDate: string;
  startSurahNumber?: number;
  startSurahName?: string;
  startPage?: number;
  currentAyahGlobal?: number;
  pagesPerDay?: number;
  reminderEnabled?: boolean;
  reminderTime?: string; // HH:MM
  completedWirdsCount?: number;
  lastCompletedDate?: string;
  isFinished?: boolean;
}

export function loadKhatmaPlan(): KhatmaPlan {
  const defaults: KhatmaPlan = {
    id: 'khatma_default',
    isActive: false,
    targetDays: 30,
    currentPage: 1,
    totalPages: 604,
    startDate: new Date().toISOString().slice(0, 10),
    startSurahNumber: 1,
    startSurahName: 'الفاتحة',
    startPage: 1,
    currentAyahGlobal: 1,
    pagesPerDay: 21,
    reminderEnabled: true,
    reminderTime: '20:00',
    completedWirdsCount: 0,
    isFinished: false,
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.KHATMA);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<KhatmaPlan>;
    return {
      ...defaults,
      ...parsed,
      targetDays: Math.max(1, Number(parsed.targetDays) || 30),
      currentPage: Math.max(1, Math.min(604, Number(parsed.currentPage) || 1)),
      currentAyahGlobal: Math.max(1, Math.min(6237, Number(parsed.currentAyahGlobal) || 1)),
      pagesPerDay: Math.max(1, Number(parsed.pagesPerDay) || Math.ceil((604 - (Number(parsed.startPage) || 1) + 1) / (Number(parsed.targetDays) || 30))),
    };
  } catch {
    return defaults;
  }
}

export function saveKhatmaPlan(plan: KhatmaPlan): void {
  try {
    localStorage.setItem(STORAGE_KEYS.KHATMA, JSON.stringify(plan));
  } catch {
    // Ignore
  }
}

export type FivePrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface PrayerCommitmentDay {
  date: string; // YYYY-MM-DD
  dayName: string;
  fajr: boolean;
  dhuhr: boolean;
  asr: boolean;
  maghrib: boolean;
  isha: boolean;
}

function generateInitialPrayerCommitmentHistory(): PrayerCommitmentDay[] {
  const result: PrayerCommitmentDay[] = [];
  const baseDate = new Date();
  // Realistic 29 previous days + today so weekly & monthly Recharts graphs are rich from day 1
  const patterns: [boolean, boolean, boolean, boolean, boolean][] = [
    [true, true, true, true, true],
    [false, true, true, true, true],
    [true, true, true, true, true],
    [true, true, false, true, true],
    [true, true, true, true, true],
    [true, true, true, true, false],
    [true, true, true, true, true],
  ];

  for (let i = 29; i >= 1; i--) {
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() - i);
    const pattern = patterns[(29 - i) % patterns.length];
    result.push({
      date: d.toISOString().slice(0, 10),
      dayName: getDayArabicName(d),
      fajr: pattern[0],
      dhuhr: pattern[1],
      asr: pattern[2],
      maghrib: pattern[3],
      isha: pattern[4],
    });
  }

  result.push({
    date: getTodayDateStr(),
    dayName: 'اليوم',
    fajr: true,
    dhuhr: true,
    asr: false,
    maghrib: false,
    isha: false,
  });

  return result;
}

export function loadPrayerCommitmentHistory(): PrayerCommitmentDay[] {
  const todayStr = getTodayDateStr();
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PRAYER_COMMITMENT);
    let history: PrayerCommitmentDay[] = raw
      ? JSON.parse(raw)
      : generateInitialPrayerCommitmentHistory();

    if (!Array.isArray(history) || history.length === 0) {
      history = generateInitialPrayerCommitmentHistory();
    }

    // Ensure today exists and previous 'اليوم' label is updated to weekday name
    const hasToday = history.some((h) => h.date === todayStr);
    if (!hasToday) {
      history = history.map((h) =>
        h.dayName === 'اليوم'
          ? { ...h, dayName: getDayArabicName(new Date(h.date)) }
          : h
      );
      history.push({
        date: todayStr,
        dayName: 'اليوم',
        fajr: false,
        dhuhr: false,
        asr: false,
        maghrib: false,
        isha: false,
      });
      if (history.length > 35) {
        history = history.slice(-35);
      }
      savePrayerCommitmentHistory(history);
    }

    return history;
  } catch {
    return generateInitialPrayerCommitmentHistory();
  }
}

export function savePrayerCommitmentHistory(history: PrayerCommitmentDay[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.PRAYER_COMMITMENT, JSON.stringify(history));
  } catch {
    // Ignore
  }
}

export function togglePrayerCommitmentForDate(
  history: PrayerCommitmentDay[],
  dateStr: string,
  prayerKey: FivePrayerKey
): PrayerCommitmentDay[] {
  const updated = history.map((entry) =>
    entry.date === dateStr
      ? { ...entry, [prayerKey]: !entry[prayerKey] }
      : entry
  );
  savePrayerCommitmentHistory(updated);
  return updated;
}

export interface DailyAzkarCountsState {
  date: string;
  counts: Record<string, number>;
}

export function loadAzkarCounts(): Record<string, number> {
  const todayStr = getTodayDateStr();
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AZKAR_COUNTS);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as DailyAzkarCountsState;
    if (parsed && parsed.date === todayStr && parsed.counts && typeof parsed.counts === 'object') {
      return parsed.counts;
    }
    return {};
  } catch {
    return {};
  }
}

export function saveAzkarCounts(counts: Record<string, number>): void {
  try {
    const payload: DailyAzkarCountsState = {
      date: getTodayDateStr(),
      counts,
    };
    localStorage.setItem(STORAGE_KEYS.AZKAR_COUNTS, JSON.stringify(payload));
  } catch {
    // Ignore
  }
}

export function loadHomeDhikrCount(): number {
  const todayStr = getTodayDateStr();
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.HOME_DHIKR);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as { date?: string; count?: number };
    return parsed?.date === todayStr && typeof parsed.count === 'number' ? parsed.count : 0;
  } catch {
    return 0;
  }
}

export function saveHomeDhikrCount(count: number): void {
  try {
    localStorage.setItem(
      STORAGE_KEYS.HOME_DHIKR,
      JSON.stringify({ date: getTodayDateStr(), count })
    );
  } catch {
    // Ignore
  }
}

export function loadReadProphets(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.READ_PROPHETS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveReadProphets(ids: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.READ_PROPHETS, JSON.stringify(ids));
  } catch {
    // Ignore
  }
}

export function loadKidsProgress(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.KIDS_PROGRESS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveKidsProgress(ids: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.KIDS_PROGRESS, JSON.stringify(ids));
  } catch {
    // Ignore
  }
}

export interface UserDataSnapshot {
  settings?: AppSettings;
  dailyWird?: DailyWirdState;
  lastRead?: LastReadInfo;
  favorites?: FavoriteItem[];
  bookmarks?: QuranBookmark[];
  tasbeeh?: TasbeehData;
  salawat?: SalawatData;
  khatma?: KhatmaPlan;
  prayerCommitment?: PrayerCommitmentDay[];
  azkarCounts?: DailyAzkarCountsState;
  homeDhikrCount?: { date: string; count: number };
  readProphets?: string[];
  kidsProgress?: string[];
  syncedAtMs?: number;
}

export function exportUserDataSnapshot(): UserDataSnapshot {
  const safeParse = <T,>(key: string): T | undefined => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : undefined;
    } catch {
      return undefined;
    }
  };

  return {
    settings: loadSettings(),
    dailyWird: loadDailyWird(),
    lastRead: loadLastRead(),
    favorites: loadFavorites(),
    bookmarks: loadQuranBookmarks(),
    tasbeeh: loadTasbeehData(),
    salawat: loadSalawatData(),
    khatma: loadKhatmaPlan(),
    prayerCommitment: loadPrayerCommitmentHistory(),
    azkarCounts: safeParse<DailyAzkarCountsState>(STORAGE_KEYS.AZKAR_COUNTS),
    homeDhikrCount: safeParse<{ date: string; count: number }>(STORAGE_KEYS.HOME_DHIKR),
    readProphets: loadReadProphets(),
    kidsProgress: loadKidsProgress(),
  };
}

export function applyUserDataSnapshot(snapshot: UserDataSnapshot): void {
  if (!snapshot || typeof snapshot !== 'object') return;
  try {
    if (snapshot.settings) {
      saveSettings({ ...DEFAULT_SETTINGS, ...snapshot.settings });
    }
    if (snapshot.dailyWird) {
      saveDailyWird(snapshot.dailyWird);
    }
    if (snapshot.lastRead) {
      saveLastRead(snapshot.lastRead);
    }
    if (Array.isArray(snapshot.favorites)) {
      saveFavorites(snapshot.favorites);
    }
    if (Array.isArray(snapshot.bookmarks)) {
      saveQuranBookmarks(snapshot.bookmarks);
    }
    if (snapshot.tasbeeh) {
      saveTasbeehData(snapshot.tasbeeh);
    }
    if (snapshot.salawat) {
      saveSalawatData(snapshot.salawat);
    }
    if (snapshot.khatma) {
      saveKhatmaPlan(snapshot.khatma);
    }
    if (Array.isArray(snapshot.prayerCommitment)) {
      savePrayerCommitmentHistory(snapshot.prayerCommitment);
    }
    if (snapshot.azkarCounts) {
      localStorage.setItem(STORAGE_KEYS.AZKAR_COUNTS, JSON.stringify(snapshot.azkarCounts));
    }
    if (snapshot.homeDhikrCount) {
      localStorage.setItem(STORAGE_KEYS.HOME_DHIKR, JSON.stringify(snapshot.homeDhikrCount));
    }
    if (Array.isArray(snapshot.readProphets)) {
      saveReadProphets(snapshot.readProphets);
    }
    if (Array.isArray(snapshot.kidsProgress)) {
      saveKidsProgress(snapshot.kidsProgress);
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearUserScopedStorage(): void {
  try {
    // Clear account-scoped personal data while preserving Quran offline cache
    Object.values(STORAGE_KEYS).forEach((key) => {
      if (key !== STORAGE_KEYS.SETTINGS) {
        localStorage.removeItem(key);
      }
    });
    // Also clean legacy direct key from ProphetsView if present
    localStorage.removeItem('yalla_salli_prophets_read');
  } catch {
    // Ignore
  }
}


