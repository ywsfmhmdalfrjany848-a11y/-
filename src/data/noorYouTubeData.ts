export type NoorSheikhId =
  | 'alafasy'
  | 'minshawi'
  | 'hassan'
  | 'elazab'
  | 'sabra'
  | 'elkott';

export type NoorVideoCategory = 'quran' | 'lessons' | 'shorts';

export interface NoorSheikhProfile {
  id: NoorSheikhId;
  name: string;
  channelTitle: string;
  channelId: string;
  channelUrl: string;
  avatarUrl: string;
  specialty: 'quran' | 'lessons' | 'mixed';
}

export interface NoorYouTubeVideo {
  id: string; // YouTube video ID
  title: string;
  sheikhId: NoorSheikhId;
  sheikhName: string;
  channelTitle: string;
  channelUrl: string;
  category: NoorVideoCategory;
  isShort: boolean;
}

export const NOOR_SHEIKHS: NoorSheikhProfile[] = [
  {
    id: 'alafasy',
    name: 'مشاري راشد العفاسي',
    channelTitle: 'Alafasy',
    channelId: 'UCmMcOjsVehVlEOteyrhjI2Q',
    channelUrl: 'https://www.youtube.com/@Alafasy',
    avatarUrl:
      'https://yt3.googleusercontent.com/ZI3AaaDaAt3nBKbw5wytoZ3vsQJRSuAvb-a3kYk7tnBb8GlettafQO3zE_F_o4TKm0HJUDLyXQ=s900-c-k-c0x00ffffff-no-rj',
    specialty: 'quran',
  },
  {
    id: 'minshawi',
    name: 'محمد صديق المنشاوي',
    channelTitle: 'تجويد قرآن كريم | المنشاوي',
    channelId: 'UCjOHZLDRqQMGADGZ6vt98qg',
    channelUrl: 'https://www.youtube.com/channel/UCjOHZLDRqQMGADGZ6vt98qg',
    avatarUrl:
      'https://yt3.googleusercontent.com/-oVIh3oZ65skZvbD7pJ8zhEQ4W0J5CVKYzuMuNzKCkrHCuXHvXpXmSZzilk5EHrvB-EG7v6NBw=s900-c-k-c0x00ffffff-no-rj',
    specialty: 'quran',
  },
  {
    id: 'hassan',
    name: 'الشيخ محمد حسان',
    channelTitle: 'القناة الرسمية للشيخ الدكتور محمد حسان',
    channelId: 'UCr4Kz8-cozLWzGYa1WICePw',
    channelUrl: 'https://www.youtube.com/channel/UCr4Kz8-cozLWzGYa1WICePw',
    avatarUrl:
      'https://yt3.googleusercontent.com/ytc/AIdro_mUrd_wGVokk_8pboqkPMWB7j11SQDOACF7jQmtDr27Ag=s900-c-k-c0x00ffffff-no-rj',
    specialty: 'lessons',
  },
  {
    id: 'elazab',
    name: 'أحمد العزب',
    channelTitle: 'أحمد العزب',
    channelId: 'UCAhQ6OE0QwGmoIKdQFwTn2w',
    channelUrl: 'https://www.youtube.com/@AhElazab',
    avatarUrl:
      'https://yt3.googleusercontent.com/f6EOEK1RRgy9qdNCqUT0r4fdJoNi_LRBit_YahFLT7do9pU0Rhb5OXAlbHp8f2wErbRlUmMt=s900-c-k-c0x00ffffff-no-rj',
    specialty: 'lessons',
  },
  {
    id: 'sabra',
    name: 'محمد صبره',
    channelTitle: 'محمد صبره mohamed sapra',
    channelId: 'UC22pWu7Vee2bWgDot8p9TiQ',
    channelUrl: 'https://www.youtube.com/channel/UC22pWu7Vee2bWgDot8p9TiQ',
    avatarUrl:
      'https://yt3.googleusercontent.com/HuG9NlWML1v6iD538QGyj9F3Vu_rdgo1FgdEeydKwF8-uX7gJZ4nzF6qpL6JMh8jEo2vHsza=s900-c-k-c0x00ffffff-no-rj',
    specialty: 'mixed',
  },
  {
    id: 'elkott',
    name: 'يوسف القط',
    channelTitle: 'Yousef Elkott l يوسف القط',
    channelId: 'UChU-1ed3OUk7AkXaLbo3k3w',
    channelUrl: 'https://www.youtube.com/@jousef_elkott',
    avatarUrl:
      'https://yt3.googleusercontent.com/YY6d8qnEO7VRaKPKp1Ug0vYXPaxt4qIL_1dRtussM8psMmiBBBluhyXFIS8pEKuizRfGRvz0=s900-c-k-c0x00ffffff-no-rj',
    specialty: 'mixed',
  },
];

