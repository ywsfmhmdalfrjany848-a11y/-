export const JANNAH_STORAGE_KEY = 'yalla_salli_build_jannah_v1';
export const YALLA_SALLI_JANNAH_EVENT = 'yalla_salli_jannah_updated';

export type JannahPrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface JannahTreeRecord {
  id: string;
  index: number;
  deedPhrase: string; // e.g. "صليت الفجر"
  dateLabel: string; // e.g. "يوم ١٢ ديسمبر"
  timestamp: number;
  variant: 0 | 1 | 2 | 3;
  hasanatAtPlant: number;
}

export interface JannahDeedLog {
  id: string;
  type:
    | 'prayer'
    | 'quran_page'
    | 'morning_azkar'
    | 'evening_azkar'
    | 'tasbeeh_100'
    | 'memorize_ayah'
    | 'friend_invite'
    | 'missed_prayer';
  label: string;
  hasanat: number;
  dateStr: string; // YYYY-MM-DD local
  dateLabel: string; // e.g. "١٢ ديسمبر"
  timeLabel: string;
  timestamp: number;
}

export interface JannahDailyFlags {
  dateStr: string;
  prayers: Record<JannahPrayerKey, 'pending' | 'prayed' | 'missed'>;
  morningAzkarAwarded: boolean;
  eveningAzkarAwarded: boolean;
  tasbeehHundredsCount: number; // each 100 gives +20
  quranPagesCount: number; // each page gives +50
  memorizedAyahsCount: number; // each ayah gives +50
}

export interface JannahState {
  hasanat: number;
  trees: JannahTreeRecord[];
  logs: JannahDeedLog[];
  dailyByDate: Record<string, JannahDailyFlags>;
  awardedQuranPagesKeys: string[]; // prevents duplicate awards on same page in same day
  friendInvitesCount: number;
  claimedReferralIds: string[];
  lastUpdated: number;
}

export const PRAYER_LABELS_AR: Record<JannahPrayerKey, string> = {
  fajr: 'الفجر',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
};

export function getLocalDateStr(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatArabicDayMonth(date: Date = new Date()): string {
  const months = [
    'يناير',
    'فبراير',
    'مارس',
    'أبريل',
    'مايو',
    'يونيو',
    'يوليو',
    'أغسطس',
    'سبتمبر',
    'أكتوبر',
    'نوفمبر',
    'ديسمبر',
  ];
  const day = date
    .getDate()
    .toString()
    .replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
  const month = months[date.getMonth()] || '';
  return `يوم ${day} ${month}`;
}

export function formatArabicTimeNow(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return '';
  }
}

export function createEmptyDailyFlags(dateStr: string): JannahDailyFlags {
  return {
    dateStr,
    prayers: {
      fajr: 'pending',
      dhuhr: 'pending',
      asr: 'pending',
      maghrib: 'pending',
      isha: 'pending',
    },
    morningAzkarAwarded: false,
    eveningAzkarAwarded: false,
    tasbeehHundredsCount: 0,
    quranPagesCount: 0,
    memorizedAyahsCount: 0,
  };
}

