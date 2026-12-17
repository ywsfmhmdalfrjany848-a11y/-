import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { initPushNotificationSystem } from './server/pushScheduler.ts';
import { FREE_STARTER_TASBEEH_ID, TASBEEH_CATALOG } from './src/data/tasbeehCatalog.ts';
import {
  NOOR_SHEIKHS,
  NOOR_VERIFIED_VIDEOS,
  NoorVideoCategory,
  NoorYouTubeVideo,
} from './src/data/noorYouTubeData.ts';

const ROOT_DIR = import.meta.dirname;
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'uploads', 'noor');
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const VIEWS_FILE = path.resolve(UPLOADS_DIR, 'views.json');
const ACCOUNTS_FILE = path.resolve(DATA_DIR, 'accounts.json');
const USER_DATA_FILE = path.resolve(DATA_DIR, 'user_data.json');
const NOOR_COMMUNITY_FILE = path.resolve(DATA_DIR, 'noor_community.json');
const NOOR_REFERRALS_FILE = path.resolve(DATA_DIR, 'noor_referrals.json');
const NOOR_DEFERRED_LINKS_FILE = path.resolve(DATA_DIR, 'noor_deferred_links.json');
const SESSION_SECRET_FILE = path.resolve(DATA_DIR, '.session_secret');
const HADITH_CACHE_DIR = path.resolve(DATA_DIR, 'hadith_cache');

const ADMIN_EMAIL = (process.env.NOOR_ADMIN_EMAIL || 'ywsfmhmdalfrjany848@gmail.com').toLowerCase();

const geminiAi = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const audioMemoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

// Ensure persistent directories exist
fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(HADITH_CACHE_DIR, { recursive: true });

// Load or generate persistent HMAC secret for manual user session tokens (never hardcoded)
function loadOrCreateSessionSecret(): string {
  if (process.env.ACCOUNT_SESSION_SECRET && process.env.ACCOUNT_SESSION_SECRET.length >= 32) {
    return process.env.ACCOUNT_SESSION_SECRET;
  }
  try {
    if (fs.existsSync(SESSION_SECRET_FILE)) {
      const existing = fs.readFileSync(SESSION_SECRET_FILE, 'utf-8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(SESSION_SECRET_FILE, generated, { encoding: 'utf-8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(48).toString('hex');
  }
}

const SESSION_SECRET = loadOrCreateSessionSecret();

// Load Firebase projectId safely from provisioned config
interface FirebaseAppletConfig {
  projectId: string;
}

function loadFirebaseProjectId(): string {
  const configPath = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf-8');
  const parsed = JSON.parse(raw) as FirebaseAppletConfig;
  if (!parsed.projectId || parsed.projectId === 'remixed-project-id') {
    throw new Error('Firebase projectId is not configured in firebase-applet-config.json');
  }
  return parsed.projectId;
}

const firebaseProjectId = loadFirebaseProjectId();
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseProjectId });
const adminAuth = getAuth(adminApp);