const SHEIKH_MAP: Record<NoorSheikhId, NoorSheikhProfile> = {
  alafasy: NOOR_SHEIKHS[0],
  minshawi: NOOR_SHEIKHS[1],
  hassan: NOOR_SHEIKHS[2],
  elazab: NOOR_SHEIKHS[3],
  sabra: NOOR_SHEIKHS[4],
  elkott: NOOR_SHEIKHS[5],
};

function makeVideo(
  id: string,
  sheikhId: NoorSheikhId,
  title: string,
  category: NoorVideoCategory,
  isShort: boolean
): NoorYouTubeVideo {
  const s = SHEIKH_MAP[sheikhId];
  return {
    id,
    title,
    sheikhId,
    sheikhName: s.name,
    channelTitle: s.channelTitle,
    channelUrl: s.channelUrl,
    category,
    isShort,
  };
}

// Curated verified YouTube Videos & Shorts exclusively from the 6 requested Sheikhs
export const NOOR_VERIFIED_VIDEOS: NoorYouTubeVideo[] = [
  // Yousef Elkott Shorts & Regular Videos
  makeVideo('c67pL3aZp2s', 'elkott', 'مقطع إيماني مؤثر — يوسف القط', 'shorts', true),
  makeVideo('9WrOxHU1Z88', 'elkott', 'تذكرة للقلوب — شورتس يوسف القط', 'shorts', true),
  makeVideo('MOpJhK8vZ94', 'elkott', 'درس وموعظة قلبية — يوسف القط', 'lessons', false),
  makeVideo('atz9o70JH4E', 'elkott', 'نصيحة غالية — شورتس يوسف القط', 'shorts', true),
  makeVideo('e01YZpd6NIw', 'elkott', 'لحظة خشوع — شورتس يوسف القط', 'shorts', true),
  makeVideo('PhrmEddi5TQ', 'elkott', 'رسالة أمل من القلب — يوسف القط', 'shorts', true),
  makeVideo('0gNbbcota-4', 'elkott', 'مقطع دعوي مميز — يوسف القط', 'lessons', false),

  // Mishary Rashid Alafasy
  makeVideo('DZbwTjyghqQ', 'alafasy', 'تلاوة خاشعة — شورتس مشاري العفاسي', 'shorts', true),
  makeVideo('hN43fW79yTo', 'alafasy', 'تلاوة مؤثرة للشيخ مشاري راشد العفاسي', 'quran', false),
  makeVideo('yOFVM7tbvdo', 'alafasy', 'قرآن كريم بصوت عذب — مشاري العفاسي', 'quran', false),
  makeVideo('zUY8o1qDVrc', 'alafasy', 'آيات تريح القلب — مشاري راشد العفاسي', 'quran', false),
  makeVideo('G2xpIsfXqBI', 'alafasy', 'سورة قرآنية خاشعة — العفاسي', 'quran', false),
  makeVideo('OCW4IkqTZx8', 'alafasy', 'مختارات قرآنية — مشاري العفاسي', 'quran', false),

  // Mohamed Siddiq Al-Minshawi
  makeVideo('1MKrS0oeLFM', 'minshawi', 'تجويد نادر يبكي القلوب — الشيخ المنشاوي', 'quran', false),
  makeVideo('sWQDSVpxOPE', 'minshawi', 'تلاوة خاشعة مجودة — محمد صديق المنشاوي', 'quran', false),
  makeVideo('pm-1MZ5rdaA', 'minshawi', 'روائع التلاوة — الشيخ محمد صديق المنشاوي', 'quran', false),
  makeVideo('5Nfl5Atm8cA', 'minshawi', 'سورة مباركة بتجويد الشيخ المنشاوي', 'quran', false),
  makeVideo('7DG1XNKYiLk', 'minshawi', 'تلاوة روحانية خالصة — المنشاوي', 'quran', false),
  makeVideo('kbsnbx5u7iA', 'minshawi', 'من أجمل تلاوات الشيخ محمد صديق المنشاوي', 'quran', false),

  // Sheikh Mohamed Hassan
  makeVideo('juJeFy3Zzqg', 'hassan', 'موعظة قصيرة هزت القلوب — الشيخ محمد حسان', 'shorts', true),
  makeVideo('YjWmbpi3Ijw', 'hassan', 'درس إيماني مؤثر — الشيخ محمد حسان', 'lessons', false),
  makeVideo('slUesdKNRX8', 'hassan', 'تذكرة بالله — الشيخ الدكتور محمد حسان', 'lessons', false),
  makeVideo('hEaUv_C5GpY', 'hassan', 'كلمات من ذهب — شورتس الشيخ محمد حسان', 'shorts', true),
  makeVideo('f4zjjbPDzgs', 'hassan', 'محاضرة تربوية — الشيخ محمد حسان', 'lessons', false),
  makeVideo('2EH6LfM8z78', 'hassan', 'رقائق القلوب — الشيخ محمد حسان', 'lessons', false),

  // Ahmed El-Azab
  makeVideo('YptJvfBG5ps', 'elazab', 'مقطع مؤثر — شورتس أحمد العزب', 'shorts', true),
  makeVideo('UgCxU1u_QTY', 'elazab', 'درس وتلاوة — أحمد العزب', 'lessons', false),
  makeVideo('-3hl-nRAVzU', 'elazab', 'كلمة طيبة — أحمد العزب', 'lessons', false),
  makeVideo('yfeH0__ykUA', 'elazab', 'خاطرة إيمانية — شورتس أحمد العزب', 'shorts', true),
  makeVideo('Q-h9Kklj2ug', 'elazab', 'موعظة نافعة — أحمد العزب', 'lessons', false),
  makeVideo('L9v6-vqI40k', 'elazab', 'رسالة سريعة — شورتس أحمد العزب', 'shorts', true),

  // Mohamed Sabra
  makeVideo('Mj_YJV6X6gY', 'sabra', 'مقطع مؤثر — شورتس محمد صبره', 'shorts', true),
  makeVideo('s1hQzXS-jb8', 'sabra', 'تلاوة وموعظة — محمد صبره', 'quran', false),
  makeVideo('ZMUHz137h0w', 'sabra', 'فيديو دعوي — محمد صبره', 'lessons', false),
  makeVideo('YCX9McBpnD0', 'sabra', 'خاطرة قصيرة — شورتس محمد صبره', 'shorts', true),
  makeVideo('3aK5s00EwQk', 'sabra', 'تذكرة بالخير — شورتس محمد صبره', 'shorts', true),
  makeVideo('lNngViFXbtM', 'sabra', 'نصيحة إيمانية — شورتس محمد صبره', 'shorts', true),
];

export const NOOR_FAVORITES_STORAGE_KEY = 'yalla_salli_noor_yt_favorites_v1';

export function loadNoorFavorites(): NoorYouTubeVideo[] {
  try {
    const raw = localStorage.getItem(NOOR_FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveNoorFavorites(videos: NoorYouTubeVideo[]): void {
  try {
    localStorage.setItem(NOOR_FAVORITES_STORAGE_KEY, JSON.stringify(videos.slice(0, 200)));
  } catch {
    // ignore storage quota errors
  }
}
