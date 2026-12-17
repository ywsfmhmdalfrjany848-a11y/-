export interface PrayerTimes {
  fajr: string;
  sunrise: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
}

export interface NextPrayerInfo {
  name: string;
  nameArabic: string;
  time: string;
  timeDiffSeconds: number;
  formattedCountdown: string;
}

export interface Muezzin {
  id: string;
  name: string;
  location: string;
  audioUrl?: string;
  previewNote: string;
}

export interface PrayerMuezzinSettings {
  fajr: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
}

export interface PrePrayerAlertSettings {
  fajr: boolean;
  dhuhr: boolean;
  asr: boolean;
  maghrib: boolean;
  isha: boolean;
  minutesBefore: number;
}

export type AdhanAlertMode = 'full' | 'silent' | 'off';

export interface PrayerAdhanToggleSettings {
  fajr: boolean;
  dhuhr: boolean;
  asr: boolean;
  maghrib: boolean;
  isha: boolean;
}

export interface PrayerAdhanModeSettings {
  fajr: AdhanAlertMode;
  dhuhr: AdhanAlertMode;
  asr: AdhanAlertMode;
  maghrib: AdhanAlertMode;
  isha: AdhanAlertMode;
}

export type LocationMode = 'city' | 'gps';

export interface CustomLocationInfo {
  name: string;
  country: string;
  lat: number;
  lng: number;
  timezone: number;
  timezoneName?: string;
  updatedAtMs: number;
}

export interface CityInfo {
  name: string;
  country: string;
  lat: number;
  lng: number;
  timezone: number;
  timezoneName?: string;
}

export interface SurahMeta {
  number: number;
  name: string;
  englishName: string;
  englishTranslation: string;
  revelationType: 'Meccan' | 'Medinan';
  numberOfAyahs: number;
  startPage: number;
}

export interface Ayah {
  number: number;
  text: string;
  translation?: string;
  tafsir?: string;
  audioUrl?: string;
}

export interface DhikrItem {
  id: string;
  text: string;
  count: number;
  virtue: string;
  source: string;
  category: string;
}

export interface HadithItem {
  id: string;
  title: string;
  text: string;
  narrator: string;
  source: string;
  grade: string;
  explanation: string;
  category: string;
  benefits: string[];
}

export interface NameOfAllah {
  id: number;
  name: string;
  meaning: string;
  evidence: string;
  benefit?: string;
}

export interface ProphetStory {
  id: string;
  order?: number;
  name: string;
  title: string;
  people?: string;
  era?: string;
  summary: string;
  chapters: { title: string; content: string }[];
  verses: string[];
  lessons: string[];
}

export interface FiqhTopic {
  id: string;
  title: string;
  category: string;
  intro: string;
  rulings: { title: string; content: string; evidence?: string }[];
  faqs: { q: string; a: string }[];
}

export interface QuizQuestion {
  id: string;
  category: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  source?: string;
}

export interface RadioStation {
  id: string;
  name: string;
  desc: string;
  url: string;
  badge: string;
}

export interface Reciter {
  id: string;
  name: string;
  subname: string;
  serverUrl: string;
}

export interface WirdTask {
  id: string;
  title: string;
  desc: string;
  completed: boolean;
}

export interface PostAdhanDuaOption {
  id: string;
  title: string;
  text: string;
  virtue: string;
  source: string;
}

export interface PostAdhanDuaSettings {
  enabled: boolean;
  selectedDuaId: string;
  showAfterPrayerEnd: boolean;
}

export interface QuranWirdReminderSettings {
  enabled: boolean;
  time: string; // HH:MM 24h format
  khatmaDailyPages?: number;
  khatmaStartSurah?: string;
}

export interface QuranBookmark {
  id: string;
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  pageNumber: number;
  note?: string;
  createdAt: number;
}

