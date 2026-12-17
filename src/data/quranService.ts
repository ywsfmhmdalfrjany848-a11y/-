import rawQuran from './quranUthmani.json';

interface RawAyah {
  i: number;   // numberInSurah
  g: number;   // global ayah number (1..6236)
  t: string;   // Uthmani script text with tashkeel & waqf signs
  j: number;   // juz (1..30)
  p: number;   // Madinah Mushaf page (1..604)
  hq: number;  // hizbQuarter (1..240)
  sj?: boolean; // sajda
}

interface RawSurah {
  n: number;
  name: string;
  rawName: string;
  en: string;
  type: 'M' | 'D';
  ayahs: RawAyah[];
}

export interface MushafAyah {
  numberInSurah: number;
  globalNumber: number;
  text: string;
  displayText: string; // with leading Basmala stripped for ayahs 1 of surahs 2..114 (except 9)
  juz: number;
  page: number;
  hizbQuarter: number;
  hizb: number;
  sajda: boolean;
  normalizedText: string;
}

export interface MushafSurah {
  number: number;
  name: string;
  rawName: string;
  englishName: string;
  revelationType: 'Meccan' | 'Medinan';
  numberOfAyahs: number;
  startPage: number;
  startJuz: number;
  startHizb: number;
  normalizedName: string;
  ayahs: MushafAyah[];
}

export interface JuzEntry {
  juz: number;
  startSurahNumber: number;
  startSurahName: string;
  startAyahNumber: number;
  startPage: number;
  previewText: string;
}

export interface HizbEntry {
  hizb: number;
  juz: number;
  startSurahNumber: number;
  startSurahName: string;
  startAyahNumber: number;
  startPage: number;
  previewText: string;
}

export interface MushafPageSegment {
  surahNumber: number;
  surahName: string;
  revelationType: 'Meccan' | 'Medinan';
  startsHere: boolean;
  showBasmala: boolean;
  ayahs: MushafAyah[];
}

export interface MushafPageData {
  pageNumber: number;
  juz: number;
  hizb: number;
  surahNames: string[];
  primarySurahNumber: number;
  primarySurahName: string;
  firstAyahNumber: number;
  segments: MushafPageSegment[];
}

export interface QuranSearchHit {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  pageNumber: number;
  juz: number;
  text: string;
}

const BASMALA_PREFIX_REGEX = /^ب[\u064b-\u065f]*سْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\s*/;

/** Normalize Arabic text by stripping all diacritics, tashkeel, waqf marks, and normalizing letters */
export function normalizeArabicForSearch(input: string): string {
  return input
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .trim();
}

const compactSurahs = rawQuran as RawSurah[];

export const INITIAL_QURAN_SURAHS: MushafSurah[] = compactSurahs.map((s) => {
  const cleanShortName = normalizeArabicForSearch(s.name);
  const ayahs: MushafAyah[] = s.ayahs.map((a) => {
    const displayText =
      s.n !== 1 && s.n !== 9 && a.i === 1
        ? a.t.replace(BASMALA_PREFIX_REGEX, '').trim()
        : a.t;
    return {
      numberInSurah: a.i,
      globalNumber: a.g,
      text: a.t,
      displayText,
      juz: a.j,
      page: a.p,
      hizbQuarter: a.hq,
      hizb: Math.ceil(a.hq / 4),
      sajda: Boolean(a.sj),
      normalizedText: normalizeArabicForSearch(a.t),
    };
  });

  return {
    number: s.n,
    name: s.name,
    rawName: s.rawName,
    englishName: s.en,
    revelationType: s.type === 'M' ? 'Meccan' : 'Medinan',
    numberOfAyahs: ayahs.length,
    startPage: ayahs[0]?.page || 1,
    startJuz: ayahs[0]?.juz || 1,
    startHizb: ayahs[0]?.hizb || 1,
    normalizedName: cleanShortName,
    ayahs,
  };
});

export let QURAN_SURAHS: MushafSurah[] = INITIAL_QURAN_SURAHS;