// Atomic file helper to prevent corruption on concurrent writes
function atomicWriteJson(filePath: string, data: unknown): void {
  const tmpPath = `${filePath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// =========================================================================
// ACCOUNTS & USER DATA PERSISTENT STORES
// =========================================================================

export interface StoredAccount {
  uid: string;
  name: string;
  username: string; // canonical lowercase unique handle
  authProvider: 'google' | 'manual';
  email?: string;
  photoUrl?: string;
  tokenVersion: number;
  createdAtMs: number;
  updatedAtMs: number;
}

interface AccountsStore {
  accountsByUid: Record<string, StoredAccount>;
  uidByUsername: Record<string, string>; // lowercase username -> uid
}

interface NoorCommunityComment {
  id: string;
  videoId: string;
  authorUid: string;
  authorName: string;
  authorUsername?: string;
  text: string;
  createdAtMs: number;
}

interface NoorCommunitySavedItem {
  videoId: string;
  userId: string;
  title: string;
  description: string;
  coverUrl: string;
  videoUrl: string;
  storageFile: string;
  savedAtMs: number;
}

interface NoorCommunityStore {
  likesByVideo: Record<string, Record<string, number>>; // videoId -> { uid: timestampMs }
  commentsByVideo: Record<string, NoorCommunityComment[]>; // videoId -> comments[]
  savedByUser: Record<string, Record<string, NoorCommunitySavedItem>>; // uid -> { videoId: item }
}

function readAccountsStore(): AccountsStore {
  const parsed = readJsonFile<Partial<AccountsStore>>(ACCOUNTS_FILE, {});
  return {
    accountsByUid: parsed.accountsByUid && typeof parsed.accountsByUid === 'object' ? parsed.accountsByUid : {},
    uidByUsername: parsed.uidByUsername && typeof parsed.uidByUsername === 'object' ? parsed.uidByUsername : {},
  };
}

function writeAccountsStore(store: AccountsStore): void {
  atomicWriteJson(ACCOUNTS_FILE, store);
}

function readUserDataStore(): Record<string, Record<string, unknown>> {
  const parsed = readJsonFile<Record<string, Record<string, unknown>>>(USER_DATA_FILE, {});
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
}

function writeUserDataStore(store: Record<string, Record<string, unknown>>): void {
  atomicWriteJson(USER_DATA_FILE, store);
}

function getEgyptDateStr(offsetDays: number = 0): string {
  const target = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(target);
}

function getEgyptTimeFormatted(): string {
  return new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'Africa/Cairo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date());
}

interface WalletTransaction {
  id: string;
  type: 'earn_task' | 'earn_bonus' | 'spend';
  amount: number;
  title: string;
  timestampMs: number;
  dateStr: string;
}

interface DayTaskProgress {
  completedTasks: Record<string, boolean>;
  claimedRewards: Record<string, boolean>;
  bonusClaimed: boolean;
}

interface UserWalletData {
  coinsBalance: number;
  totalEarnings: number;
  transactions: WalletTransaction[];
  dailyProgress: Record<string, DayTaskProgress>;
  ownedTasbeehIds: string[];
  equippedTasbeehId: string;
}

function getUserWalletData(uid: string, userDataStore: Record<string, Record<string, unknown>>): UserWalletData {
  const raw =
    userDataStore[uid] && typeof userDataStore[uid].wallet === 'object' && userDataStore[uid].wallet !== null
      ? (userDataStore[uid].wallet as Partial<UserWalletData>)
      : {};

  const safeBalance = Number.isFinite(Number(raw.coinsBalance)) ? Math.max(0, Math.floor(Number(raw.coinsBalance))) : 0;
  const safeEarnings = Number.isFinite(Number(raw.totalEarnings)) ? Math.max(0, Math.floor(Number(raw.totalEarnings))) : 0;
  const ownedSet = new Set<string>([
    FREE_STARTER_TASBEEH_ID,
    ...(Array.isArray(raw.ownedTasbeehIds)
      ? raw.ownedTasbeehIds.filter((id): id is string => typeof id === 'string')
      : []),
  ]);
  const equippedRaw = typeof raw.equippedTasbeehId === 'string' ? raw.equippedTasbeehId : FREE_STARTER_TASBEEH_ID;
  const equippedTasbeehId = ownedSet.has(equippedRaw) ? equippedRaw : FREE_STARTER_TASBEEH_ID;

  return {
    coinsBalance: safeBalance,
    totalEarnings: Math.max(safeBalance, safeEarnings),
    transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
    dailyProgress: raw.dailyProgress && typeof raw.dailyProgress === 'object' ? raw.dailyProgress : {},
    ownedTasbeehIds: Array.from(ownedSet),
    equippedTasbeehId,
  };
}

interface DailyTaskDefinition {
  id: string;
  category: 'quran' | 'dhikr' | 'dua' | 'sunnah';
  title: string;
  description: string;
  reward: number;
  actionType: 'dhikr_counter' | 'reading_prompt';
  targetCount: number;
  promptText: string;
  promptReference?: string;
}

const QURAN_TASK_POOL: DailyTaskDefinition[] = [
  {
    id: 'quran_kursi',
    category: 'quran',
    title: 'تلاوة وتدبر آية الكرسي',
    description: 'اقرأ آية الكرسي بتدبر وخشوع لتنال حفظ الله وبركته طوال اليوم',
    reward: 20,
    actionType: 'reading_prompt',
    targetCount: 1,
    promptText:
      'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ',
    promptReference: 'سورة البقرة · الآية ٢٥٥',
  },
  {
    id: 'quran_ikhlas_3',
    category: 'quran',
    title: 'قراءة سورة الإخلاص ٣ مرات',
    description: 'اقرأ سورة الإخلاص ثلاث مرات فكأنما قرأت ثلث القرآن الكريم',
    reward: 15,
    actionType: 'dhikr_counter',
    targetCount: 3,
    promptText:
      'قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ',
    promptReference: 'سورة الإخلاص · ٣ مرات',
  },
  {
    id: 'quran_muawwidhat',
    category: 'quran',
    title: 'قراءة المعوذتين للتحصين',
    description: 'اقرأ سورتي الفلق والناس بيقين للحفظ من كل شر وسوء',
    reward: 20,
    actionType: 'reading_prompt',
    targetCount: 1,
    promptText:
      'قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ مِن شَرِّ مَا خَلَقَ ۝ وَمِن شَرِّ غَاسِقٍ إِذَا وَقَبَ ۝ وَمِن شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ ۝ وَمِن شَرِّ حَاسِدٍ إِذَا حَسَدَ ۝۝ قُلْ أَعُوذُ بِرَبِّ النَّاسِ ۝ مَلِكِ النَّاسِ ۝ إِلَٰهِ النَّاسِ ۝ مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ ۝ الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ ۝ مِنَ الْجِنَّةِ وَالنَّاسِ',
    promptReference: 'سورتا الفلق والناس',
  },
  {
    id: 'quran_baqarah_end',
    category: 'quran',
    title: 'خواتيم سورة البقرة',
    description: 'اقرأ آخر آيتين من سورة البقرة فهما كافيتان للمؤمن في يومه وليلته',
    reward: 25,
    actionType: 'reading_prompt',
    targetCount: 1,
    promptText:
      'آمَنَ الرَّسُولُ بِمَا أُنزِلَ إِلَيْهِ مِن رَّبِّهِ وَالْمُؤْمِنُونَ ۚ كُلٌّ آمَنَ بِاللَّهِ وَمَلَائِكَتِهِ وَكُتُبِهِ وَرُسُلِهِ لَا نُفَرِّقُ بَيْنَ أَحَدٍ مِّن رُّسُلِهِ ۚ وَقَالُوا سَمِعْنَا وَأَطَعْنَا ۖ غُفْرَانَكَ رَبَّنَا وَإِلَيْكَ الْمَصِيرُ ۝ لَا يُكَلِّفُ اللَّهُ نَفْسًا إِلَّا وُسْعَهَا ۚ لَهَا مَا كَسَبَتْ وَعَلَيْهَا مَا اكْتَسَبَتْ ۗ رَبَّنَا لَا تُؤَاخِذْنَا إِن نَّسِينَا أَوْ أَخْطَأْنَا ۚ رَبَّنَا وَلَا تَحْمِلْ عَلَيْنَا إِصْرًا كَمَا حَمَلْتَهُ عَلَى الَّذِينَ مِن قَبْلِنَا ۚ رَبَّنَا وَلَا تُحَمِّلْنَا مَا لَا طَاقَةَ لَنَا بِهِ ۖ وَاعْفُ عَنَّا وَاغْفِرْ لَنَا وَارْحَمْنَا ۚ أَنتَ مَوْلَانَا فَانصُرْنَا عَلَى الْقَوْمِ الْكَافِرِينَ',
    promptReference: 'سورة البقرة · ٢٨٥ - ٢٨٦',
  },
  {
    id: 'quran_inshirah',
    category: 'quran',
    title: 'تلاوة سورة الشرح',
    description: 'اقرأ سورة الشرح واطلب من الله انشراح الصدر وتيسير الأمر مع كل عسر',
    reward: 15,
    actionType: 'reading_prompt',
    targetCount: 1,
    promptText:
      'أَلَمْ نَشْرَحْ لَكَ صَدْرَكَ ۝ وَوَضَعْنَا عَنكَ وِزْرَكَ ۝ الَّذِي أَنقَضَ ظَهْرَكَ ۝ وَرَفَعْنَا لَكَ ذِكْرَكَ ۝ فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ فَإِذَا فَرَغْتَ فَانصَبْ ۝ وَإِلَىٰ رَبِّكَ فَارْغَب',
    promptReference: 'سورة الشرح',
  },
];

const DHIKR_TASK_POOL: DailyTaskDefinition[] = [
  {
    id: 'dhikr_tasbeeh_33',
    category: 'dhikr',
    title: 'سبحان الله وبحمده (٣٣ مرة)',
    description: 'سبّح الله ٣٣ مرة لتحط خطاياك وإن كانت مثل زبد البحر',
    reward: 15,
    actionType: 'dhikr_counter',
    targetCount: 33,
    promptText: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
    promptReference: 'الهدف: ٣٣ تسبيحة',
  },
  {
    id: 'dhikr_istighfar_33',
    category: 'dhikr',
    title: 'الاستغفار المبارك (٣٣ مرة)',
    description: 'استغفر الله ٣٣ مرة لينشرح صدرك ويفتح لك أبواب الرزق والمغفرة',
    reward: 15,
    actionType: 'dhikr_counter',
    targetCount: 33,
    promptText: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ',
    promptReference: 'الهدف: ٣٣ مرة',
  },
  {
    id: 'dhikr_baqiyat_20',
    category: 'dhikr',
    title: 'الباقيات الصالحات (٢٠ مرة)',
    description: 'ردّد الباقيات الصالحات ٢٠ مرة فهي أحب الكلام إلى الله تعالى',
    reward: 20,
    actionType: 'dhikr_counter',
    targetCount: 20,
    promptText: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَٰهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ',
    promptReference: 'الهدف: ٢٠ مرة',
  },
  {
    id: 'dhikr_hawqala_25',
    category: 'dhikr',
    title: 'كنز الجنة · الحوقلة (٢٥ مرة)',
    description: 'قل «لا حول ولا قوة إلا بالله» ٢٥ مرة استعانة بالله وتفويضاً إليه',
    reward: 15,
    actionType: 'dhikr_counter',
    targetCount: 25,
    promptText: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    promptReference: 'الهدف: ٢٥ مرة',
  },
  {
    id: 'dhikr_tahlil_10',
    category: 'dhikr',
    title: 'التهليل المضاعف (١٠ مرات)',
    description: 'ردّد كلمة التوحيد ١٠ مرات لتنال أجر عتق الرقاب والحرز من الشيطان',
    reward: 20,
    actionType: 'dhikr_counter',
    targetCount: 10,
    promptText: 'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ',
    promptReference: 'الهدف: ١٠ مرات',
  },
  {
    id: 'dhikr_kalimatan_15',
    category: 'dhikr',
    title: 'كلمتان حبيبتان للرحمن (١٥ مرة)',
    description: 'خفيفتان على اللسان، ثقيلتان في الميزان، حبيبتان إلى الرحمن',
    reward: 15,
    actionType: 'dhikr_counter',
    targetCount: 15,
    promptText: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ',
    promptReference: 'الهدف: ١٥ مرة',
  },
];

const DUA_TASK_POOL: DailyTaskDefinition[] = [
  {
    id: 'salawat_10',
    category: 'dua',
    title: 'الصلاة على النبي ﷺ (١٠ مرات)',
    description: 'من صلّى على النبي ﷺ صلاة واحدة صلّى الله عليه بها عشراً',
    reward: 15,
    actionType: 'dhikr_counter',
    targetCount: 10,
    promptText: 'اللَّهُمَّ صَلِّ وَسَلِّمْ وَبَارِكْ عَلَىٰ نَبِيِّنَا مُحَمَّدٍ',
    promptReference: 'الهدف: ١٠ صلوات',
  },
  {
    id: 'dua_parents',
    category: 'dua',
    title: 'دعاء البر للوالدين والمسلمين',
    description: 'اقرأ هذا الدعاء المبارك بخشوع لوالديك ولجميع المسلمين',
    reward: 15,
    actionType: 'reading_prompt',
    targetCount: 1,
    promptText:
      'رَبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا، اللَّهُمَّ اغْفِرْ لِوَالِدَيَّ وَارْزُقْهُمَا الصِّحَّةَ وَالْعَافِيَةَ وَالْجَنَّةَ، وَاغْفِرْ لِلْمُسْلِمِينَ وَالْمُسْلِمَاتِ الْأَحْيَاءِ مِنْهُمْ وَالْأَمْوَاتِ.',
    promptReference: 'دعاء مأثور للوالدين',
  },
  {
    id: 'dua_sayyid_istighfar',
    category: 'dua',
    title: 'سيد الاستغفار بخشوع',
    description: 'اقرأ دعاء سيد الاستغفار موقناً به من قلبك فله أجر عظيم في الدنيا والآخرة',
    reward: 20,
    actionType: 'reading_prompt',
    targetCount: 1,
    promptText:
      'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَىٰ عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ.',
    promptReference: 'صحيح البخاري',
  },
  {
    id: 'dua_afiyah',
    category: 'dua',
    title: 'دعاء العفو والعافية',
    description: 'سلِ الله العافية في دينك ودنياك وأهلك ومالك بيقين',
    reward: 15,
    actionType: 'reading_prompt',
    targetCount: 1,
    promptText:
      'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي، اللَّهُمَّ اسْتُرْ عَوْرَاتِي وَآمِنْ رَوْعَاتِي.',
    promptReference: 'سنن أبي داود وابن ماجه',
  },
  {
    id: 'dua_yunus_7',
    category: 'dua',
    title: 'دعاء تفريج الكرب (٧ مرات)',
    description: 'دعوة ذي النون ما دعا بها مسلم في شيء قط إلا استجاب الله له',
    reward: 15,
    actionType: 'dhikr_counter',
    targetCount: 7,
    promptText: 'لَا إِلَٰهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنتُ مِنَ الظَّالِمِينَ',
    promptReference: 'الهدف: ٧ مرات',
  },
];

const SUNNAH_TASK_POOL: DailyTaskDefinition[] = [
  {
    id: 'sunnah_prayers_intent',
    category: 'sunnah',
    title: 'تجديد العهد بالصلاة في وقتها',
    description: 'اعقد النية الصادقة اليوم على أداء الصلوات الخمس في وقتها بخشوع',
    reward: 20,
    actionType: 'reading_prompt',
    targetCount: 1,
    promptText:
      'قال رسول الله ﷺ: «أَحَبُّ الْأَعْمَالِ إِلَى اللَّهِ الصَّلَاةُ عَلَىٰ وَقْتِهَا». اللهم أعنّي على ذكرك وشكرك وحسن عبادتك وثبّت قلبي على الصلاة في أوقاتها.',
    promptReference: 'توجيه نبوي شريف',
  },
  {
    id: 'sunnah_good_deed',
    category: 'sunnah',
    title: 'نية عمل صالح وصدقة اليوم',
    description: 'انوِ اليوم تقديم خيرٍ لأحد: كلمة طيبة، ابتسامة، إماطة أذى، أو صدقة خفية',
    reward: 20,
    actionType: 'reading_prompt',
    targetCount: 1,
    promptText:
      'قال النبي ﷺ: «كُلُّ سُلَامَىٰ مِنَ النَّاسِ عَلَيْهِ صَدَقَةٌ... وَتَبَسُّمُكَ فِي وَجْهِ أَخِيكَ لَكَ صَدَقَةٌ، وَالْكَلِمَةُ الطَّيِّبَةُ صَدَقَةٌ».',
    promptReference: 'سنن يومية مباركة',
  },
  {
    id: 'sunnah_tahsin_3',
    category: 'sunnah',
    title: 'ذكر التحصين اليومي (٣ مرات)',
    description: 'ردّد ذكر الحفظ ثلاث مرات لا يضرك معها شيء بإذن الله',
    reward: 15,
    actionType: 'dhikr_counter',
    targetCount: 3,
    promptText: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ',
    promptReference: 'الهدف: ٣ مرات',
  },
  {
    id: 'sunnah_hadith_niyyah',
    category: 'sunnah',
    title: 'تدبر حديث نبوي في الإخلاص',
    description: 'اقرأ الحديث الشريف واستحضر إخلاص النية لله في كل أعمالك اليوم',
    reward: 15,
    actionType: 'reading_prompt',
    targetCount: 1,
    promptText:
      'عن عمر بن الخطاب رضي الله عنه قال: سمعت رسول الله ﷺ يقول: «إِنَّمَا الْأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَىٰ». اللهم ارزقنا الإخلاص في القول والعمل.',
    promptReference: 'متفق عليه',
  },
];

function seededPickIndex(seedHash: Buffer, offset: number, modulo: number): number {
  const val = seedHash.readUInt32BE((offset * 4) % (seedHash.length - 4));
  return val % modulo;
}

function getDailyTasksForCairoDate(dateStr: string): DailyTaskDefinition[] {
  const hash = crypto.createHash('sha256').update(`yalla_salli_cairo_daily_v2:${dateStr}`).digest();
  const quranTask = QURAN_TASK_POOL[seededPickIndex(hash, 0, QURAN_TASK_POOL.length)];

  const dhikrIdx1 = seededPickIndex(hash, 1, DHIKR_TASK_POOL.length);
  let dhikrIdx2 = seededPickIndex(hash, 2, DHIKR_TASK_POOL.length);
  if (dhikrIdx2 === dhikrIdx1) {
    dhikrIdx2 = (dhikrIdx1 + 1) % DHIKR_TASK_POOL.length;
  }
  const dhikrTask1 = DHIKR_TASK_POOL[dhikrIdx1];
  const dhikrTask2 = DHIKR_TASK_POOL[dhikrIdx2];

  const duaTask = DUA_TASK_POOL[seededPickIndex(hash, 3, DUA_TASK_POOL.length)];
  const sunnahTask = SUNNAH_TASK_POOL[seededPickIndex(hash, 4, SUNNAH_TASK_POOL.length)];

  return [quranTask, dhikrTask1, dhikrTask2, duaTask, sunnahTask];
}

const BONUS_REWARD_COINS = 50;

function readNoorCommunityStore(): NoorCommunityStore {
  const parsed = readJsonFile<Partial<NoorCommunityStore>>(NOOR_COMMUNITY_FILE, {});
  return {
    likesByVideo: parsed.likesByVideo && typeof parsed.likesByVideo === 'object' ? parsed.likesByVideo : {},
    commentsByVideo: parsed.commentsByVideo && typeof parsed.commentsByVideo === 'object' ? parsed.commentsByVideo : {},
    savedByUser: parsed.savedByUser && typeof parsed.savedByUser === 'object' ? parsed.savedByUser : {},
  };
}

function writeNoorCommunityStore(store: NoorCommunityStore): void {
  atomicWriteJson(NOOR_COMMUNITY_FILE, store);
}

// Validation helpers
function validateDisplayName(raw: unknown): { valid: boolean; value: string; error?: string } {
  const clean = typeof raw === 'string' ? raw.trim().replace(/\s+/g, ' ') : '';
  if (!clean) {
    return { valid: false, value: '', error: 'يرجى إدخال الاسم' };
  }
  if (clean.length < 2) {
    return { valid: false, value: '', error: 'يجب أن يتكون الاسم من حرفين على الأقل' };
  }
  if (clean.length > 50) {
    return { valid: false, value: '', error: 'الحد الأقصى للاسم هو ٥٠ حرفاً' };
  }
  return { valid: true, value: clean };
}

function validateUsername(raw: unknown): { valid: boolean; value: string; error?: string } {
  const rawStr = typeof raw === 'string' ? raw.trim().replace(/^@+/, '').toLowerCase() : '';
  if (!rawStr) {
    return { valid: false, value: '', error: 'يرجى إدخال اسم المستخدم' };
  }
  if (rawStr.length < 3) {
    return { valid: false, value: '', error: 'يجب أن يتكون اسم المستخدم من ٣ أحرف على الأقل' };
  }
  if (rawStr.length > 30) {
    return { valid: false, value: '', error: 'الحد الأقصى لاسم المستخدم هو ٣٠ حرفاً' };
  }
  if (!/^[a-z0-9_.]+$/.test(rawStr)) {
    return {
      valid: false,
      value: '',
      error: 'اسم المستخدم يجب أن يحتوي على حروف إنجليزية وأرقام أو (_) أو (.) فقط بدون مسافات',
    };
  }
  if (/^[._]|[._]$/.test(rawStr) || /\.\./.test(rawStr)) {
    return {
      valid: false,
      value: '',
      error: 'لا يمكن أن يبدأ أو ينتهي اسم المستخدم بنقطة أو شرطة سفلية',
    };
  }
  const reserved = new Set(['admin', 'support', 'yallasalli', 'noor', 'system', 'root', 'null', 'undefined']);
  if (reserved.has(rawStr)) {
    return {
      valid: false,
      value: '',
      error: 'اسم المستخدم هذا محجوز للنظام، يرجى اختيار اسم آخر',
    };
  }
  return { valid: true, value: rawStr };
}

// Generate a clean unique username for first-time Google Sign-In users
function generateUniqueUsernameForGoogle(
  store: AccountsStore,
  email?: string,
  displayName?: string
): string {
  const emailLocal = (email || '').split('@')[0].toLowerCase().replace(/[^a-z0-9_.]/g, '');
  const nameSlug = (displayName || '').toLowerCase().replace(/[^a-z0-9_.]/g, '');
  let base = emailLocal || nameSlug || 'muslim';
  base = base.replace(/^[._]+|[._]+$/g, '').slice(0, 20);
  if (base.length < 3) base = 'user';
  if (!store.uidByUsername[base] && validateUsername(base).valid) {
    return base;
  }
  for (let i = 0; i < 40; i++) {
    const suffix = crypto.randomInt(100, 9999);
    const candidate = `${base.slice(0, 22)}_${suffix}`;
    if (!store.uidByUsername[candidate] && validateUsername(candidate).valid) {
      return candidate;
    }
  }
  return `user_${crypto.randomBytes(4).toString('hex')}`;
}

// HMAC-SHA256 manual session tokens: "man.<base64urlPayload>.<base64urlSig>"
interface ManualTokenPayload {
  uid: string;
  v: number;
  iat: number;
}

function signManualSessionToken(uid: string, tokenVersion: number): string {
  const payload: ManualTokenPayload = { uid, v: tokenVersion, iat: Date.now() };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `man.${encoded}.${sig}`;
}

function verifyManualSessionToken(token: string): ManualTokenPayload | null {
  if (!token.startsWith('man.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as ManualTokenPayload;
    if (!parsed || typeof parsed.uid !== 'string' || typeof parsed.v !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

interface AuthenticatedContext {
  uid: string;
  authProvider: 'google' | 'manual';
  isAdmin: boolean;
  email?: string;
  emailVerified?: boolean;
  account?: StoredAccount;
}

async function resolveAuthenticatedRequest(req: express.Request): Promise<AuthenticatedContext | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  // Case 1: Manual HMAC Session Token
  if (token.startsWith('man.')) {
    const payload = verifyManualSessionToken(token);
    if (!payload) return null;
    const store = readAccountsStore();
    const account = store.accountsByUid[payload.uid];
    if (!account || account.authProvider !== 'manual' || account.tokenVersion !== payload.v) {
      return null;
    }
    return {
      uid: account.uid,
      authProvider: 'manual',
      isAdmin: false,
      account,
    };
  }

  // Case 2: Firebase Google ID Token
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || '').toLowerCase();
    const isAdmin = Boolean(decoded.email_verified) && email === ADMIN_EMAIL;
    const store = readAccountsStore();
    const account = store.accountsByUid[decoded.uid];
    return {
      uid: decoded.uid,
      authProvider: 'google',
      isAdmin,
      email,
      emailVerified: Boolean(decoded.email_verified),
      account,
    };
  } catch {
    return null;
  }
}

function toPublicAccount(account: StoredAccount, isAdmin: boolean) {
  return {
    uid: account.uid,
    name: account.name,
    username: account.username,
    authProvider: account.authProvider,
    email: account.email || '',
    photoUrl: account.photoUrl || '',
    isAdmin,
    createdAtMs: account.createdAtMs,
    updatedAtMs: account.updatedAtMs,
  };
}

// Comment content validation (shared server-side enforcement)
const BLOCKED_URL_PATTERN =
  /(https?:\/\/|www\.|t\.me\/|wa\.me\/|bit\.ly\/|tinyurl\.com|[a-z0-9-]+\.(com|net|org|io|xyz|info|me|co|tk|app|dev|tv|gg)(\/|\s|$))/i;
const BLOCKED_WORDS_AR = [
  'سب', 'شتم', 'قحب', 'شرموط', 'عاهر', 'خول', 'منيك', 'كس', 'طيز', 'زنا', 'اباح', 'إباح', 'سكس', 'نيك', 'لعنة الله على',
];

function validateServerCommentText(rawText: unknown): { valid: boolean; cleanText: string; error?: string } {
  const cleanText = typeof rawText === 'string' ? rawText.trim().replace(/\s+/g, ' ') : '';
  if (!cleanText) {
    return { valid: false, cleanText: '', error: 'يرجى كتابة تعليق قبل الإرسال' };
  }
  if (cleanText.length > 300) {
    return { valid: false, cleanText: '', error: 'الحد الأقصى للتعليق هو ٣٠٠ حرف' };
  }
  if (BLOCKED_URL_PATTERN.test(cleanText)) {
    return { valid: false, cleanText: '', error: 'يُمنع نشر الروابط أو عناوين المواقع في التعليقات' };
  }
  const lower = cleanText.toLowerCase();
  if (BLOCKED_WORDS_AR.some((w) => lower.includes(w))) {
    return { valid: false, cleanText: '', error: 'يرجى الالتزام بالآداب الإسلامية وعدم استخدام ألفاظ غير لائقة' };
  }
  return { valid: true, cleanText };
}

// =========================================================================
// EXISTING NOOR MEDIA & VIEWS HELPERS
// =========================================================================

// Safe path confinement check
function resolveUploadFile(filename: string): string | null {
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) return null;
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return null;
  return resolved;
}

// Persistent view counts store (for visitors and signed-in users alike)
type ViewsMap = Record<string, number>;
const recentViewCache = new Map<string, number>();

function readViewsStore(): ViewsMap {
  try {
    if (!fs.existsSync(VIEWS_FILE)) return {};
    const raw = fs.readFileSync(VIEWS_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as ViewsMap;
    }
    return {};
  } catch {
    return {};
  }
}

function writeViewsStore(views: ViewsMap): void {
  try {
    fs.writeFileSync(VIEWS_FILE, JSON.stringify(views, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed saving views store:', err);
  }
}

// Admin authentication middleware using Firebase ID Token verification (no IAM required)
async function requireVerifiedAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'يجب تسجيل الدخول بحساب المسؤول أولاً' });
      return;
    }
    const token = authHeader.slice(7).trim();
    if (!token || token.startsWith('man.')) {
      res.status(403).json({ error: 'غير مصرح لك: هذه الصلاحية مخصصة لمدير التطبيق فقط' });
      return;
    }
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || '').toLowerCase();
    if (!decoded.email_verified || email !== ADMIN_EMAIL) {
      res.status(403).json({ error: 'غير مصرح لك: هذه الصلاحية مخصصة لمدير التطبيق فقط' });
      return;
    }
    next();
  } catch {
    res.status(401).json({ error: 'فشل التحقق من هوية المسؤول، يرجى إعادة تسجيل الدخول' });
  }
}

const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-m4v',
]);

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

function getSafeExtension(mime: string, originalName: string): string {
  const mimeMap: Record<string, string> = {
    'video/mp4': '.mp4',
    'video/webm': '.webm',
    'video/quicktime': '.mov',
    'video/x-m4v': '.m4v',
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
  };
  if (mimeMap[mime]) return mimeMap[mime];
  const ext = path.extname(originalName).toLowerCase();
  if (/^\.[a-z0-9]{2,5}$/.test(ext)) return ext;
  return '.bin';
}

function getContentType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  switch (ext) {
    case '.mp4':
    case '.m4v':
      return 'video/mp4';
    case '.webm':
      return 'video/webm';
    case '.mov':
      return 'video/quicktime';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    default:
      return 'application/octet-stream';
  }
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const prefix = file.fieldname === 'cover' ? 'noor_cover_' : 'noor_video_';
    const ext = getSafeExtension(file.mimetype, file.originalname);
    const unique = `${prefix}${Date.now()}_${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, unique);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 150 * 1024 * 1024, // 150 MB max per upload
    files: 2,
  },
  fileFilter: (_req, file, cb) => {
    if (file.fieldname === 'video' && ALLOWED_VIDEO_MIMES.has(file.mimetype)) {
      cb(null, true);
    } else if (file.fieldname === 'cover' && ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('صيغة الملف غير مدعومة. يرجى اختيار فيديو MP4/WebM/MOV وصورة غلاف JPG/PNG/WebP.'));
    }
  },
});

