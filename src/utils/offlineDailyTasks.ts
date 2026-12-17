import type {
  DailyTaskItem,
  DayProgress,
  WalletTransaction,
} from '../components/DailyTasksView';

export const OFFLINE_BONUS_REWARD_COINS = 50;

export const OFFLINE_QURAN_TASK_POOL: DailyTaskItem[] = [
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

export const OFFLINE_DHIKR_TASK_POOL: DailyTaskItem[] = [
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

export const OFFLINE_DUA_TASK_POOL: DailyTaskItem[] = [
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

export const OFFLINE_SUNNAH_TASK_POOL: DailyTaskItem[] = [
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

export function getClientEgyptDateStr(offsetDays: number = 0): string {
  const target = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(target);
}

export function getClientEgyptTimeFormatted(): string {
  return new Intl.DateTimeFormat('ar-EG', {
    timeZone: 'Africa/Cairo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date());
}

/** Deterministic daily rotating tasks identical to server SHA-256 selection */
export async function getOfflineDailyTasksForCairoDate(dateStr: string): Promise<DailyTaskItem[]> {
  let bytes: Uint8Array | null = null;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(`yalla_salli_cairo_daily_v2:${dateStr}`);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      bytes = new Uint8Array(digest);
    }
  } catch {
    bytes = null;
  }

  const pickIndex = (offset: number, modulo: number): number => {
    if (bytes && bytes.length >= 24) {
      const pos = (offset * 4) % (bytes.length - 4);
      const val =
        ((bytes[pos] << 24) | (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3]) >>> 0;
      return val % modulo;
    }
    let h = 2166136261 + offset * 131;
    for (let i = 0; i < dateStr.length; i++) {
      h ^= dateStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) % modulo;
  };

  const quranTask = OFFLINE_QURAN_TASK_POOL[pickIndex(0, OFFLINE_QURAN_TASK_POOL.length)];
  const dhikrIdx1 = pickIndex(1, OFFLINE_DHIKR_TASK_POOL.length);
  let dhikrIdx2 = pickIndex(2, OFFLINE_DHIKR_TASK_POOL.length);
  if (dhikrIdx2 === dhikrIdx1) {
    dhikrIdx2 = (dhikrIdx1 + 1) % OFFLINE_DHIKR_TASK_POOL.length;
  }
  const dhikrTask1 = OFFLINE_DHIKR_TASK_POOL[dhikrIdx1];
  const dhikrTask2 = OFFLINE_DHIKR_TASK_POOL[dhikrIdx2];
  const duaTask = OFFLINE_DUA_TASK_POOL[pickIndex(3, OFFLINE_DUA_TASK_POOL.length)];
  const sunnahTask = OFFLINE_SUNNAH_TASK_POOL[pickIndex(4, OFFLINE_SUNNAH_TASK_POOL.length)];

  return [quranTask, dhikrTask1, dhikrTask2, duaTask, sunnahTask];
}

export interface OfflineTasksSnapshot {
  coinsBalance: number;
  totalEarnings: number;
  transactions: WalletTransaction[];
  progressByDate: Record<string, DayProgress>;
  tasksByDate: Record<string, DailyTaskItem[]>;
  bonusReward: number;
  ownedTasbeehIds?: string[];
  equippedTasbeehId?: string;
  updatedAt: number;
}

export interface PendingTaskOfflineAction {
  id: string;
  type: 'complete' | 'claim' | 'tasbeeh_buy' | 'tasbeeh_equip';
  dateStr: string;
  taskId: string;
  count?: number;
  itemId?: string;
  createdAtMs: number;
}

function snapshotStorageKey(uid: string): string {
  return `yalla_salli_daily_tasks_snapshot_v1_${uid || 'default'}`;
}

function pendingQueueStorageKey(uid: string): string {
  return `yalla_salli_daily_tasks_queue_v1_${uid || 'default'}`;
}

export function loadOfflineTasksSnapshot(uid: string): OfflineTasksSnapshot | null {
  try {
    const raw = localStorage.getItem(snapshotStorageKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OfflineTasksSnapshot>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      coinsBalance: Number(parsed.coinsBalance) || 0,
      totalEarnings: Number(parsed.totalEarnings) || 0,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      progressByDate:
        parsed.progressByDate && typeof parsed.progressByDate === 'object'
          ? parsed.progressByDate
          : {},
      tasksByDate:
        parsed.tasksByDate && typeof parsed.tasksByDate === 'object' ? parsed.tasksByDate : {},
      bonusReward: Number(parsed.bonusReward) || OFFLINE_BONUS_REWARD_COINS,
      ownedTasbeehIds: Array.isArray(parsed.ownedTasbeehIds)
        ? parsed.ownedTasbeehIds
        : undefined,
      equippedTasbeehId:
        typeof parsed.equippedTasbeehId === 'string' ? parsed.equippedTasbeehId : undefined,
      updatedAt: Number(parsed.updatedAt) || Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveOfflineTasksSnapshot(uid: string, snapshot: OfflineTasksSnapshot): void {
  try {
    // Keep only the most recent 14 dates to keep localStorage lean
    const dateKeys = Object.keys(snapshot.progressByDate).sort().slice(-14);
    const trimmedProgress: Record<string, DayProgress> = {};
    const trimmedTasks: Record<string, DailyTaskItem[]> = {};
    for (const k of dateKeys) {
      if (snapshot.progressByDate[k]) trimmedProgress[k] = snapshot.progressByDate[k];
      if (snapshot.tasksByDate[k]) trimmedTasks[k] = snapshot.tasksByDate[k];
    }
    const cleanSnapshot: OfflineTasksSnapshot = {
      ...snapshot,
      progressByDate: trimmedProgress,
      tasksByDate: trimmedTasks,
      transactions: (snapshot.transactions || []).slice(0, 200),
      updatedAt: Date.now(),
    };
    localStorage.setItem(snapshotStorageKey(uid), JSON.stringify(cleanSnapshot));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPendingTaskActions(uid: string): PendingTaskOfflineAction[] {
  try {
    const raw = localStorage.getItem(pendingQueueStorageKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PendingTaskOfflineAction[]) : [];
  } catch {
    return [];
  }
}

export function savePendingTaskActions(uid: string, actions: PendingTaskOfflineAction[]): void {
  try {
    localStorage.setItem(pendingQueueStorageKey(uid), JSON.stringify(actions));
  } catch {
    // Ignore
  }
}

export function enqueuePendingTaskAction(
  uid: string,
  action: Omit<PendingTaskOfflineAction, 'id' | 'createdAtMs'>
): void {
  const queue = loadPendingTaskActions(uid);
  const alreadyExists = queue.some(
    (q) =>
      q.type === action.type &&
      q.dateStr === action.dateStr &&
      q.taskId === action.taskId &&
      q.itemId === action.itemId
  );
  if (alreadyExists) return;

  queue.push({
    ...action,
    id: `pq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAtMs: Date.now(),
  });
  savePendingTaskActions(uid, queue);
}

/**
 * Replays queued offline completions/claims/store actions against the server
 * whenever connectivity is available, returning how many actions were reconciled.
 */
export async function syncPendingTaskActionsWithServer(
  uid: string,
  token: string | null
): Promise<number> {
  if (!uid || !token) return 0;
  const queue = loadPendingTaskActions(uid);
  if (queue.length === 0) return 0;

  const todayCairo = getClientEgyptDateStr();
  // Keep today's task completions/claims AND any store buy/equip actions across days
  const activeQueue = queue.filter(
    (q) => q.type === 'tasbeeh_buy' || q.type === 'tasbeeh_equip' || q.dateStr === todayCairo
  );
  if (activeQueue.length === 0) {
    savePendingTaskActions(uid, []);
    return 0;
  }

  // Ensure completions -> claims -> store buys -> store equips
  const ordered = [
    ...activeQueue.filter((q) => q.type === 'complete'),
    ...activeQueue.filter((q) => q.type === 'claim'),
    ...activeQueue.filter((q) => q.type === 'tasbeeh_buy'),
    ...activeQueue.filter((q) => q.type === 'tasbeeh_equip'),
  ];

  const remaining: PendingTaskOfflineAction[] = [];
  let syncedCount = 0;

  for (let i = 0; i < ordered.length; i++) {
    const item = ordered[i];
    try {
      let endpoint = '/api/tasks/complete';
      let bodyPayload: Record<string, unknown> = {};

      if (item.type === 'complete') {
        endpoint = '/api/tasks/complete';
        bodyPayload = { taskId: item.taskId, count: item.count || 1 };
      } else if (item.type === 'claim') {
        endpoint = '/api/tasks/claim';
        bodyPayload = { taskId: item.taskId };
      } else if (item.type === 'tasbeeh_buy') {
        endpoint = '/api/wallet/tasbeeh/buy';
        bodyPayload = { itemId: item.itemId || item.taskId };
      } else if (item.type === 'tasbeeh_equip') {
        endpoint = '/api/wallet/tasbeeh/equip';
        bodyPayload = { itemId: item.itemId || item.taskId };
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(bodyPayload),
      });

      if (res.ok) {
        syncedCount += 1;
      } else if (res.status >= 400 && res.status < 500) {
        syncedCount += 1;
      } else {
        remaining.push(...ordered.slice(i));
        break;
      }
    } catch {
      remaining.push(...ordered.slice(i));
      break;
    }
  }

  savePendingTaskActions(uid, remaining);
  return syncedCount;
}