/** Return 100% complete Quran (all 114 surahs and all 6236 ayahs) immediately from bundled dataset with API fallback */
export async function getCompleteQuranSurahs(): Promise<MushafSurah[]> {
  if (INITIAL_QURAN_SURAHS.length === 114) {
    QURAN_SURAHS = INITIAL_QURAN_SURAHS;
    return INITIAL_QURAN_SURAHS;
  }
  try {
    const cached = localStorage.getItem('yalla_salli_full_quran_cache_v3');
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length === 114) {
        QURAN_SURAHS = parsed;
        return parsed;
      }
    }

    const res = await fetch('https://api.alquran.cloud/v1/quran/quran-uthmani');
    const json = await res.json();
    if (json && json.code === 200 && json.data && json.data.surahs) {
      const fullSurahs: MushafSurah[] = json.data.surahs.map((s: any) => {
        const ayahs: MushafAyah[] = s.ayahs.map((a: any) => {
          const displayText =
            s.number !== 1 && s.number !== 9 && a.numberInSurah === 1
              ? a.text.replace(BASMALA_PREFIX_REGEX, '').trim()
              : a.text;
          return {
            numberInSurah: a.numberInSurah,
            globalNumber: a.number,
            text: a.text,
            displayText,
            juz: a.juz,
            page: a.page,
            hizbQuarter: a.hizbQuarter,
            hizb: Math.ceil(a.hizbQuarter / 4),
            sajda: Boolean(a.sajda),
            normalizedText: normalizeArabicForSearch(a.text),
          };
        });

        const nameClean = s.name.replace('سُورَةُ ', '').replace('سورة ', '');
        return {
          number: s.number,
          name: nameClean,
          rawName: s.name,
          englishName: s.englishName,
          revelationType: s.revelationType === 'Meccan' ? 'Meccan' : 'Medinan',
          numberOfAyahs: ayahs.length,
          startPage: ayahs[0]?.page || 1,
          startJuz: ayahs[0]?.juz || 1,
          startHizb: ayahs[0]?.hizb || 1,
          normalizedName: normalizeArabicForSearch(nameClean),
          ayahs,
        };
      });

      localStorage.setItem('yalla_salli_full_quran_cache_v3', JSON.stringify(fullSurahs));
      QURAN_SURAHS = fullSurahs;
      return fullSurahs;
    }
  } catch (err) {
    console.warn('API fetch failed, using initial Quran data:', err);
  }
  return INITIAL_QURAN_SURAHS;
}


// Precompute 30 Juz & 60 Hizb & 604 Pages indices once at module load (instant offline lookup)
const juzMap = new Map<number, JuzEntry>();
const hizbMap = new Map<number, HizbEntry>();
const pagesMap = new Map<number, MushafPageData>();

for (const surah of QURAN_SURAHS) {
  for (const ayah of surah.ayahs) {
    if (!juzMap.has(ayah.juz)) {
      juzMap.set(ayah.juz, {
        juz: ayah.juz,
        startSurahNumber: surah.number,
        startSurahName: surah.name,
        startAyahNumber: ayah.numberInSurah,
        startPage: ayah.page,
        previewText: ayah.displayText.slice(0, 70),
      });
    }
    if (!hizbMap.has(ayah.hizb)) {
      hizbMap.set(ayah.hizb, {
        hizb: ayah.hizb,
        juz: ayah.juz,
        startSurahNumber: surah.number,
        startSurahName: surah.name,
        startAyahNumber: ayah.numberInSurah,
        startPage: ayah.page,
        previewText: ayah.displayText.slice(0, 65),
      });
    }

    let pageEntry = pagesMap.get(ayah.page);
    if (!pageEntry) {
      pageEntry = {
        pageNumber: ayah.page,
        juz: ayah.juz,
        hizb: ayah.hizb,
        surahNames: [],
        primarySurahNumber: surah.number,
        primarySurahName: surah.name,
        firstAyahNumber: ayah.numberInSurah,
        segments: [],
      };
      pagesMap.set(ayah.page, pageEntry);
    }

    let lastSeg = pageEntry.segments[pageEntry.segments.length - 1];
    if (!lastSeg || lastSeg.surahNumber !== surah.number) {
      lastSeg = {
        surahNumber: surah.number,
        surahName: surah.name,
        revelationType: surah.revelationType,
        startsHere: ayah.numberInSurah === 1,
        showBasmala: ayah.numberInSurah === 1 && surah.number !== 1 && surah.number !== 9,
        ayahs: [],
      };
      pageEntry.segments.push(lastSeg);
      if (!pageEntry.surahNames.includes(surah.name)) {
        pageEntry.surahNames.push(surah.name);
      }
    }
    lastSeg.ayahs.push(ayah);
  }
}

export const JUZ_INDEX: JuzEntry[] = Array.from(juzMap.values()).sort((a, b) => a.juz - b.juz);
export const HIZB_INDEX: HizbEntry[] = Array.from(hizbMap.values()).sort((a, b) => a.hizb - b.hizb);
export const TOTAL_MUSHAF_PAGES = 604;