export function loadJannahState(): JannahState {
  const todayStr = getLocalDateStr();
  const fallback: JannahState = {
    hasanat: 0,
    trees: [],
    logs: [],
    dailyByDate: {
      [todayStr]: createEmptyDailyFlags(todayStr),
    },
    awardedQuranPagesKeys: [],
    friendInvitesCount: 0,
    claimedReferralIds: [],
    lastUpdated: Date.now(),
  };

  try {
    const raw = localStorage.getItem(JANNAH_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<JannahState>;
    const dailyByDate =
      parsed.dailyByDate && typeof parsed.dailyByDate === 'object'
        ? { ...parsed.dailyByDate }
        : {};
    if (!dailyByDate[todayStr]) {
      dailyByDate[todayStr] = createEmptyDailyFlags(todayStr);
    }
    return {
      hasanat: Math.max(0, Number(parsed.hasanat) || 0),
      trees: Array.isArray(parsed.trees) ? parsed.trees : [],
      logs: Array.isArray(parsed.logs) ? parsed.logs.slice(0, 250) : [],
      dailyByDate,
      awardedQuranPagesKeys: Array.isArray(parsed.awardedQuranPagesKeys)
        ? parsed.awardedQuranPagesKeys.slice(-150)
        : [],
      friendInvitesCount: Math.max(0, Number(parsed.friendInvitesCount) || 0),
      claimedReferralIds: Array.isArray(parsed.claimedReferralIds)
        ? parsed.claimedReferralIds.slice(-300)
        : [],
      lastUpdated: Number(parsed.lastUpdated) || Date.now(),
    };
  } catch {
    return fallback;
  }
}

export function saveJannahState(state: JannahState): void {
  try {
    const trimmedLogs = state.logs.slice(0, 250);
    const trimmedPageKeys = state.awardedQuranPagesKeys.slice(-150);
    const trimmedClaimIds = (state.claimedReferralIds || []).slice(-300);
    localStorage.setItem(
      JANNAH_STORAGE_KEY,
      JSON.stringify({
        ...state,
        logs: trimmedLogs,
        awardedQuranPagesKeys: trimmedPageKeys,
        claimedReferralIds: trimmedClaimIds,
        lastUpdated: Date.now(),
      })
    );
    window.dispatchEvent(new CustomEvent(YALLA_SALLI_JANNAH_EVENT, { detail: state }));
  } catch {
    // ignore quota error silently
  }
}

export interface JannahLevelInfo {
  levelNumber: 1 | 2 | 3;
  label: string;
  shortName: string;
  nextMilestone: number;
  progressPct: number;
}

export function getJannahLevelInfo(hasanat: number): JannahLevelInfo {
  if (hasanat < 100) {
    return {
      levelNumber: 1,
      label: 'مستوى ١: بذرة',
      shortName: 'بذرة',
      nextMilestone: 100,
      progressPct: Math.min(100, Math.round((hasanat / 100) * 100)),
    };
  }
  if (hasanat < 1000) {
    return {
      levelNumber: 2,
      label: 'مستوى ٢: شجرة',
      shortName: 'شجرة',
      nextMilestone: 1000,
      progressPct: Math.min(100, Math.round(((hasanat - 100) / 900) * 100)),
    };
  }
  if (hasanat < 5000) {
    return {
      levelNumber: 3,
      label: 'مستوى ٣: قصر',
      shortName: 'قصر',
      nextMilestone: 5000,
      progressPct: Math.min(100, Math.round(((hasanat - 1000) / 4000) * 100)),
    };
  }
  return {
    levelNumber: 3,
    label: 'مستوى ٣: قصر من ذهب',
    shortName: 'قصر من ذهب',
    nextMilestone: Math.ceil((hasanat + 1) / 5000) * 5000,
    progressPct: 100,
  };
}

export function getJannahStructures(hasanat: number) {
  return {
    treesCount: Math.floor(hasanat / 100),
    riversCount: Math.floor(hasanat / 500),
    smallPalacesCount: Math.floor(hasanat / 1000),
    goldenPalacesCount: Math.floor(hasanat / 5000),
  };
}

export interface JannahGrantResult {
  awarded: boolean;
  hasanatAdded: number;
  newHasanat: number;
  newTreesPlanted: number;
  newRiverBuilt: boolean;
  newSmallPalaceBuilt: boolean;
  newGoldPalaceBuilt: boolean;
  message: string;
  state: JannahState;
}

function appendTreesAndMilestones(
  prevState: JannahState,
  addedHasanat: number,
  deedPhrase: string,
  now: Date
): {
  nextHasanat: number;
  nextTrees: JannahTreeRecord[];
  newTreesCount: number;
  newRiver: boolean;
  newSmallPalace: boolean;
  newGoldPalace: boolean;
} {
  const prevHasanat = prevState.hasanat;
  const nextHasanat = prevHasanat + addedHasanat;

  const prevTreesCount = Math.floor(prevHasanat / 100);
  const nextTreesTarget = Math.floor(nextHasanat / 100);
  const nextTrees = [...prevState.trees];
  const dateLabel = formatArabicDayMonth(now);

  for (let i = prevTreesCount; i < nextTreesTarget; i++) {
    nextTrees.push({
      id: `tree_${now.getTime()}_${i}`,
      index: i,
      deedPhrase,
      dateLabel,
      timestamp: now.getTime(),
      variant: (i % 4) as 0 | 1 | 2 | 3,
      hasanatAtPlant: (i + 1) * 100,
    });
  }

  return {
    nextHasanat,
    nextTrees,
    newTreesCount: Math.max(0, nextTreesTarget - prevTreesCount),
    newRiver: Math.floor(nextHasanat / 500) > Math.floor(prevHasanat / 500),
    newSmallPalace: Math.floor(nextHasanat / 1000) > Math.floor(prevHasanat / 1000),
    newGoldPalace: Math.floor(nextHasanat / 5000) > Math.floor(prevHasanat / 5000),
  };
}

export function markJannahPrayer(
  prayerKey: JannahPrayerKey,
  status: 'prayed' | 'missed'
): JannahGrantResult {
  const state = loadJannahState();
  const now = new Date();
  const todayStr = getLocalDateStr(now);
  const daily = state.dailyByDate[todayStr] || createEmptyDailyFlags(todayStr);
  const prayerName = PRAYER_LABELS_AR[prayerKey];
  const dateLabel = formatArabicDayMonth(now);
  const timeLabel = formatArabicTimeNow(now);

  if (status === 'missed') {
    const nextDaily: JannahDailyFlags = {
      ...daily,
      prayers: {
        ...daily.prayers,
        [prayerKey]: 'missed',
      },
    };
    const logEntry: JannahDeedLog = {
      id: `log_${now.getTime()}_missed_${prayerKey}`,
      type: 'missed_prayer',
      label: `تذكير صلاة ${prayerName} — لسه قدامك فرصة تعوضها`,
      hasanat: 0,
      dateStr: todayStr,
      dateLabel,
      timeLabel,
      timestamp: now.getTime(),
    };
    const nextState: JannahState = {
      ...state,
      dailyByDate: { ...state.dailyByDate, [todayStr]: nextDaily },
      logs: [logEntry, ...state.logs],
    };
    saveJannahState(nextState);
    return {
      awarded: false,
      hasanatAdded: 0,
      newHasanat: nextState.hasanat,
      newTreesPlanted: 0,
      newRiverBuilt: false,
      newSmallPalaceBuilt: false,
      newGoldPalaceBuilt: false,
      message: 'لسه قدامك فرصة تعوضها، متزعلش',
      state: nextState,
    };
  }

  // Already prayed today -> prevent duplicate 100 points for same prayer same day
  if (daily.prayers[prayerKey] === 'prayed') {
    return {
      awarded: false,
      hasanatAdded: 0,
      newHasanat: state.hasanat,
      newTreesPlanted: 0,
      newRiverBuilt: false,
      newSmallPalaceBuilt: false,
      newGoldPalaceBuilt: false,
      message: `تم تسجيل صلاة ${prayerName} اليوم مسبقاً ✓`,
      state,
    };
  }

  const deedPhrase = `صليت ${prayerName}`;
  const milestones = appendTreesAndMilestones(state, 100, deedPhrase, now);
  const nextDaily: JannahDailyFlags = {
    ...daily,
    prayers: {
      ...daily.prayers,
      [prayerKey]: 'prayed',
    },
  };
  const logEntry: JannahDeedLog = {
    id: `log_${now.getTime()}_prayer_${prayerKey}`,
    type: 'prayer',
    label: `صليت ${prayerName} في وقتها`,
    hasanat: 100,
    dateStr: todayStr,
    dateLabel,
    timeLabel,
    timestamp: now.getTime(),
  };

  const nextState: JannahState = {
    ...state,
    hasanat: milestones.nextHasanat,
    trees: milestones.nextTrees,
    logs: [logEntry, ...state.logs],
    dailyByDate: { ...state.dailyByDate, [todayStr]: nextDaily },
  };
  saveJannahState(nextState);

  return {
    awarded: true,
    hasanatAdded: 100,
    newHasanat: nextState.hasanat,
    newTreesPlanted: milestones.newTreesCount,
    newRiverBuilt: milestones.newRiver,
    newSmallPalaceBuilt: milestones.newSmallPalace,
    newGoldPalaceBuilt: milestones.newGoldPalace,
    message: 'ما شاء الله! زرعت شجرة في الجنة',
    state: nextState,
  };
}

export function grantJannahQuranPage(pageNumber: number, surahName?: string): JannahGrantResult {
  const state = loadJannahState();
  const now = new Date();
  const todayStr = getLocalDateStr(now);
  const pageKey = `${todayStr}_p_${pageNumber}`;

  if (state.awardedQuranPagesKeys.includes(pageKey)) {
    return {
      awarded: false,
      hasanatAdded: 0,
      newHasanat: state.hasanat,
      newTreesPlanted: 0,
      newRiverBuilt: false,
      newSmallPalaceBuilt: false,
      newGoldPalaceBuilt: false,
      message: 'تم احتساب حسنات هذه الصفحة اليوم ✓',
      state,
    };
  }

  const daily = state.dailyByDate[todayStr] || createEmptyDailyFlags(todayStr);
  const deedPhrase = surahName ? `قرأت صفحة من سورة ${surahName}` : 'قرأت صفحة من القرآن';
  const milestones = appendTreesAndMilestones(state, 50, deedPhrase, now);
  const dateLabel = formatArabicDayMonth(now);
  const timeLabel = formatArabicTimeNow(now);

  const nextDaily: JannahDailyFlags = {
    ...daily,
    quranPagesCount: (daily.quranPagesCount || 0) + 1,
  };
  const logEntry: JannahDeedLog = {
    id: `log_${now.getTime()}_qp_${pageNumber}`,
    type: 'quran_page',
    label: surahName ? `قراءة صفحة من سورة ${surahName}` : 'قراءة صفحة من القرآن الكريم',
    hasanat: 50,
    dateStr: todayStr,
    dateLabel,
    timeLabel,
    timestamp: now.getTime(),
  };

  const nextState: JannahState = {
    ...state,
    hasanat: milestones.nextHasanat,
    trees: milestones.nextTrees,
    logs: [logEntry, ...state.logs],
    dailyByDate: { ...state.dailyByDate, [todayStr]: nextDaily },
    awardedQuranPagesKeys: [...state.awardedQuranPagesKeys, pageKey],
  };
  saveJannahState(nextState);

  return {
    awarded: true,
    hasanatAdded: 50,
    newHasanat: nextState.hasanat,
    newTreesPlanted: milestones.newTreesCount,
    newRiverBuilt: milestones.newRiver,
    newSmallPalaceBuilt: milestones.newSmallPalace,
    newGoldPalaceBuilt: milestones.newGoldPalace,
    message:
      milestones.newTreesCount > 0
        ? 'ما شاء الله! +٥٠ حسنة وشجرة جديدة في جنتك'
        : 'تقبل الله تلاوتك! +٥٠ حسنة في جنتك',
    state: nextState,
  };
}

export function grantJannahAzkar(period: 'morning' | 'evening'): JannahGrantResult {
  const state = loadJannahState();
  const now = new Date();
  const todayStr = getLocalDateStr(now);
  const daily = state.dailyByDate[todayStr] || createEmptyDailyFlags(todayStr);

  if (period === 'morning' && daily.morningAzkarAwarded) {
    return {
      awarded: false,
      hasanatAdded: 0,
      newHasanat: state.hasanat,
      newTreesPlanted: 0,
      newRiverBuilt: false,
      newSmallPalaceBuilt: false,
      newGoldPalaceBuilt: false,
      message: 'تم احتساب أذكار الصباح اليوم مسبقاً ✓',
      state,
    };
  }
  if (period === 'evening' && daily.eveningAzkarAwarded) {
    return {
      awarded: false,
      hasanatAdded: 0,
      newHasanat: state.hasanat,
      newTreesPlanted: 0,
      newRiverBuilt: false,
      newSmallPalaceBuilt: false,
      newGoldPalaceBuilt: false,
      message: 'تم احتساب أذكار المساء اليوم مسبقاً ✓',
      state,
    };
  }

  const deedPhrase = period === 'morning' ? 'قرأت أذكار الصباح' : 'قرأت أذكار المساء';
  const milestones = appendTreesAndMilestones(state, 30, deedPhrase, now);
  const dateLabel = formatArabicDayMonth(now);
  const timeLabel = formatArabicTimeNow(now);

  const nextDaily: JannahDailyFlags = {
    ...daily,
    morningAzkarAwarded: period === 'morning' ? true : daily.morningAzkarAwarded,
    eveningAzkarAwarded: period === 'evening' ? true : daily.eveningAzkarAwarded,
  };
  const logEntry: JannahDeedLog = {
    id: `log_${now.getTime()}_azkar_${period}`,
    type: period === 'morning' ? 'morning_azkar' : 'evening_azkar',
    label: period === 'morning' ? 'أذكار الصباح كاملة' : 'أذكار المساء كاملة',
    hasanat: 30,
    dateStr: todayStr,
    dateLabel,
    timeLabel,
    timestamp: now.getTime(),
  };

  const nextState: JannahState = {
    ...state,
    hasanat: milestones.nextHasanat,
    trees: milestones.nextTrees,
    logs: [logEntry, ...state.logs],
    dailyByDate: { ...state.dailyByDate, [todayStr]: nextDaily },
  };
  saveJannahState(nextState);

  return {
    awarded: true,
    hasanatAdded: 30,
    newHasanat: nextState.hasanat,
    newTreesPlanted: milestones.newTreesCount,
    newRiverBuilt: milestones.newRiver,
    newSmallPalaceBuilt: milestones.newSmallPalace,
    newGoldPalaceBuilt: milestones.newGoldPalace,
    message:
      milestones.newTreesCount > 0
        ? 'ما شاء الله! +٣٠ حسنة وشجرة جديدة في جنتك'
        : `أحسنت! +٣٠ حسنة لإتمام ${period === 'morning' ? 'أذكار الصباح' : 'أذكار المساء'}`,
    state: nextState,
  };
}

export function grantJannahTasbeeh100(): JannahGrantResult {
  const state = loadJannahState();
  const now = new Date();
  const todayStr = getLocalDateStr(now);
  const daily = state.dailyByDate[todayStr] || createEmptyDailyFlags(todayStr);

  const deedPhrase = 'استغفرت ١٠٠ مرة في السبحة';
  const milestones = appendTreesAndMilestones(state, 20, deedPhrase, now);
  const dateLabel = formatArabicDayMonth(now);
  const timeLabel = formatArabicTimeNow(now);

  const nextDaily: JannahDailyFlags = {
    ...daily,
    tasbeehHundredsCount: (daily.tasbeehHundredsCount || 0) + 1,
  };
  const logEntry: JannahDeedLog = {
    id: `log_${now.getTime()}_tasbeeh100`,
    type: 'tasbeeh_100',
    label: 'إتمام ١٠٠ تسبيحة واستغفار بالسبحة',
    hasanat: 20,
    dateStr: todayStr,
    dateLabel,
    timeLabel,
    timestamp: now.getTime(),
  };

  const nextState: JannahState = {
    ...state,
    hasanat: milestones.nextHasanat,
    trees: milestones.nextTrees,
    logs: [logEntry, ...state.logs],
    dailyByDate: { ...state.dailyByDate, [todayStr]: nextDaily },
  };
  saveJannahState(nextState);

  return {
    awarded: true,
    hasanatAdded: 20,
    newHasanat: nextState.hasanat,
    newTreesPlanted: milestones.newTreesCount,
    newRiverBuilt: milestones.newRiver,
    newSmallPalaceBuilt: milestones.newSmallPalace,
    newGoldPalaceBuilt: milestones.newGoldPalace,
    message:
      milestones.newTreesCount > 0
        ? 'ما شاء الله! +٢٠ حسنة وشجرة جديدة في جنتك'
        : 'بارك الله في ذكرك! +٢٠ حسنة في جنتك',
    state: nextState,
  };
}

export function grantJannahMemorizedAyah(surahName: string, ayahNumber: number): JannahGrantResult {
  const state = loadJannahState();
  const now = new Date();
  const todayStr = getLocalDateStr(now);
  const daily = state.dailyByDate[todayStr] || createEmptyDailyFlags(todayStr);

  const deedPhrase = `حفظت آية ${ayahNumber} من سورة ${surahName}`;
  const milestones = appendTreesAndMilestones(state, 50, deedPhrase, now);
  const dateLabel = formatArabicDayMonth(now);
  const timeLabel = formatArabicTimeNow(now);

  const nextDaily: JannahDailyFlags = {
    ...daily,
    memorizedAyahsCount: (daily.memorizedAyahsCount || 0) + 1,
  };
  const logEntry: JannahDeedLog = {
    id: `log_${now.getTime()}_mem_${ayahNumber}`,
    type: 'memorize_ayah',
    label: `حفظ الآية ${ayahNumber} من سورة ${surahName}`,
    hasanat: 50,
    dateStr: todayStr,
    dateLabel,
    timeLabel,
    timestamp: now.getTime(),
  };

  const nextState: JannahState = {
    ...state,
    hasanat: milestones.nextHasanat,
    trees: milestones.nextTrees,
    logs: [logEntry, ...state.logs],
    dailyByDate: { ...state.dailyByDate, [todayStr]: nextDaily },
  };
  saveJannahState(nextState);

  return {
    awarded: true,
    hasanatAdded: 50,
    newHasanat: nextState.hasanat,
    newTreesPlanted: milestones.newTreesCount,
    newRiverBuilt: milestones.newRiver,
    newSmallPalaceBuilt: milestones.newSmallPalace,
    newGoldPalaceBuilt: milestones.newGoldPalace,
    message:
      milestones.newTreesCount > 0
        ? 'ما شاء الله! +٥٠ حسنة وشجرة جديدة في جنتك'
        : 'ما شاء الله! +٥٠ حسنة لحفظ كتاب الله',
    state: nextState,
  };
}

export function grantJannahFriendInvite(
  countToGrant: number = 1,
  claimIds: string[] = []
): JannahGrantResult {
  const state = loadJannahState();
  const existingSet = new Set(state.claimedReferralIds || []);
  const newIds = claimIds.filter((id) => id && !existingSet.has(id));
  const effectiveCount =
    claimIds.length > 0 ? newIds.length : Math.max(0, Math.floor(countToGrant));

  if (effectiveCount <= 0) {
    return {
      awarded: false,
      hasanatAdded: 0,
      newHasanat: state.hasanat,
      newTreesPlanted: 0,
      newRiverBuilt: false,
      newSmallPalaceBuilt: false,
      newGoldPalaceBuilt: false,
      message: 'دعيت صاحبك ✓',
      state,
    };
  }

  const now = new Date();
  const todayStr = getLocalDateStr(now);
  const dateLabel = formatArabicDayMonth(now);
  const timeLabel = formatArabicTimeNow(now);
  const addedHasanat = effectiveCount * 200;

  const milestones = appendTreesAndMilestones(state, addedHasanat, 'دعيت صاحبك', now);
  const newLogs: JannahDeedLog[] = [];
  for (let i = 0; i < effectiveCount; i++) {
    newLogs.push({
      id: `log_${now.getTime()}_invite_${i}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'friend_invite',
      label: 'دعيت صاحبك',
      hasanat: 200,
      dateStr: todayStr,
      dateLabel,
      timeLabel,
      timestamp: now.getTime(),
    });
  }

  const nextState: JannahState = {
    ...state,
    hasanat: milestones.nextHasanat,
    trees: milestones.nextTrees,
    logs: [...newLogs, ...state.logs],
    friendInvitesCount: (state.friendInvitesCount || 0) + effectiveCount,
    claimedReferralIds: [...(state.claimedReferralIds || []), ...newIds],
  };
  saveJannahState(nextState);

  return {
    awarded: true,
    hasanatAdded: addedHasanat,
    newHasanat: nextState.hasanat,
    newTreesPlanted: milestones.newTreesCount,
    newRiverBuilt: milestones.newRiver,
    newSmallPalaceBuilt: milestones.newSmallPalace,
    newGoldPalaceBuilt: milestones.newGoldPalace,
    message: `دعيت صاحبك! ما شاء الله +${addedHasanat} حسنة في جنتك`,
    state: nextState,
  };
}