async function startServer(): Promise<void> {
  const port = Number(process.env.PORT || 3000);
  const app = express();

  // Bind to port IMMEDIATELY so Cloud Run health check passes instantly upon container boot
  app.listen(port, '0.0.0.0', () => {
    console.log(`Yalla Salli server running on http://0.0.0.0:${port}`);
  });

  app.use(express.json({ limit: '2mb' }));

  // Allow Capacitor Android WebView origin (https://localhost / capacitor://localhost)
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (
      origin === 'https://localhost' ||
      origin === 'http://localhost' ||
      origin === 'capacitor://localhost' ||
      (origin && /^https:\/\/ais-(dev|pre)-/i.test(origin))
    ) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,x-session-id');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Serve installable Android APK directly when built
  app.get(['/downloads/YallaSally.apk', '/YallaSally.apk'], (_req, res) => {
    const candidates = [
      path.resolve(ROOT_DIR, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk'),
      path.resolve(ROOT_DIR, 'public', 'YallaSally.apk'),
    ];
    const existing = candidates.find((p) => fs.existsSync(p));
    if (!existing) {
      res.status(404).json({ error: 'APK is not built yet' });
      return;
    }
    res.setHeader('Content-Type', 'application/vnd.android.package-archive');
    res.setHeader('Content-Disposition', 'attachment; filename="YallaSally.apk"');
    res.sendFile(existing);
  });

  // Health check endpoint for Cloud Run and container readiness
  app.get(['/health', '/api/health'], (_req, res) => {
    res.status(200).json({
      status: 'healthy',
      service: 'yalla-salli',
      timestamp: Date.now(),
      uptime: process.uptime(),
    });
  });

  // Background Web Push (VAPID) routes & 20-second prayer scheduler
  initPushNotificationSystem(app, DATA_DIR);

  // =========================================================================
  // ACCOUNT & USER PROFILE APIs (Google OAuth + Manual Accounts)
  // =========================================================================

  // Check username availability before registration/update
  app.get('/api/account/check-username', (req, res) => {
    const check = validateUsername(req.query.username);
    if (!check.valid) {
      res.json({ available: false, error: check.error });
      return;
    }
    const excludeUid = typeof req.query.excludeUid === 'string' ? req.query.excludeUid : '';
    const store = readAccountsStore();
    const existingUid = store.uidByUsername[check.value];
    if (existingUid && existingUid !== excludeUid) {
      res.json({
        available: false,
        error: 'اسم المستخدم هذا مستخدم بالفعل، يرجى اختيار اسم آخر',
      });
      return;
    }
    res.json({ available: true, normalized: check.value });
  });

  // Register a brand-new Manual Account (Name + unique Username ONLY — no email/phone/password)
  app.post('/api/account/register-manual', (req, res) => {
    const { name, username } = (req.body || {}) as { name?: unknown; username?: unknown };
    const nameCheck = validateDisplayName(name);
    if (!nameCheck.valid) {
      res.status(400).json({ error: nameCheck.error });
      return;
    }
    const usernameCheck = validateUsername(username);
    if (!usernameCheck.valid) {
      res.status(400).json({ error: usernameCheck.error });
      return;
    }

    const store = readAccountsStore();
    if (store.uidByUsername[usernameCheck.value]) {
      res.status(409).json({
        error: 'اسم المستخدم هذا مسجل مسبقاً، يرجى اختيار اسم مستخدم آخر فريد',
      });
      return;
    }

    const uid = `man_${crypto.randomUUID().replace(/-/g, '')}`;
    const now = Date.now();
    const newAccount: StoredAccount = {
      uid,
      name: nameCheck.value,
      username: usernameCheck.value,
      authProvider: 'manual',
      tokenVersion: 1,
      createdAtMs: now,
      updatedAtMs: now,
    };

    store.accountsByUid[uid] = newAccount;
    store.uidByUsername[usernameCheck.value] = uid;
    writeAccountsStore(store);

    const token = signManualSessionToken(uid, newAccount.tokenVersion);
    res.status(201).json({
      user: toPublicAccount(newAccount, false),
      token,
    });
  });

  // Sync / Register Google OAuth User Profile using verified Firebase ID Token
  app.post('/api/account/google-sync', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ error: 'يجب تسجيل الدخول بحساب Google أولاً' });
        return;
      }
      const idToken = authHeader.slice(7).trim();
      const decoded = await adminAuth.verifyIdToken(idToken);
      const email = (decoded.email || '').toLowerCase();
      const isAdmin = Boolean(decoded.email_verified) && email === ADMIN_EMAIL;

      const store = readAccountsStore();
      let account = store.accountsByUid[decoded.uid];
      const now = Date.now();

      if (!account) {
        const displayName =
          typeof decoded.name === 'string' && decoded.name.trim().length >= 2
            ? decoded.name.trim().slice(0, 50)
            : email.split('@')[0] || 'مستخدم يلا صلي';
        const username = generateUniqueUsernameForGoogle(store, email, displayName);
        account = {
          uid: decoded.uid,
          name: displayName,
          username,
          authProvider: 'google',
          email: decoded.email || '',
          photoUrl: typeof decoded.picture === 'string' ? decoded.picture : '',
          tokenVersion: 1,
          createdAtMs: now,
          updatedAtMs: now,
        };
        store.accountsByUid[decoded.uid] = account;
        store.uidByUsername[username] = decoded.uid;
        writeAccountsStore(store);
      } else {
        let changed = false;
        if (typeof decoded.picture === 'string' && decoded.picture !== account.photoUrl) {
          account.photoUrl = decoded.picture;
          changed = true;
        }
        if (decoded.email && decoded.email !== account.email) {
          account.email = decoded.email;
          changed = true;
        }
        if (changed) {
          account.updatedAtMs = now;
          store.accountsByUid[decoded.uid] = account;
          writeAccountsStore(store);
        }
      }

      const userDataStore = readUserDataStore();
      res.json({
        user: toPublicAccount(account, isAdmin),
        data: userDataStore[account.uid] || null,
      });
    } catch {
      res.status(401).json({ error: 'تعذر التحقق من جلسة Google، يرجى إعادة المحاولة' });
    }
  });

  // Get current authenticated account + synced per-account app data
  app.get('/api/account/me', async (req, res) => {
    const ctx = await resolveAuthenticatedRequest(req);
    if (!ctx || !ctx.account) {
      res.status(401).json({ error: 'الجلسة منتهية أو غير مسجلة' });
      return;
    }
    const userDataStore = readUserDataStore();
    res.json({
      user: toPublicAccount(ctx.account, ctx.isAdmin),
      data: userDataStore[ctx.uid] || null,
    });
  });

  // =========================================================================
  // DAILY TASKS & COINS WALLET APIS (Server-Authoritative, Africa/Cairo)
  // =========================================================================

  app.get('/api/tasks/status', async (req, res) => {
    const ctx = await resolveAuthenticatedRequest(req);
    if (!ctx) {
      res.status(401).json({ error: 'يجب تسجيل الدخول لعرض المهام والعملات' });
      return;
    }

    const dateStr = getEgyptDateStr();
    const todaysTasks = getDailyTasksForCairoDate(dateStr);
    const userDataStore = readUserDataStore();
    const userWallet = getUserWalletData(ctx.uid, userDataStore);

    if (!userWallet.dailyProgress[dateStr]) {
      userWallet.dailyProgress[dateStr] = {
        completedTasks: {},
        claimedRewards: {},
        bonusClaimed: false,
      };
      if (!userDataStore[ctx.uid]) userDataStore[ctx.uid] = {};
      userDataStore[ctx.uid].wallet = userWallet;
      writeUserDataStore(userDataStore);
    }

    res.json({
      dateStr,
      cairoTime: getEgyptTimeFormatted(),
      tasks: todaysTasks,
      progress: userWallet.dailyProgress[dateStr],
      coinsBalance: userWallet.coinsBalance,
      totalEarnings: userWallet.totalEarnings,
      transactions: userWallet.transactions,
      bonusReward: BONUS_REWARD_COINS,
      ownedTasbeehIds: userWallet.ownedTasbeehIds,
      equippedTasbeehId: userWallet.equippedTasbeehId,
    });
  });

  app.post('/api/tasks/complete', async (req, res) => {
    const ctx = await resolveAuthenticatedRequest(req);
    if (!ctx) {
      res.status(401).json({ error: 'يجب تسجيل الدخول لتسجيل إتمام المهام' });
      return;
    }

    const { taskId, count } = (req.body || {}) as { taskId?: unknown; count?: unknown };
    const cleanTaskId = String(taskId || '').trim();
    const dateStr = getEgyptDateStr();
    const todaysTasks = getDailyTasksForCairoDate(dateStr);
    const foundTask = todaysTasks.find((t) => t.id === cleanTaskId);

    if (!foundTask) {
      res.status(400).json({ error: 'هذه المهمة ليست ضمن مهام اليوم بتوقيت مصر' });
      return;
    }

    if (foundTask.actionType === 'dhikr_counter') {
      const submittedCount = Number(count || 0);
      if (!Number.isFinite(submittedCount) || submittedCount < foundTask.targetCount) {
        res.status(400).json({
          error: `يرجى إكمال العدد المطلوب (${foundTask.targetCount}) لإتمام هذه المهمة`,
        });
        return;
      }
    }

    const userDataStore = readUserDataStore();
    const userWallet = getUserWalletData(ctx.uid, userDataStore);
    if (!userWallet.dailyProgress[dateStr]) {
      userWallet.dailyProgress[dateStr] = {
        completedTasks: {},
        claimedRewards: {},
        bonusClaimed: false,
      };
    }

    const dayProg = userWallet.dailyProgress[dateStr];
    dayProg.completedTasks[cleanTaskId] = true;

    if (!userDataStore[ctx.uid]) userDataStore[ctx.uid] = {};
    userDataStore[ctx.uid].wallet = userWallet;
    writeUserDataStore(userDataStore);

    res.json({
      success: true,
      dateStr,
      taskId: cleanTaskId,
      progress: dayProg,
    });
  });

  app.post('/api/tasks/claim', async (req, res) => {
    const ctx = await resolveAuthenticatedRequest(req);
    if (!ctx) {
      res.status(401).json({ error: 'يجب تسجيل الدخول لاستلام المكافآت' });
      return;
    }

    const { taskId } = (req.body || {}) as { taskId?: unknown };
    const cleanTaskId = String(taskId || '').trim();
    const dateStr = getEgyptDateStr();
    const todaysTasks = getDailyTasksForCairoDate(dateStr);

    const userDataStore = readUserDataStore();
    const userWallet = getUserWalletData(ctx.uid, userDataStore);

    if (!userWallet.dailyProgress[dateStr]) {
      userWallet.dailyProgress[dateStr] = {
        completedTasks: {},
        claimedRewards: {},
        bonusClaimed: false,
      };
    }

    const dayProg = userWallet.dailyProgress[dateStr];
    let rewardAmount = 0;
    let rewardTitle = '';

    if (cleanTaskId === 'bonus') {
      if (dayProg.bonusClaimed) {
        res.status(400).json({ error: 'تم استلام مكافأة إتمام جميع المهام مسبقاً اليوم' });
        return;
      }
      const allCompleted = todaysTasks.every((t) => Boolean(dayProg.completedTasks[t.id]));
      if (!allCompleted) {
        res.status(400).json({
          error: 'يجب إتمام جميع المهام اليومية أولاً للحصول على مكافأة الإنجاز الكبرى',
        });
        return;
      }
      dayProg.bonusClaimed = true;
      rewardAmount = BONUS_REWARD_COINS;
      rewardTitle = 'مكافأة إتمام جميع المهام اليومية 🏆';
    } else {
      const foundTask = todaysTasks.find((t) => t.id === cleanTaskId);
      if (!foundTask) {
        res.status(400).json({ error: 'المهمة غير صالحة أو انتهى يومها بتوقيت مصر' });
        return;
      }
      if (!dayProg.completedTasks[cleanTaskId]) {
        res.status(400).json({ error: 'يجب إتمام المهمة أولاً قبل استلام المكافأة' });
        return;
      }
      if (dayProg.claimedRewards[cleanTaskId]) {
        res.status(400).json({ error: 'تم استلام مكافأة هذه المهمة مسبقاً اليوم' });
        return;
      }
      dayProg.claimedRewards[cleanTaskId] = true;
      rewardAmount = foundTask.reward;
      rewardTitle = foundTask.title;
    }

    userWallet.coinsBalance += rewardAmount;
    userWallet.totalEarnings += rewardAmount;
    userWallet.transactions.unshift({
      id: `tx_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      type: cleanTaskId === 'bonus' ? 'earn_bonus' : 'earn_task',
      amount: rewardAmount,
      title: rewardTitle,
      timestampMs: Date.now(),
      dateStr,
    });
    if (userWallet.transactions.length > 500) {
      userWallet.transactions = userWallet.transactions.slice(0, 500);
    }

    if (!userDataStore[ctx.uid]) userDataStore[ctx.uid] = {};
    userDataStore[ctx.uid].wallet = userWallet;
    writeUserDataStore(userDataStore);

    res.json({
      success: true,
      dateStr,
      rewardAmount,
      coinsBalance: userWallet.coinsBalance,
      totalEarnings: userWallet.totalEarnings,
      progress: dayProg,
      transactions: userWallet.transactions,
    });
  });

  // =========================================================================
  // TASBEEH STORE WALLET ENDPOINTS (Spend in-app coins & equip bead styles)
  // =========================================================================

  app.post('/api/wallet/tasbeeh/buy', async (req, res) => {
    const ctx = await resolveAuthenticatedRequest(req);
    if (!ctx) {
      res.status(401).json({ error: 'يجب تسجيل الدخول للشراء من متجر السبحة' });
      return;
    }

    const itemId = String((req.body as { itemId?: unknown })?.itemId || '').trim();
    const skin = TASBEEH_CATALOG.find((item) => item.id === itemId);
    if (!skin) {
      res.status(404).json({ error: 'السبحة المختارة غير موجودة في المتجر' });
      return;
    }

    const userDataStore = readUserDataStore();
    const userWallet = getUserWalletData(ctx.uid, userDataStore);

    if (userWallet.ownedTasbeehIds.includes(skin.id) || skin.price === 0) {
      userWallet.equippedTasbeehId = skin.id;
      if (!userDataStore[ctx.uid]) userDataStore[ctx.uid] = {};
      userDataStore[ctx.uid].wallet = userWallet;
      writeUserDataStore(userDataStore);
      res.json({
        success: true,
        alreadyOwned: true,
        coinsBalance: userWallet.coinsBalance,
        totalEarnings: userWallet.totalEarnings,
        transactions: userWallet.transactions,
        ownedTasbeehIds: userWallet.ownedTasbeehIds,
        equippedTasbeehId: userWallet.equippedTasbeehId,
      });
      return;
    }

    if (userWallet.coinsBalance < skin.price) {
      res.status(400).json({
        error: `رصيدك الحالي (${userWallet.coinsBalance} عملة) لا يكفي. السعر ${skin.price} عملة — أكمل المهام اليومية لجمع المزيد!`,
      });
      return;
    }

    const dateStr = getEgyptDateStr();
    userWallet.coinsBalance -= skin.price;
    userWallet.ownedTasbeehIds.push(skin.id);
    userWallet.equippedTasbeehId = skin.id;
    userWallet.transactions.unshift({
      id: `tx_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      type: 'spend',
      amount: skin.price,
      title: `شراء ${skin.name} من متجر السبحة 📿`,
      timestampMs: Date.now(),
      dateStr,
    });
    if (userWallet.transactions.length > 500) {
      userWallet.transactions = userWallet.transactions.slice(0, 500);
    }

    if (!userDataStore[ctx.uid]) userDataStore[ctx.uid] = {};
    userDataStore[ctx.uid].wallet = userWallet;
    writeUserDataStore(userDataStore);

    res.json({
      success: true,
      coinsBalance: userWallet.coinsBalance,
      totalEarnings: userWallet.totalEarnings,
      transactions: userWallet.transactions,
      ownedTasbeehIds: userWallet.ownedTasbeehIds,
      equippedTasbeehId: userWallet.equippedTasbeehId,
    });
  });

  app.post('/api/wallet/tasbeeh/equip', async (req, res) => {
    const ctx = await resolveAuthenticatedRequest(req);
    if (!ctx) {
      res.status(401).json({ error: 'يجب تسجيل الدخول لاختيار السبحة' });
      return;
    }

    const itemId = String((req.body as { itemId?: unknown })?.itemId || '').trim();
    const skin = TASBEEH_CATALOG.find((item) => item.id === itemId);
    if (!skin) {
      res.status(404).json({ error: 'السبحة غير موجودة' });
      return;
    }

    const userDataStore = readUserDataStore();
    const userWallet = getUserWalletData(ctx.uid, userDataStore);
    if (!userWallet.ownedTasbeehIds.includes(skin.id) && skin.price > 0) {
      res.status(403).json({ error: 'يجب شراء هذه السبحة أولاً من المتجر' });
      return;
    }

    userWallet.equippedTasbeehId = skin.id;
    if (!userDataStore[ctx.uid]) userDataStore[ctx.uid] = {};
    userDataStore[ctx.uid].wallet = userWallet;
    writeUserDataStore(userDataStore);

    res.json({
      success: true,
      equippedTasbeehId: userWallet.equippedTasbeehId,
      ownedTasbeehIds: userWallet.ownedTasbeehIds,
    });
  });

  // =========================================================================
  // VERIFIED KUTUB AL-SITTAH COMPLETE HADITH BOOKS API (Cached on server)
  // =========================================================================

  interface CachedHadithEntry {
    hadithnumber: number;
    arabicnumber: number;
    text: string;
    normalizedText: string;
    grades: Array<{ name: string; grade: string }>;
    sectionId: string;
    sectionTitle: string;
  }

  interface CachedHadithBook {
    book: string;
    nameAr: string;
    author: string;
    sections: Array<{ id: string; title: string; count: number }>;
    hadiths: CachedHadithEntry[];
  }

  const HADITH_BOOKS_META: Record<
    string,
    { nameAr: string; author: string; editionFile: string }
  > = {
    bukhari: {
      nameAr: 'صحيح البخاري',
      author: 'الإمام محمد بن إسماعيل البخاري',
      editionFile: 'ara-bukhari.min.json',
    },
    muslim: {
      nameAr: 'صحيح مسلم',
      author: 'الإمام مسلم بن الحجاج النيسابوري',
      editionFile: 'ara-muslim.min.json',
    },
    abudawud: {
      nameAr: 'سنن أبي داود',
      author: 'الإمام سليمان بن الأشعث السجستاني',
      editionFile: 'ara-abudawud.min.json',
    },
    tirmidhi: {
      nameAr: 'جامع الترمذي',
      author: 'الإمام محمد بن عيسى الترمذي',
      editionFile: 'ara-tirmidhi.min.json',
    },
    nasai: {
      nameAr: 'سنن النسائي',
      author: 'الإمام أحمد بن شعيب النسائي',
      editionFile: 'ara-nasai.min.json',
    },
    ibnmajah: {
      nameAr: 'سنن ابن ماجه',
      author: 'الإمام محمد بن يزيد ابن ماجه',
      editionFile: 'ara-ibnmajah.min.json',
    },
  };

  const normalizeArForHadith = (input: string): string =>
    input
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .trim();

  const hadithBookCache = new Map<string, CachedHadithBook>();

  async function loadVerifiedHadithBook(bookKey: string): Promise<CachedHadithBook> {
    const existing = hadithBookCache.get(bookKey);
    if (existing) return existing;

    const meta = HADITH_BOOKS_META[bookKey];
    const cacheFile = path.resolve(HADITH_CACHE_DIR, `${bookKey}.json`);
    let rawJson: {
      metadata?: { sections?: Record<string, string> };
      hadiths?: Array<{
        hadithnumber?: number;
        arabicnumber?: number;
        text?: string;
        grades?: Array<{ name?: string; grade?: string }>;
        reference?: { book?: number; hadith?: number };
      }>;
    } | null = null;

    if (fs.existsSync(cacheFile)) {
      try {
        rawJson = JSON.parse(fs.readFileSync(cacheFile, 'utf-8'));
      } catch {
        rawJson = null;
      }
    }

    if (!rawJson) {
      const cdnUrl = `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/${meta.editionFile}`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const upstream = await fetch(cdnUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (!upstream.ok) {
        throw new Error(`HTTP_${upstream.status}`);
      }
      const rawText = await upstream.text();
      rawJson = JSON.parse(rawText);
      try {
        fs.writeFileSync(cacheFile, rawText, 'utf-8');
      } catch {
        // Ignore disk cache write errors
      }
    }

    const sectionsDict = rawJson?.metadata?.sections || {};
    const sectionCounts = new Map<string, number>();
    const rawHadiths = Array.isArray(rawJson?.hadiths) ? rawJson.hadiths : [];
    const hadiths: CachedHadithEntry[] = [];

    for (const h of rawHadiths) {
      const text = typeof h?.text === 'string' ? h.text.trim() : '';
      if (!text) continue;
      const secId = h.reference?.book !== undefined ? String(h.reference.book) : '0';
      const secTitle = sectionsDict[secId] || (secId === '0' ? 'مقدمة الكتاب' : `كتاب رقم ${secId}`);
      sectionCounts.set(secId, (sectionCounts.get(secId) || 0) + 1);

      hadiths.push({
        hadithnumber: Number(h.hadithnumber) || hadiths.length + 1,
        arabicnumber: Number(h.arabicnumber) || Number(h.hadithnumber) || hadiths.length + 1,
        text,
        normalizedText: normalizeArForHadith(text),
        grades: Array.isArray(h.grades)
          ? h.grades
              .filter((g) => g && (g.name || g.grade))
              .map((g) => ({ name: String(g.name || ''), grade: String(g.grade || '') }))
          : [],
        sectionId: secId,
        sectionTitle: secTitle,
      });
    }

    const sections = Array.from(sectionCounts.entries())
      .map(([id, count]) => ({
        id,
        title: sectionsDict[id] || (id === '0' ? 'مقدمة الكتاب' : `كتاب ${id}`),
        count,
      }))
      .sort((a, b) => Number(a.id) - Number(b.id));

    const parsedBook: CachedHadithBook = {
      book: bookKey,
      nameAr: meta.nameAr,
      author: meta.author,
      sections,
      hadiths,
    };
    hadithBookCache.set(bookKey, parsedBook);
    return parsedBook;
  }

  app.get('/api/hadith/collection/:book', async (req, res) => {
    const book = String(req.params.book || '').trim().toLowerCase();
    if (!HADITH_BOOKS_META[book]) {
      res.status(400).json({ error: 'مصدر الحديث غير معروف' });
      return;
    }

    try {
      const data = await loadVerifiedHadithBook(book);
      const q = normalizeArForHadith(typeof req.query.q === 'string' ? req.query.q : '');
      const section = typeof req.query.section === 'string' ? req.query.section.trim() : '';
      const numQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(40, Math.max(5, Number(req.query.limit) || 20));

      let filtered = data.hadiths;
      if (section && section !== 'all') {
        filtered = filtered.filter((h) => h.sectionId === section);
      }
      if (q || numQuery) {
        filtered = filtered.filter(
          (h) =>
            (q && h.normalizedText.includes(q)) ||
            (numQuery &&
              (String(h.hadithnumber) === numQuery || String(h.arabicnumber) === numQuery))
        );
      }

      const totalFiltered = filtered.length;
      const totalPages = Math.max(1, Math.ceil(totalFiltered / limit));
      const safePage = Math.min(page, totalPages);
      const start = (safePage - 1) * limit;
      const items = filtered.slice(start, start + limit).map((item) => ({
        hadithnumber: item.hadithnumber,
        arabicnumber: item.arabicnumber,
        text: item.text,
        grades: item.grades,
        sectionId: item.sectionId,
        sectionTitle: item.sectionTitle,
      }));

      res.json({
        book: data.book,
        nameAr: data.nameAr,
        author: data.author,
        totalCount: data.hadiths.length,
        totalFiltered,
        page: safePage,
        totalPages,
        sections: data.sections,
        items,
      });
    } catch (err) {
      console.error(`Failed loading hadith book ${book}:`, err);
      res.status(502).json({
        error: 'تعذر جلب كتاب الحديث الكامل حالياً — تأكد من الاتصال بالإنترنت أو تصفح الأحاديث المحفوظة بدون نت.',
      });
    }
  });

  // Update current user's Name and/or unique Username
  app.patch('/api/account/me', async (req, res) => {
    const ctx = await resolveAuthenticatedRequest(req);
    if (!ctx || !ctx.account) {
      res.status(401).json({ error: 'يجب تسجيل الدخول لتعديل بيانات الحساب' });
      return;
    }

    const { name, username } = (req.body || {}) as { name?: unknown; username?: unknown };
    const nameCheck = validateDisplayName(name ?? ctx.account.name);
    if (!nameCheck.valid) {
      res.status(400).json({ error: nameCheck.error });
      return;
    }

    const usernameCheck = validateUsername(username ?? ctx.account.username);
    if (!usernameCheck.valid) {
      res.status(400).json({ error: usernameCheck.error });
      return;
    }

    const store = readAccountsStore();
    const latestAccount = store.accountsByUid[ctx.uid];
    if (!latestAccount) {
      res.status(404).json({ error: 'الحساب غير موجود' });
      return;
    }

    const existingOwnerUid = store.uidByUsername[usernameCheck.value];
    if (existingOwnerUid && existingOwnerUid !== ctx.uid) {
      res.status(409).json({
        error: 'اسم المستخدم هذا محجوز لحساب آخر، يرجى اختيار اسم فريد',
      });
      return;
    }

    // Release old username if changed and claim new one atomically
    if (latestAccount.username !== usernameCheck.value) {
      delete store.uidByUsername[latestAccount.username];
      store.uidByUsername[usernameCheck.value] = ctx.uid;
    }

    latestAccount.name = nameCheck.value;
    latestAccount.username = usernameCheck.value;
    latestAccount.updatedAtMs = Date.now();
    store.accountsByUid[ctx.uid] = latestAccount;
    writeAccountsStore(store);

    // Update authorName/username on any server-side Noor comments by this user
    const community = readNoorCommunityStore();
    let communityChanged = false;
    Object.values(community.commentsByVideo).forEach((list) => {
      list.forEach((c) => {
        if (c.authorUid === ctx.uid) {
          c.authorName = `${latestAccount.name} (@${latestAccount.username})`;
          c.authorUsername = latestAccount.username;
          communityChanged = true;
        }
      });
    });
    if (communityChanged) {
      writeNoorCommunityStore(community);
    }

    res.json({ user: toPublicAccount(latestAccount, ctx.isAdmin) });
  });

  // Save / sync per-account app data (favorites, bookmarks, progress, etc.)
  app.put('/api/account/data', async (req, res) => {
    const ctx = await resolveAuthenticatedRequest(req);
    if (!ctx || !ctx.account) {
      res.status(401).json({ error: 'غير مصرح بحفظ البيانات' });
      return;
    }
    const payload = req.body;
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      res.status(400).json({ error: 'بيانات غير صالحة' });
      return;
    }

    const safePayload = { ...(payload as Record<string, unknown>) };
    delete safePayload.wallet;

    const userDataStore = readUserDataStore();
    const existingEntry = userDataStore[ctx.uid] || {};
    userDataStore[ctx.uid] = {
      ...existingEntry,
      ...safePayload,
      ...(existingEntry.wallet ? { wallet: existingEntry.wallet } : {}),
      syncedAtMs: Date.now(),
    };
    writeUserDataStore(userDataStore);
    res.json({ ok: true });
  });

  // Permanently delete current user's account, username reservation, synced data, and Noor interactions
  app.delete('/api/account/me', async (req, res) => {
    const ctx = await resolveAuthenticatedRequest(req);
    if (!ctx) {
      res.status(401).json({ error: 'يجب تسجيل الدخول أولاً لحذف الحساب' });
      return;
    }

    const store = readAccountsStore();
    const account = store.accountsByUid[ctx.uid];
    if (account) {
      delete store.uidByUsername[account.username];
      delete store.accountsByUid[ctx.uid];
      writeAccountsStore(store);
    }

    const userDataStore = readUserDataStore();
    if (userDataStore[ctx.uid]) {
      delete userDataStore[ctx.uid];
      writeUserDataStore(userDataStore);
    }

    // Clean up any server-side Noor community likes, comments, and saved videos
    const community = readNoorCommunityStore();
    let changed = false;
    Object.keys(community.likesByVideo).forEach((videoId) => {
      if (community.likesByVideo[videoId]?.[ctx.uid]) {
        delete community.likesByVideo[videoId][ctx.uid];
        changed = true;
      }
    });
    Object.keys(community.commentsByVideo).forEach((videoId) => {
      const before = community.commentsByVideo[videoId]?.length || 0;
      community.commentsByVideo[videoId] = (community.commentsByVideo[videoId] || []).filter(
        (c) => c.authorUid !== ctx.uid
      );
      if (community.commentsByVideo[videoId].length !== before) {
        changed = true;
      }
    });
    if (community.savedByUser[ctx.uid]) {
      delete community.savedByUser[ctx.uid];
      changed = true;
    }
    if (changed) {
      writeNoorCommunityStore(community);
    }

    res.json({ deleted: true });
  });

  // =========================================================================
  // NOOR COMMUNITY ENDPOINTS (Persists Likes, Comments, Saved Videos for Manual Users)
  // =========================================================================

  app.get('/api/noor/community', async (req, res) => {
    const ctx = await resolveAuthenticatedRequest(req);
    const community = readNoorCommunityStore();

    const likesCountByVideo: Record<string, number> = {};
    const userLikedVideoIds: Record<string, boolean> = {};

    Object.entries(community.likesByVideo).forEach(([videoId, uidMap]) => {
      const uids = Object.keys(uidMap || {});
      likesCountByVideo[videoId] = uids.length;
      if (ctx && uidMap?.[ctx.uid]) {
        userLikedVideoIds[videoId] = true;
      }
    });

    const commentsCountByVideo: Record<string, number> = {};
    Object.entries(community.commentsByVideo).forEach(([videoId, list]) => {
      commentsCountByVideo[videoId] = Array.isArray(list) ? list.length : 0;
    });

    const userSavedMap = ctx ? community.savedByUser[ctx.uid] || {} : {};
    const userSavedVideos = Object.values(userSavedMap).sort((a, b) => b.savedAtMs - a.savedAtMs);

    res.json({
      likesCountByVideo,
      commentsCountByVideo,
      userLikedVideoIds,
      userSavedVideos,
    });
  });

  app.get('/api/noor/community/comments/:videoId', (req, res) => {
    const videoId = String(req.params.videoId || '');
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(videoId)) {
      res.status(400).json({ error: 'معرف فيديو غير صالح' });
      return;
    }
    const community = readNoorCommunityStore();
    const list = [...(community.commentsByVideo[videoId] || [])].sort(
      (a, b) => b.createdAtMs - a.createdAtMs
    );
    res.json({ comments: list });
  });

  app.post('/api/noor/community/like', async (req, res) => {
    const ctx = await resolveAuthenticatedRequest(req);
    if (!ctx || !ctx.account) {
      res.status(401).json({ error: 'يجب تسجيل الدخول للإعجاب بالمقاطع' });
      return;
    }
    const videoId = String((req.body as { videoId?: unknown })?.videoId || '');
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(videoId)) {
      res.status(400).json({ error: 'معرف فيديو غير صالح' });
      return;
    }

    const community = readNoorCommunityStore();
    if (!community.likesByVideo[videoId]) {
      community.likesByVideo[videoId] = {};
    }

    const currentlyLiked = Boolean(community.likesByVideo[videoId][ctx.uid]);
    if (currentlyLiked) {
      delete community.likesByVideo[videoId][ctx.uid];
    } else {
      community.likesByVideo[videoId][ctx.uid] = Date.now();
    }
    writeNoorCommunityStore(community);

    res.json({
      liked: !currentlyLiked,
      serverLikesCount: Object.keys(community.likesByVideo[videoId]).length,
    });
  });

  app.post('/api/noor/community/comment', async (req, res) => {
    const ctx = await resolveAuthenticatedRequest(req);
    if (!ctx || !ctx.account) {
      res.status(401).json({ error: 'يجب تسجيل الدخول لإضافة تعليق' });
      return;
    }
    const { videoId, text } = (req.body || {}) as { videoId?: unknown; text?: unknown };
    const cleanVideoId = String(videoId || '');
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(cleanVideoId)) {
      res.status(400).json({ error: 'معرف فيديو غير صالح' });
      return;
    }

    const textCheck = validateServerCommentText(text);
    if (!textCheck.valid) {
      res.status(400).json({ error: textCheck.error });
      return;
    }

    const comment: NoorCommunityComment = {
      id: `sc_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      videoId: cleanVideoId,
      authorUid: ctx.uid,
      authorName: `${ctx.account.name} (@${ctx.account.username})`,
      authorUsername: ctx.account.username,
      text: textCheck.cleanText,
      createdAtMs: Date.now(),
    };

    const community = readNoorCommunityStore();
    if (!community.commentsByVideo[cleanVideoId]) {
      community.commentsByVideo[cleanVideoId] = [];
    }
    community.commentsByVideo[cleanVideoId].unshift(comment);
    writeNoorCommunityStore(community);

    res.status(201).json({
      comment,
      serverCommentsCount: community.commentsByVideo[cleanVideoId].length,
    });
  });

  app.delete('/api/noor/community/comment/:videoId/:commentId', async (req, res) => {
    const ctx = await resolveAuthenticatedRequest(req);
    if (!ctx) {
      res.status(401).json({ error: 'يجب تسجيل الدخول أولاً' });
      return;
    }
    const videoId = String(req.params.videoId || '');
    const commentId = String(req.params.commentId || '');
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(videoId) || !/^[a-zA-Z0-9_-]{1,128}$/.test(commentId)) {
      res.status(400).json({ error: 'معرف غير صالح' });
      return;
    }

    const community = readNoorCommunityStore();
    const list = community.commentsByVideo[videoId] || [];
    const target = list.find((c) => c.id === commentId);
    if (!target) {
      res.status(404).json({ error: 'التعليق غير موجود' });
      return;
    }
    if (target.authorUid !== ctx.uid && !ctx.isAdmin) {
      res.status(403).json({ error: 'غير مصرح لك بحذف هذا التعليق' });
      return;
    }

    community.commentsByVideo[videoId] = list.filter((c) => c.id !== commentId);
    writeNoorCommunityStore(community);
    res.json({ deleted: true });
  });

  app.post('/api/noor/community/save', async (req, res) => {
    const ctx = await resolveAuthenticatedRequest(req);
    if (!ctx || !ctx.account) {
      res.status(401).json({ error: 'يجب تسجيل الدخول لحفظ المقاطع' });
      return;
    }
    const body = (req.body || {}) as Partial<NoorCommunitySavedItem>;
    const videoId = String(body.videoId || '');
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(videoId)) {
      res.status(400).json({ error: 'معرف فيديو غير صالح' });
      return;
    }

    const community = readNoorCommunityStore();
    if (!community.savedByUser[ctx.uid]) {
      community.savedByUser[ctx.uid] = {};
    }

    const currentlySaved = Boolean(community.savedByUser[ctx.uid][videoId]);
    if (currentlySaved) {
      delete community.savedByUser[ctx.uid][videoId];
      writeNoorCommunityStore(community);
      res.json({ saved: false });
      return;
    }

    community.savedByUser[ctx.uid][videoId] = {
      videoId,
      userId: ctx.uid,
      title: String(body.title || '').slice(0, 120),
      description: String(body.description || '').slice(0, 800),
      coverUrl: String(body.coverUrl || '').slice(0, 500),
      videoUrl: String(body.videoUrl || '').slice(0, 500),
      storageFile: String(body.storageFile || '').slice(0, 200),
      savedAtMs: Date.now(),
    };
    writeNoorCommunityStore(community);
    res.json({ saved: true });
  });

  app.delete('/api/noor/community/save/:videoId', async (req, res) => {
    const ctx = await resolveAuthenticatedRequest(req);
    if (!ctx) {
      res.status(401).json({ error: 'يجب تسجيل الدخول أولاً' });
      return;
    }
    const videoId = String(req.params.videoId || '');
    const community = readNoorCommunityStore();
    if (community.savedByUser[ctx.uid]?.[videoId]) {
      delete community.savedByUser[ctx.uid][videoId];
      writeNoorCommunityStore(community);
    }
    res.json({ removed: true });
  });

  // =========================================================================
  // EXISTING NOOR ADMIN & MEDIA ROUTES
  // =========================================================================

  // Check admin status endpoint (verified via ID token)
  app.get('/api/noor/auth-status', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.json({ isAdmin: false });
        return;
      }
      const token = authHeader.slice(7).trim();
      if (token.startsWith('man.')) {
        res.json({ isAdmin: false });
        return;
      }
      const decoded = await adminAuth.verifyIdToken(token);
      const isAdmin =
        Boolean(decoded.email_verified) &&
        (decoded.email || '').toLowerCase() === ADMIN_EMAIL;
      res.json({ isAdmin });
    } catch {
      res.json({ isAdmin: false });
    }
  });

  // Upload video & optional cover image (Admin only)
  app.post(
    '/api/noor/upload',
    requireVerifiedAdmin,
    (req, res, next) => {
      upload.fields([
        { name: 'video', maxCount: 1 },
        { name: 'cover', maxCount: 1 },
      ])(req, res, (err: unknown) => {
        if (err) {
          const message = err instanceof Error ? err.message : 'فشل رفع الملف';
          res.status(400).json({ error: message });
          return;
        }
        next();
      });
    },
    (req, res) => {
      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const videoFileObj = files?.video?.[0];
      const coverFileObj = files?.cover?.[0];

      if (!videoFileObj && !coverFileObj) {
        res.status(400).json({ error: 'لم يتم إرفاق ملف فيديو أو صورة غلاف' });
        return;
      }

      res.json({
        videoFile: videoFileObj?.filename || '',
        videoUrl: videoFileObj ? `/api/noor/media/${videoFileObj.filename}` : '',
        coverFile: coverFileObj?.filename || '',
        coverUrl: coverFileObj ? `/api/noor/media/${coverFileObj.filename}` : '',
      });
    }
  );

  // Range-enabled streaming for videos and covers
  app.get('/api/noor/media/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    const filePath = resolveUploadFile(filename);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'الملف غير موجود' });
      return;
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const contentType = getContentType(filename);
    const range = req.headers.range;

    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Accept-Ranges', 'bytes');

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? Math.min(parseInt(parts[1], 10), fileSize - 1) : fileSize - 1;
      if (Number.isNaN(start) || start >= fileSize || end < start) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': contentType,
      });
      fs.createReadStream(filePath).pipe(res);
    }
  });

  // Direct video download with proper filename & Content-Length for progress tracking
  app.get('/api/noor/download/:filename', (req, res) => {
    const filename = String(req.params.filename || '');
    const filePath = resolveUploadFile(filename);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'ملف الفيديو غير موجود للتحميل' });
      return;
    }

    const stat = fs.statSync(filePath);
    const ext = path.extname(filename).toLowerCase() || '.mp4';
    const rawTitle = typeof req.query.title === 'string' ? req.query.title.trim() : 'نور-يلا-صلي';
    const cleanArabicTitle = rawTitle.replace(/[\\/:*?"<>|]/g, '').slice(0, 60) || 'noor-video';
    const encodedUtf8Name = encodeURIComponent(`${cleanArabicTitle}${ext}`);

    res.setHeader('Content-Length', stat.size);
    res.setHeader('Content-Type', getContentType(filename));
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="noor-yalla-salli${ext}"; filename*=UTF-8''${encodedUtf8Name}`
    );
    fs.createReadStream(filePath).pipe(res);
  });

  // Delete uploaded media file (Admin only)
  app.delete('/api/noor/media/:filename', requireVerifiedAdmin, (req, res) => {
    const filename = String(req.params.filename || '');
    if (!filename || filename === 'views.json') {
      res.status(400).json({ error: 'اسم ملف غير صالح' });
      return;
    }
    const filePath = resolveUploadFile(filename);
    if (!filePath) {
      res.status(400).json({ error: 'مسار غير صالح' });
      return;
    }
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    res.json({ deleted: true });
  });

  // List uploaded Noor media filenames currently available on disk
  app.get('/api/noor/available-media', (_req, res) => {
    try {
      const files = fs
        .readdirSync(UPLOADS_DIR)
        .filter((f) => f && f !== 'views.json' && !f.startsWith('.'));
      res.json({ files });
    } catch {
      res.json({ files: [] });
    }
  });

  // Get view counts map
  app.get('/api/noor/views', (_req, res) => {
    res.json(readViewsStore());
  });

  // Record a real view (works for both visitors and signed-in users, deduplicated per session/2min)
  app.post('/api/noor/views/:videoId', (req, res) => {
    const videoId = String(req.params.videoId || '');
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(videoId)) {
      res.status(400).json({ error: 'معرف فيديو غير صالح' });
      return;
    }

    const sessionKey = `${String(req.headers['x-session-id'] || req.ip || 'anon')}_${videoId}`;
    const now = Date.now();
    const lastViewed = recentViewCache.get(sessionKey) || 0;
    const views = readViewsStore();

    if (now - lastViewed > 2 * 60 * 1000) {
      recentViewCache.set(sessionKey, now);
      views[videoId] = (views[videoId] || 0) + 1;
      writeViewsStore(views);
    }

    res.json({ videoId, viewsCount: views[videoId] || 0 });
  });

  // Live YouTube RSS + Shorts aggregator strictly for the 6 verified Sheikhs
  let noorYoutubeCache: { expiresAt: number; videos: NoorYouTubeVideo[] } | null = null;

  app.get('/api/noor/youtube-feed', async (_req, res) => {
    try {
      if (noorYoutubeCache && noorYoutubeCache.expiresAt > Date.now()) {
        res.json({ videos: noorYoutubeCache.videos, sheikhs: NOOR_SHEIKHS });
        return;
      }

      const collected: NoorYouTubeVideo[] = [...NOOR_VERIFIED_VIDEOS];
      const seenIds = new Set<string>(collected.map((v) => v.id));

      await Promise.allSettled(
        NOOR_SHEIKHS.map(async (sheikh) => {
          try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 5000);

            const [rssRes, shortsRes] = await Promise.allSettled([
              fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${sheikh.channelId}`, {
                signal: controller.signal,
              }),
              fetch(`https://www.youtube.com/channel/${sheikh.channelId}/shorts`, {
                headers: { 'Accept-Language': 'ar,en;q=0.9' },
                signal: controller.signal,
              }),
            ]);

            clearTimeout(timer);

            const shortsIdSet = new Set<string>();
            if (shortsRes.status === 'fulfilled' && shortsRes.value.ok) {
              const shortsHtml = await shortsRes.value.text();
              const matches = shortsHtml.matchAll(/\/shorts\/([a-zA-Z0-9_-]{11})/g);
              let count = 0;
              for (const m of matches) {
                const vid = m[1];
                if (vid && !shortsIdSet.has(vid)) {
                  shortsIdSet.add(vid);
                  count++;
                  if (count >= 15) break;
                }
              }
            }

            // Append discovered Shorts
            for (const shortId of shortsIdSet) {
              if (!seenIds.has(shortId)) {
                seenIds.add(shortId);
                collected.unshift({
                  id: shortId,
                  title: `مقطع قصير — ${sheikh.name}`,
                  sheikhId: sheikh.id,
                  sheikhName: sheikh.name,
                  channelTitle: sheikh.channelTitle,
                  channelUrl: sheikh.channelUrl,
                  category: 'shorts',
                  isShort: true,
                });
              }
            }

            if (rssRes.status === 'fulfilled' && rssRes.value.ok) {
              const xml = await rssRes.value.text();
              const entries = xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g);
              let rssCount = 0;
              for (const entry of entries) {
                const block = entry[1] || '';
                const vidMatch = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/);
                const titleMatch = block.match(/<title>([^<]+)<\/title>/);
                const linkMatch = block.match(/href="([^"]+)"/);
                const vid = vidMatch?.[1]?.trim();
                const title = titleMatch?.[1]?.trim() || sheikh.name;
                const href = linkMatch?.[1] || '';
                if (!vid || seenIds.has(vid)) continue;
                seenIds.add(vid);
                const isShort =
                  href.includes('/shorts/') ||
                  shortsIdSet.has(vid) ||
                  /#shorts|شورتس|مقطع قصير/i.test(title);
                const isQuran =
                  sheikh.specialty === 'quran' ||
                  /قرآن|تلاوة|سورة|آيات|تجويد/i.test(title);
                const category: NoorVideoCategory = isShort
                  ? 'shorts'
                  : isQuran
                  ? 'quran'
                  : 'lessons';

                collected.push({
                  id: vid,
                  title,
                  sheikhId: sheikh.id,
                  sheikhName: sheikh.name,
                  channelTitle: sheikh.channelTitle,
                  channelUrl: sheikh.channelUrl,
                  category,
                  isShort,
                });
                rssCount++;
                if (rssCount >= 15) break;
              }
            }
          } catch {
            // keep fallback videos safely
          }
        })
      );

      // Interleave videos cleanly so Shorts and diverse Sheikhs appear right away
      const prioritized: NoorYouTubeVideo[] = [];
      const maxLen = collected.length;
      const bySheikh: Record<string, NoorYouTubeVideo[]> = {};
      NOOR_SHEIKHS.forEach((s) => {
        bySheikh[s.id] = collected.filter((v) => v.sheikhId === s.id);
      });
      for (let round = 0; round < maxLen; round++) {
        let addedAny = false;
        // Start each round with Yousef Elkott Shorts/videos, Alafasy, Minshawi, Hassan, Elazab, Sabra
        for (const s of [
          NOOR_SHEIKHS[5],
          NOOR_SHEIKHS[0],
          NOOR_SHEIKHS[1],
          NOOR_SHEIKHS[2],
          NOOR_SHEIKHS[3],
          NOOR_SHEIKHS[4],
        ]) {
          const item = bySheikh[s.id]?.[round];
          if (item) {
            prioritized.push(item);
            addedAny = true;
          }
        }
        if (!addedAny) break;
      }

      noorYoutubeCache = {
        expiresAt: Date.now() + 30 * 60 * 1000,
        videos: prioritized.length > 0 ? prioritized : NOOR_VERIFIED_VIDEOS,
      };
      res.json({ videos: noorYoutubeCache.videos, sheikhs: NOOR_SHEIKHS });
    } catch {
      res.json({ videos: NOOR_VERIFIED_VIDEOS, sheikhs: NOOR_SHEIKHS });
    }
  });

  // Allowlisted audio download proxy for reliable offline Adhan & Quran MP3 caching
  app.get('/api/audio/proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'رابط الصوت مطلوب' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'رابط غير صالح' });
      return;
    }

    if (parsed.protocol !== 'https:') {
      res.status(400).json({ error: 'يسمح بالروابط الآمنة HTTPS فقط' });
      return;
    }

    const host = parsed.hostname.toLowerCase();
    const isAllowedHost =
      host === 'archive.org' ||
      host.endsWith('.archive.org') ||
      host.endsWith('.mp3quran.net') ||
      host === 'cdn.islamic.network';

    if (!isAllowedHost) {
      res.status(403).json({ error: 'مصدر الصوت غير مدرج ضمن المصادر المعتمدة' });
      return;
    }

    const controller = new AbortController();
    req.on('close', () => controller.abort());

    try {
      const upstream = await fetch(parsed.toString(), {
        redirect: 'follow',
        signal: controller.signal,
      });

      if (!upstream.ok || !upstream.body) {
        res.status(upstream.status || 502).json({ error: 'تعذر جلب الملف الصوتي من المصدر' });
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'audio/mpeg';
      const contentLength = upstream.headers.get('content-length');

      res.setHeader('Content-Type', contentType);
      if (contentLength) {
        res.setHeader('Content-Length', contentLength);
      }
      res.setHeader('Cache-Control', 'public, max-age=86400');

      const bodyStream = upstream.body as unknown as AsyncIterable<Uint8Array>;
      for await (const chunk of bodyStream) {
        if (controller.signal.aborted) break;
        if (!res.write(chunk)) {
          await new Promise<void>((resolve) => res.once('drain', resolve));
        }
      }
      res.end();
    } catch {
      if (!res.headersSent) {
        res.status(502).json({ error: 'تعذر تحميل الملف الصوتي حالياً' });
      } else {
        res.end();
      }
    }
  });

  // Speech transcription endpoint for «مصحفي بيحفظني» recorded Quran recitation
  app.post('/api/memorizer/transcribe', audioMemoryUpload.single('audio'), async (req, res) => {
    try {
      if (!geminiAi) {
        res.status(503).json({ error: 'خدمة تفريغ الصوت غير مفعلة حالياً' });
        return;
      }
      const file = req.file;
      if (!file || !file.buffer || file.buffer.length === 0) {
        res.status(400).json({ error: 'لم يتم استلام تسجيل صوتي' });
        return;
      }

      const rawMime = (file.mimetype || 'audio/webm').split(';')[0].trim().toLowerCase();
      const allowedMimes = new Set([
        'audio/webm',
        'audio/mp4',
        'audio/mpeg',
        'audio/mp3',
        'audio/wav',
        'audio/ogg',
        'audio/aac',
        'audio/flac',
      ]);
      const mimeType = allowedMimes.has(rawMime) ? rawMime : 'audio/webm';

      const audioPart = {
        inlineData: {
          mimeType,
          data: file.buffer.toString('base64'),
        },
      };

      const response = await geminiAi.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            audioPart,
            {
              text: 'فرّغ الكلام العربي المسموع في هذا التسجيل الصوتي لتلاوة قرآنية بدقة تامة كما نُطق، وأخرج النص العربي فقط بدون أي شرح أو علامات ترقيم.',
            },
          ],
        },
      });

      const transcript = (response.text || '').trim();
      res.json({ transcript });
    } catch (err) {
      console.error('Memorizer transcribe error:', err);
      res.status(502).json({ error: 'تعذر تحليل التسجيل الصوتي حالياً' });
    }
  });

  // =========================================================================
  // NOOR DEEP LINKS (App Links / Dynamic Links) & REFERRAL REWARDS APIs
  // =========================================================================

  interface NoorReferralClaimRecord {
    claimId: string;
    friendDeviceId: string;
    videoId: string;
    createdAtMs: number;
    claimedBySender: boolean;
  }

  interface NoorReferrerRecord {
    inviteCode: string;
    ownerDeviceId: string;
    ownerUid?: string;
    sharesCount: number;
    claims: NoorReferralClaimRecord[];
    updatedAtMs: number;
  }

  interface NoorReferralsStore {
    referrers: Record<string, NoorReferrerRecord>;
  }

  interface NoorDeferredLinkRecord {
    token: string;
    videoId: string;
    refCode: string;
    ipKey: string;
    createdAtMs: number;
    consumed: boolean;
  }

  function readReferralsStore(): NoorReferralsStore {
    const parsed = readJsonFile<Partial<NoorReferralsStore>>(NOOR_REFERRALS_FILE, {});
    return {
      referrers: parsed.referrers && typeof parsed.referrers === 'object' ? parsed.referrers : {},
    };
  }

  function writeReferralsStore(store: NoorReferralsStore): void {
    atomicWriteJson(NOOR_REFERRALS_FILE, store);
  }

  function readDeferredLinksStore(): Record<string, NoorDeferredLinkRecord> {
    const parsed = readJsonFile<Record<string, NoorDeferredLinkRecord>>(NOOR_DEFERRED_LINKS_FILE, {});
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  }

  function writeDeferredLinksStore(store: Record<string, NoorDeferredLinkRecord>): void {
    atomicWriteJson(NOOR_DEFERRED_LINKS_FILE, store);
  }

  function escapeHtmlAttr(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseCookiesHeader(header: string | undefined): Record<string, string> {
    const out: Record<string, string> = {};
    if (!header) return out;
    header.split(';').forEach((pair) => {
      const idx = pair.indexOf('=');
      if (idx <= 0) return;
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      if (k) {
        try {
          out[k] = decodeURIComponent(v);
        } catch {
          out[k] = v;
        }
      }
    });
    return out;
  }

  function getClientFingerprintIpKey(req: express.Request): string {
    const ip = String(req.headers['x-forwarded-for'] || req.ip || 'unknown')
      .split(',')[0]
      .trim();
    const ua = String(req.headers['user-agent'] || '').slice(0, 80);
    return crypto.createHash('sha256').update(`${ip}|${ua}`).digest('hex').slice(0, 24);
  }

  async function resolveNoorVideoMetadata(videoId: string): Promise<NoorYouTubeVideo> {
    const pool = noorYoutubeCache?.videos || NOOR_VERIFIED_VIDEOS;
    const found = pool.find((v) => v.id === videoId) || NOOR_VERIFIED_VIDEOS.find((v) => v.id === videoId);
    if (found) return found;

    // Fetch public YouTube oEmbed metadata for any valid YouTube ID
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (oembedRes.ok) {
        const meta = (await oembedRes.json()) as { title?: string; author_name?: string; author_url?: string };
        const matchedSheikh = NOOR_SHEIKHS.find(
          (s) =>
            (meta.author_name && meta.author_name.includes(s.name)) ||
            (meta.author_url && s.channelUrl && meta.author_url.includes(s.channelId))
        );
        return {
          id: videoId,
          title: (meta.title || 'مقطع نور على يلا صلي').slice(0, 140),
          sheikhId: matchedSheikh?.id || 'elkott',
          sheikhName: matchedSheikh?.name || meta.author_name || 'قسم نور · يلا صلي',
          channelTitle: matchedSheikh?.channelTitle || meta.author_name || 'يلا صلي',
          channelUrl: matchedSheikh?.channelUrl || meta.author_url || `https://www.youtube.com/watch?v=${videoId}`,
          category: 'shorts',
          isShort: true,
        };
      }
    } catch {
      // fallback cleanly below
    }

    return {
      id: videoId,
      title: 'شاهد هذا الفيديو المبارك في قسم نور على يلا صلي',
      sheikhId: 'elkott',
      sheikhName: 'قسم نور · يلا صلي',
      channelTitle: 'يلا صلي',
      channelUrl: `https://www.youtube.com/watch?v=${videoId}`,
      category: 'shorts',
      isShort: true,
    };
  }

  // Android Digital Asset Links & iOS Universal Links
  app.get('/.well-known/assetlinks.json', (_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.json([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'com.yalasally.app',
          sha256_cert_fingerprints: [
            process.env.ANDROID_APP_SHA256 ||
              '00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00:00',
          ],
        },
      },
    ]);
  });

  app.get('/.well-known/apple-app-site-association', (_req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.json({
      applinks: {
        apps: [],
        details: [
          {
            appID: 'YALLASALLI.com.yalasally.app',
            paths: ['/noor/*', '/noor'],
          },
        ],
      },
    });
  });

  // Resolve any Noor video metadata for Deep Link landing page
  app.get('/api/noor/video/:videoId', async (req, res) => {
    const videoId = String(req.params.videoId || '').trim();
    if (!/^[a-zA-Z0-9_-]{3,128}$/.test(videoId)) {
      res.status(400).json({ error: 'معرف الفيديو غير صالح' });
      return;
    }
    const video = await resolveNoorVideoMetadata(videoId);
    res.json({
      video,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      deepLinkUrl: `https://yalasally.app/noor/${videoId}`,
    });
  });

  // Save deferred deep link before sending user to Google Play / App Install
  app.post('/api/noor/deep-link/defer', (req, res) => {
    const body = (req.body || {}) as { videoId?: unknown; refCode?: unknown };
    const videoId = typeof body.videoId === 'string' ? body.videoId.trim() : '';
    const refCode = typeof body.refCode === 'string' ? body.refCode.trim() : '';
    if (!/^[a-zA-Z0-9_-]{3,128}$/.test(videoId)) {
      res.status(400).json({ error: 'معرف الفيديو غير صالح' });
      return;
    }
    const cleanRef = /^[a-zA-Z0-9_-]{4,32}$/.test(refCode) ? refCode : '';
    const token = crypto.randomBytes(12).toString('hex');
    const ipKey = getClientFingerprintIpKey(req);
    const store = readDeferredLinksStore();

    // Prune entries older than 48 hours
    const cutoff = Date.now() - 48 * 60 * 60 * 1000;
    Object.keys(store).forEach((k) => {
      if (store[k].createdAtMs < cutoff) delete store[k];
    });

    store[token] = {
      token,
      videoId,
      refCode: cleanRef,
      ipKey,
      createdAtMs: Date.now(),
      consumed: false,
    };
    writeDeferredLinksStore(store);

    res.setHeader(
      'Set-Cookie',
      `ys_deferred_noor=${encodeURIComponent(JSON.stringify({ token, videoId, refCode: cleanRef }))}; Path=/; Max-Age=86400; SameSite=Lax`
    );
    res.json({ ok: true, token, videoId, refCode: cleanRef });
  });

  // Consume deferred deep link on first app open after installation
  app.get('/api/noor/deep-link/consume', (req, res) => {
    const cookies = parseCookiesHeader(req.headers.cookie);
    const store = readDeferredLinksStore();
    const ipKey = getClientFingerprintIpKey(req);
    let matched: NoorDeferredLinkRecord | undefined;

    if (cookies.ys_deferred_noor) {
      try {
        const parsed = JSON.parse(cookies.ys_deferred_noor) as { token?: string; videoId?: string; refCode?: string };
        if (parsed.token && store[parsed.token] && !store[parsed.token].consumed) {
          matched = store[parsed.token];
        } else if (parsed.videoId && /^[a-zA-Z0-9_-]{3,128}$/.test(parsed.videoId)) {
          res.setHeader('Set-Cookie', 'ys_deferred_noor=; Path=/; Max-Age=0; SameSite=Lax');
          res.json({
            found: true,
            videoId: parsed.videoId,
            refCode: parsed.refCode && /^[a-zA-Z0-9_-]{4,32}$/.test(parsed.refCode) ? parsed.refCode : '',
          });
          return;
        }
      } catch {
        // fallback to IP+UA fingerprint below
      }
    }

    if (!matched) {
      const recentCutoff = Date.now() - 30 * 60 * 1000; // 30-min install window
      matched = Object.values(store)
        .filter((item) => !item.consumed && item.ipKey === ipKey && item.createdAtMs >= recentCutoff)
        .sort((a, b) => b.createdAtMs - a.createdAtMs)[0];
    }

    if (!matched) {
      res.json({ found: false });
      return;
    }

    matched.consumed = true;
    store[matched.token] = matched;
    writeDeferredLinksStore(store);
    res.setHeader('Set-Cookie', 'ys_deferred_noor=; Path=/; Max-Age=0; SameSite=Lax');
    res.json({
      found: true,
      videoId: matched.videoId,
      refCode: matched.refCode,
    });
  });

  // Register device/user invite code for Noor referral tracking (no account required)
  app.post('/api/noor/referrals/register', async (req, res) => {
    const ctx = await resolveAuthenticatedRequest(req).catch(() => null);
    const body = (req.body || {}) as {
      inviteCode?: unknown;
      deviceId?: unknown;
      incrementShare?: unknown;
    };
    const inviteCode = typeof body.inviteCode === 'string' ? body.inviteCode.trim() : '';
    const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : '';

    if (!/^[a-zA-Z0-9_-]{4,32}$/.test(inviteCode) || !/^[a-zA-Z0-9_-]{4,64}$/.test(deviceId)) {
      res.status(400).json({ error: 'بيانات الدعوة غير صالحة' });
      return;
    }

    const store = readReferralsStore();
    const existing = store.referrers[inviteCode];
    if (!existing) {
      store.referrers[inviteCode] = {
        inviteCode,
        ownerDeviceId: deviceId,
        ownerUid: ctx?.uid,
        sharesCount: body.incrementShare ? 1 : 0,
        claims: [],
        updatedAtMs: Date.now(),
      };
    } else {
      if (ctx?.uid && !existing.ownerUid) existing.ownerUid = ctx.uid;
      if (body.incrementShare) existing.sharesCount = (existing.sharesCount || 0) + 1;
      existing.updatedAtMs = Date.now();
    }
    writeReferralsStore(store);

    const record = store.referrers[inviteCode];
    res.json({
      inviteCode,
      sharesCount: record.sharesCount,
      totalInvited: record.claims.length,
    });
  });

  // Claim a referral when a friend installs / opens the app from a Noor deep link
  app.post('/api/noor/referrals/claim', (req, res) => {
    const body = (req.body || {}) as {
      refCode?: unknown;
      friendDeviceId?: unknown;
      videoId?: unknown;
    };
    const refCode = typeof body.refCode === 'string' ? body.refCode.trim() : '';
    const friendDeviceId = typeof body.friendDeviceId === 'string' ? body.friendDeviceId.trim() : '';
    const videoId = typeof body.videoId === 'string' ? body.videoId.trim() : '';

    if (!/^[a-zA-Z0-9_-]{4,32}$/.test(refCode) || !/^[a-zA-Z0-9_-]{4,64}$/.test(friendDeviceId)) {
      res.status(400).json({ error: 'رمز الدعوة غير صالح' });
      return;
    }

    const store = readReferralsStore();
    if (!store.referrers[refCode]) {
      store.referrers[refCode] = {
        inviteCode: refCode,
        ownerDeviceId: 'remote_sender',
        sharesCount: 1,
        claims: [],
        updatedAtMs: Date.now(),
      };
    }

    const refRecord = store.referrers[refCode];
    if (refRecord.ownerDeviceId === friendDeviceId) {
      res.json({ credited: false, selfSameDevice: true, totalInvited: refRecord.claims.length });
      return;
    }

    const alreadyClaimed = refRecord.claims.some((c) => c.friendDeviceId === friendDeviceId);
    if (alreadyClaimed) {
      res.json({ credited: false, duplicate: true, totalInvited: refRecord.claims.length });
      return;
    }

    const claim: NoorReferralClaimRecord = {
      claimId: `ref_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
      friendDeviceId,
      videoId: /^[a-zA-Z0-9_-]{3,128}$/.test(videoId) ? videoId : 'noor',
      createdAtMs: Date.now(),
      claimedBySender: false,
    };
    refRecord.claims.push(claim);
    refRecord.updatedAtMs = Date.now();
    writeReferralsStore(store);

    res.status(201).json({
      credited: true,
      claimId: claim.claimId,
      totalInvited: refRecord.claims.length,
    });
  });

  // Sync unclaimed referral awards (+200 Hasanat each) back to sender's Build Your Jannah
  app.post('/api/noor/referrals/sync', (req, res) => {
    const body = (req.body || {}) as { inviteCode?: unknown; deviceId?: unknown };
    const inviteCode = typeof body.inviteCode === 'string' ? body.inviteCode.trim() : '';
    const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : '';
    if (!/^[a-zA-Z0-9_-]{4,32}$/.test(inviteCode)) {
      res.status(400).json({ error: 'رمز الدعوة غير صالح' });
      return;
    }

    const store = readReferralsStore();
    const record = store.referrers[inviteCode];
    if (!record) {
      if (/^[a-zA-Z0-9_-]{4,64}$/.test(deviceId)) {
        store.referrers[inviteCode] = {
          inviteCode,
          ownerDeviceId: deviceId,
          sharesCount: 0,
          claims: [],
          updatedAtMs: Date.now(),
        };
        writeReferralsStore(store);
      }
      res.json({ inviteCode, totalInvited: 0, sharesCount: 0, unclaimedClaims: [] });
      return;
    }

    const unclaimed = record.claims.filter((c) => !c.claimedBySender);
    if (unclaimed.length > 0) {
      unclaimed.forEach((c) => {
        c.claimedBySender = true;
      });
      record.updatedAtMs = Date.now();
      writeReferralsStore(store);
    }

    res.json({
      inviteCode,
      totalInvited: record.claims.length,
      sharesCount: record.sharesCount || 0,
      unclaimedClaims: unclaimed.map((c) => ({
        claimId: c.claimId,
        videoId: c.videoId,
        createdAtMs: c.createdAtMs,
      })),
    });
  });

  // Social crawler rich OpenGraph card + Deferred Deep Link cookie for /noor/:videoId
  app.get('/noor/:videoId', async (req, res, next) => {
    const videoId = String(req.params.videoId || '').trim();
    const refCode = typeof req.query.ref === 'string' ? req.query.ref.trim() : '';
    const ua = String(req.headers['user-agent'] || '');
    const isCrawler =
      /(WhatsApp|facebookexternalhit|Facebot|TelegramBot|Twitterbot|Discordbot|Slackbot|LinkedInBot)/i.test(ua);

    if (/^[a-zA-Z0-9_-]{3,128}$/.test(videoId)) {
      const cleanRef = /^[a-zA-Z0-9_-]{4,32}$/.test(refCode) ? refCode : '';
      const token = crypto.randomBytes(12).toString('hex');
      const store = readDeferredLinksStore();
      store[token] = {
        token,
        videoId,
        refCode: cleanRef,
        ipKey: getClientFingerprintIpKey(req),
        createdAtMs: Date.now(),
        consumed: false,
      };
      writeDeferredLinksStore(store);
      res.setHeader(
        'Set-Cookie',
        `ys_deferred_noor=${encodeURIComponent(JSON.stringify({ token, videoId, refCode: cleanRef }))}; Path=/; Max-Age=86400; SameSite=Lax`
      );
    }

    if (!isCrawler || !/^[a-zA-Z0-9_-]{3,128}$/.test(videoId)) {
      next();
      return;
    }

    const meta = await resolveNoorVideoMetadata(videoId);
    const title = escapeHtmlAttr(`${meta.title} — ${meta.sheikhName} | نور يلا صلي`);
    const desc = escapeHtmlAttr('شاهد هذا المقطع الإيماني في قسم نور على تطبيق يلا صلي بدون حساب.');
    const thumb = escapeHtmlAttr(`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`);
    const canonical = escapeHtmlAttr(`https://yalasally.app/noor/${videoId}`);

    res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(`<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <meta name="description" content="${desc}" />
  <meta property="og:type" content="video.other" />
  <meta property="og:site_name" content="يلا صلي · نور" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${desc}" />
  <meta property="og:image" content="${thumb}" />
  <meta property="og:url" content="${canonical}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${title}" />
  <meta name="twitter:description" content="${desc}" />
  <meta name="twitter:image" content="${thumb}" />
</head>
<body>
  <h1>${title}</h1>
  <p>${desc}</p>
</body>
</html>`);
  });

  // Mount Vite middleware in development or serve dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