export function getMushafPage(pageNumber: number): MushafPageData {
  const safePage = Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, pageNumber));
  return pagesMap.get(safePage) || pagesMap.get(1)!;
}

export function getSurahByNumber(surahNumber: number): MushafSurah {
  return QURAN_SURAHS.find((s) => s.number === surahNumber) || QURAN_SURAHS[0];
}

export function searchQuranAyahs(query: string, limit: number = 60): QuranSearchHit[] {
  const normQuery = normalizeArabicForSearch(query);
  if (normQuery.length < 2) return [];

  const results: QuranSearchHit[] = [];
  for (const surah of QURAN_SURAHS) {
    for (const ayah of surah.ayahs) {
      if (ayah.normalizedText.includes(normQuery)) {
        results.push({
          surahNumber: surah.number,
          surahName: surah.name,
          ayahNumber: ayah.numberInSurah,
          pageNumber: ayah.page,
          juz: ayah.juz,
          text: ayah.displayText || ayah.text,
        });
        if (results.length >= limit) return results;
      }
    }
  }
  return results;
}

const tafsirMemoryCache = new Map<number, Record<number, string>>();
let bundledTafsirPromise: Promise<boolean> | null = null;

async function ensureBundledTafsirLoaded(): Promise<boolean> {
  if (tafsirMemoryCache.size >= 114) return true;
  if (bundledTafsirPromise) return bundledTafsirPromise;

  bundledTafsirPromise = import('./tafsirMuyassar.json')
    .then((mod) => {
      const raw = (mod?.default ?? mod) as string[][];
      if (!Array.isArray(raw) || raw.length !== 114) return false;
      raw.forEach((ayahList, idx) => {
        const surahNum = idx + 1;
        if (!Array.isArray(ayahList)) return;
        const map: Record<number, string> = {};
        ayahList.forEach((text, ayahIdx) => {
          if (typeof text === 'string' && text.trim()) {
            map[ayahIdx + 1] = text.trim();
          }
        });
        tafsirMemoryCache.set(surahNum, map);
      });
      return true;
    })
    .catch(() => false);

  return bundledTafsirPromise;
}

/** Fetch & cache التفسير الميسر (Al-Tafsir Al-Muyassar) per surah — complete 114 surahs offline */
export async function getSurahMuyassarTafsir(
  surahNumber: number
): Promise<Record<number, string>> {
  const mem = tafsirMemoryCache.get(surahNumber);
  if (mem && Object.keys(mem).length > 0) return mem;

  await ensureBundledTafsirLoaded();
  const bundled = tafsirMemoryCache.get(surahNumber);
  if (bundled && Object.keys(bundled).length > 0) return bundled;

  const storageKey = `yalla_salli_tafsir_muyassar_v1_${surahNumber}`;
  try {
    const cached = localStorage.getItem(storageKey);
    if (cached) {
      const parsed = JSON.parse(cached) as Record<number, string>;
      if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
        tafsirMemoryCache.set(surahNumber, parsed);
        return parsed;
      }
    }
  } catch {
    // ignore storage parse error
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(
      `https://api.alquran.cloud/v1/surah/${surahNumber}/ar.muyassar`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return {};
    const json = await res.json();
    const ayahs = json?.data?.ayahs;
    if (Array.isArray(ayahs) && ayahs.length > 0) {
      const map: Record<number, string> = {};
      for (const a of ayahs) {
        if (a && typeof a.numberInSurah === 'number' && typeof a.text === 'string') {
          map[a.numberInSurah] = a.text.trim();
        }
      }
      tafsirMemoryCache.set(surahNumber, map);
      try {
        localStorage.setItem(storageKey, JSON.stringify(map));
      } catch {
        // ignore quota errors
      }
      return map;
    }
  } catch {
    // offline or aborted
  }
  return {};
}

/** Batch-load التفسير الميسر for multiple surahs (used in Khatma Wird & full Mushaf view) */
export async function getMultiSurahMuyassarTafsir(
  surahNumbers: number[]
): Promise<Record<number, Record<number, string>>> {
  const unique = Array.from(new Set(surahNumbers.filter((n) => n >= 1 && n <= 114)));
  const entries = await Promise.all(
    unique.map(async (sNum) => [sNum, await getSurahMuyassarTafsir(sNum)] as const)
  );
  const out: Record<number, Record<number, string>> = {};
  for (const [sNum, map] of entries) {
    out[sNum] = map;
  }
  return out;
}


