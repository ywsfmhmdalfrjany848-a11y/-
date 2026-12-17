import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Search,
  Bookmark,
  Share2,
  BookOpen,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Library,
  ScrollText,
  Compass,
  HeartHandshake,
  Sparkles,
  Loader2,
  RefreshCw,
  Layers,
  Heart,
  GraduationCap,
  Shield,
  Star,
} from 'lucide-react';
import {
  ARBAEEN_NAWAWI,
  PROPHETIC_WASAAYA,
  SHARIF_HADITHS,
  KUTUB_AL_SITTAH_META,
  KutubBookId,
} from '../data/hadithCollections';
import { HadithItem } from '../types';
import { FavoriteItem, loadFavorites, saveFavorites } from '../utils/storage';
import { toArabicDigits } from '../utils/prayerTimes';
import { SectionHeaderArt } from './SectionHeaderArt';
import hadithHeaderArt from '../assets/images/quran_art_header_1793402427371.jpg';

interface HadithViewProps {
  onFavoritesChanged?: () => void;
}

type HadithViewMode = 'home' | 'nawawi' | 'wasaaya' | 'sharif' | 'saved' | 'kutub_book';

interface KutubApiItem {
  hadithnumber: number | string;
  arabicnumber?: number | string;
  text: string;
  grades?: Array<{ name?: string; grade?: string }>;
  sectionId?: string;
  sectionTitle?: string;
}

interface KutubApiSection {
  id: string;
  title: string;
}

interface KutubApiResponse {
  book: KutubBookId;
  nameAr: string;
  author: string;
  totalCount: number;
  totalFiltered: number;
  page: number;
  totalPages: number;
  sections: KutubApiSection[];
  items: KutubApiItem[];
}

function normalizeArabicText(input: string): string {
  return (input || '')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const CATEGORY_ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  'الإيمان والعقيدة': Shield,
  'الصلاة والعبادات': Compass,
  'القرآن الكريم': BookOpen,
  'الأذكار': Sparkles,
  'الأخلاق والآداب': HeartHandshake,
  'بر الوالدين': Heart,
  'الصدقة والإحسان': Star,
  'طلب العلم': GraduationCap,
};

export const HadithView: React.FC<HadithViewProps> = ({ onFavoritesChanged }) => {
  const [viewMode, setViewMode] = useState<HadithViewMode>('home');
  const [selectedSharifCategory, setSelectedSharifCategory] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Favorites state synced with localStorage
  const [savedFavorites, setSavedFavorites] = useState<FavoriteItem[]>(() =>
    loadFavorites().filter((f) => f.type === 'hadith')
  );

  // Kutub al-Sittah state
  const [activeBook, setActiveBook] = useState<KutubBookId>('bukhari');
  const [bookSearchInput, setBookSearchInput] = useState('');
  const [bookQuery, setBookQuery] = useState('');
  const [bookSection, setBookSection] = useState<string>('all');
  const [bookPage, setBookPage] = useState<number>(1);
  const [bookData, setBookData] = useState<KutubApiResponse | null>(null);
  const [bookLoading, setBookLoading] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);

  const refreshSaved = useCallback(() => {
    setSavedFavorites(loadFavorites().filter((f) => f.type === 'hadith'));
  }, []);

  useEffect(() => {
    refreshSaved();
  }, [refreshSaved]);

  const savedIdSet = useMemo(() => {
    const map: Record<string, boolean> = {};
    savedFavorites.forEach((f) => {
      map[f.id] = true;
    });
    return map;
  }, [savedFavorites]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  // Curated lookup map for saved view & quick lookups
  const allCuratedHadiths = useMemo(() => {
    return [...ARBAEEN_NAWAWI, ...PROPHETIC_WASAAYA, ...SHARIF_HADITHS];
  }, []);

  const sharifCategories = useMemo(() => {
    const counts = new Map<string, number>();
    SHARIF_HADITHS.forEach((h) => {
      counts.set(h.category, (counts.get(h.category) || 0) + 1);
    });
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
  }, []);

  const filteredCuratedList = useMemo(() => {
    let source: HadithItem[] = [];
    if (viewMode === 'nawawi') source = ARBAEEN_NAWAWI;
    else if (viewMode === 'wasaaya') source = PROPHETIC_WASAAYA;
    else if (viewMode === 'sharif') {
      source =
        selectedSharifCategory === 'all'
          ? SHARIF_HADITHS
          : SHARIF_HADITHS.filter((h) => h.category === selectedSharifCategory);
    }

    const q = normalizeArabicText(search);
    if (!q) return source;
    return source.filter((h) => {
      return (
        normalizeArabicText(h.title).includes(q) ||
        normalizeArabicText(h.text).includes(q) ||
        normalizeArabicText(h.narrator).includes(q) ||
        normalizeArabicText(h.source).includes(q) ||
        normalizeArabicText(h.explanation).includes(q)
      );
    });
  }, [viewMode, selectedSharifCategory, search]);

  const toggleSaveCurated = (hadith: HadithItem) => {
    const favId = `hadith_${hadith.id}`;
    const current = loadFavorites();
    const exists = current.some((f) => f.id === favId || f.id === hadith.id);
    let updated: FavoriteItem[];
    if (exists) {
      updated = current.filter((f) => f.id !== favId && f.id !== hadith.id);
      showToast('تمت إزالة الحديث من المفضلة');
    } else {
      updated = [
        ...current,
        {
          id: favId,
          type: 'hadith',
          title: hadith.title,
          subtitle: `${hadith.source} · ${hadith.narrator}`,
          content: `«${hadith.text}»`,
          timestamp: Date.now(),
        },
      ];
      showToast('تم حفظ الحديث في المفضلة ✓');
    }
    saveFavorites(updated);
    refreshSaved();
    onFavoritesChanged?.();
  };

  const toggleSaveKutubItem = (bookTitle: string, bookId: KutubBookId, item: KutubApiItem) => {
    const favId = `hadith_kutub_${bookId}_${item.hadithnumber}`;
    const current = loadFavorites();
    const exists = current.some((f) => f.id === favId);
    let updated: FavoriteItem[];
    if (exists) {
      updated = current.filter((f) => f.id !== favId);
      showToast('تمت إزالة الحديث من المفضلة');
    } else {
      const sectionLabel = item.sectionTitle ? ` · ${item.sectionTitle}` : '';
      updated = [
        ...current,
        {
          id: favId,
          type: 'hadith',
          title: `${bookTitle} — حديث رقم ${toArabicDigits(Number(item.hadithnumber) || 0) || item.hadithnumber}`,
          subtitle: `${bookTitle}${sectionLabel}`,
          content: `«${item.text}»`,
          timestamp: Date.now(),
        },
      ];
      showToast('تم حفظ الحديث في المفضلة ✓');
    }
    saveFavorites(updated);
    refreshSaved();
    onFavoritesChanged?.();
  };

  const removeSavedById = (favId: string) => {
    const current = loadFavorites();
    const updated = current.filter((f) => f.id !== favId);
    saveFavorites(updated);
    refreshSaved();
    onFavoritesChanged?.();
    showToast('تمت إزالة الحديث من المفضلة');
  };

  const handleShareText = (title: string, body: string) => {
    if (navigator.share) {
      navigator.share({ title, text: body }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(body);
      showToast('تم نسخ الحديث للمشاركة ✓');
    }
  };

  // Debounce Kutub search input
  useEffect(() => {
    if (viewMode !== 'kutub_book') return;
    const t = setTimeout(() => {
      setBookQuery(bookSearchInput.trim());
      setBookPage(1);
    }, 320);
    return () => clearTimeout(t);
  }, [bookSearchInput, viewMode]);

  const fetchKutubBook = useCallback(async () => {
    if (viewMode !== 'kutub_book') return;
    setBookLoading(true);
    setBookError(null);
    try {
      const params = new URLSearchParams({
        page: String(bookPage),
        limit: '20',
      });
      if (bookSection && bookSection !== 'all') params.set('section', bookSection);
      if (bookQuery) params.set('q', bookQuery);

      const res = await fetch(`/api/hadith/collection/${activeBook}?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || 'تعذر تحميل كتاب الحديث حالياً');
      }
      setBookData(json as KutubApiResponse);
    } catch (err) {
      setBookError(
        err instanceof Error
          ? err.message
          : 'تعذر جلب كتاب الحديث الكامل حالياً — تأكد من الاتصال بالإنترنت.'
      );
    } finally {
      setBookLoading(false);
    }
  }, [viewMode, activeBook, bookPage, bookSection, bookQuery]);

  useEffect(() => {
    if (viewMode === 'kutub_book') {
      fetchKutubBook();
    }
  }, [viewMode, fetchKutubBook]);

  const openMode = (mode: HadithViewMode, sharifCat = 'all') => {
    setSearch('');
    setExpandedId(null);
    setSelectedSharifCategory(sharifCat);
    setViewMode(mode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openKutubBook = (bookId: KutubBookId) => {
    setActiveBook(bookId);
    setBookSearchInput('');
    setBookQuery('');
    setBookSection('all');
    setBookPage(1);
    setBookData(null);
    setViewMode('kutub_book');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const renderCuratedCard = (hadith: HadithItem, numberBadge?: number) => {
    const isExpanded = expandedId === hadith.id;
    const isSaved = Boolean(savedIdSet[`hadith_${hadith.id}`] || savedIdSet[hadith.id]);

    return (
      <article
        key={hadith.id}
        className="cv-auto rounded-2xl p-5 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 min-w-0 truncate">
            {typeof numberBadge === 'number' && (
              <>
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  حديث {toArabicDigits(numberBadge)}
                </span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="font-semibold text-emerald-700 dark:text-emerald-400 truncate">
              {hadith.category}
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-500 dark:text-slate-400 truncate">{hadith.grade}</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() =>
                handleShareText(
                  hadith.title,
                  `${hadith.title}\n\n«${hadith.text}»\n\nالراوي: ${hadith.narrator}\nالمصدر: ${hadith.source}\nالدرجة: ${hadith.grade}\n\n[تطبيق يلا صلي]`
                )
              }
              title="مشاركة الحديث"
              className="p-2 rounded-xl text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => toggleSaveCurated(hadith)}
              title="حفظ في المفضلة"
              className={`p-2 rounded-xl transition-colors ${
                isSaved
                  ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                  : 'text-slate-400 hover:text-amber-500 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo">
          {hadith.title}
        </h3>

        <blockquote className="font-cairo text-sm sm:text-base text-emerald-950 dark:text-emerald-50 leading-loose py-1 text-right">
          «{hadith.text}»
        </blockquote>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span>الراوي: {hadith.narrator}</span>
          <span className="font-medium text-slate-600 dark:text-slate-300">
            المصدر: {hadith.source}
          </span>
        </div>

        {isExpanded && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3 animate-fadeIn">
            <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              <strong className="block text-emerald-800 dark:text-emerald-300 mb-1">
                الشرح والبيان:
              </strong>
              {hadith.explanation}
            </div>

            <div className="space-y-1.5">
              <strong className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                الفوائد المستنبطة من الحديث:
              </strong>
              {hadith.benefits.map((b, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400"
                >
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{b}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <button
            type="button"
            onClick={() => setExpandedId(isExpanded ? null : hadith.id)}
            className="inline-flex items-center gap-1.5 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            <span>{isExpanded ? 'إخفاء الشرح والفوائد' : 'عرض الشرح والفوائد المستنبطة'}</span>
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </article>
    );
  };

  // ===================== 1. HOME / LANDING VIEW =====================
  if (viewMode === 'home') {
    return (
      <div className="space-y-6 pb-28">
        {toast && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] bg-slate-900 text-white text-xs px-4 py-2 rounded-full shadow-lg text-center">
            {toast}
          </div>
        )}

        <SectionHeaderArt
          imageSrc={hadithHeaderArt}
          badgeText="السنة النبوية المطهرة"
          title="الحديث الشريف وموسوعة السنة"
          subtitle="«نَضَّرَ اللَّهُ امْرَأً سَمِعَ مِنَّا شَيْئًا فَبَلَّغَهُ كَمَا سَمِعَ» — أحاديث موثقة من مصادرها الأصلية"
        />

        {/* Primary Icon Squares Grid */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 font-cairo">
              الأقسام الرئيسية
            </h2>
            <span className="text-xs text-slate-400">اختر قسماً للبدء</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {/* الأربعون النووية */}
            <button
              type="button"
              onClick={() => openMode('nawawi')}
              className="group p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 shadow-sm text-right flex flex-col justify-between gap-3 transition-all active:scale-[0.98]"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                <ScrollText className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 font-cairo">
                  الأربعون النووية
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {toArabicDigits(ARBAEEN_NAWAWI.length)} حديثاً كاملاً بالشرح
                </p>
              </div>
            </button>

            {/* وصايا الرسول ﷺ */}
            <button
              type="button"
              onClick={() => openMode('wasaaya')}
              className="group p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-700 shadow-sm text-right flex flex-col justify-between gap-3 transition-all active:scale-[0.98]"
            >
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                <HeartHandshake className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 font-cairo">
                  وصايا الرسول ﷺ
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {toArabicDigits(PROPHETIC_WASAAYA.length)} وصية نبوية موثقة
                </p>
              </div>
            </button>

            {/* الأحاديث الشريفة */}
            <button
              type="button"
              onClick={() => openMode('sharif', 'all')}
              className="group p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 hover:border-teal-300 dark:hover:border-teal-700 shadow-sm text-right flex flex-col justify-between gap-3 transition-all active:scale-[0.98]"
            >
              <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 font-cairo">
                  الأحاديث الشريفة
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {toArabicDigits(SHARIF_HADITHS.length)} حديثاً مصنفاً موثقاً
                </p>
              </div>
            </button>

            {/* المحفوظة */}
            <button
              type="button"
              onClick={() => openMode('saved')}
              className="group p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-700 shadow-sm text-right flex flex-col justify-between gap-3 transition-all active:scale-[0.98]"
            >
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Bookmark className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 font-cairo">
                  الأحاديث المحفوظة
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {savedFavorites.length > 0
                    ? `${toArabicDigits(savedFavorites.length)} حديثاً محفوظاً`
                    : 'احفظ أحاديثك المفضلة'}
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* Small Category Tiles for Sharif Hadiths */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 font-cairo">
              أبواب الأحاديث الشريفة
            </h2>
            <button
              type="button"
              onClick={() => openMode('sharif', 'all')}
              className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              عرض الكل
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {sharifCategories.map((cat) => {
              const IconComp = CATEGORY_ICON_MAP[cat.name] || Layers;
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => openMode('sharif', cat.name)}
                  className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 text-right flex items-center gap-2.5 transition-all active:scale-[0.98]"
                >
                  <div className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <IconComp className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {cat.name}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {toArabicDigits(cat.count)} {cat.count === 1 ? 'حديث' : 'أحاديث'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Complete Kutub al-Sittah Section */}
        <section className="space-y-3">
          <div>
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100 font-cairo">
              موسوعة الكتب الستة الكاملة — كل أحاديث النبي ﷺ
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              تصفح دواوين السنة الستة الكاملة بأبوابها وأرقامها وأسانيدها المحققة
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {KUTUB_AL_SITTAH_META.map((book) => (
              <button
                key={book.id}
                type="button"
                onClick={() => openKutubBook(book.id)}
                className="group p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 shadow-sm text-right flex flex-col justify-between gap-2.5 transition-all active:scale-[0.98]"
              >
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Library className="w-4 h-4" />
                  </div>
                  <ChevronLeft className="w-4 h-4 text-slate-300 group-hover:text-indigo-500 transition-colors" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 font-cairo">
                    {book.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                    {book.author}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">{book.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // ===================== 2. KUTUB AL-SITTAH FULL BOOK READER =====================
  if (viewMode === 'kutub_book') {
    const activeBookMeta =
      KUTUB_AL_SITTAH_META.find((b) => b.id === activeBook) || KUTUB_AL_SITTAH_META[0];

    return (
      <div className="space-y-5 pb-28">
        {toast && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] bg-slate-900 text-white text-xs px-4 py-2 rounded-full shadow-lg text-center">
            {toast}
          </div>
        )}

        {/* Top navigation header */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => openMode('home')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <ArrowRight className="w-4 h-4" />
            <span>أقسام الحديث</span>
          </button>

          <div className="text-left min-w-0">
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo truncate">
              {activeBookMeta.title}
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {bookData
                ? `${toArabicDigits(bookData.totalCount)} حديثاً موثقاً · ${bookData.author}`
                : activeBookMeta.author}
            </p>
          </div>
        </div>

        {/* Book Switcher */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {KUTUB_AL_SITTAH_META.map((book) => (
            <button
              key={book.id}
              type="button"
              onClick={() => openKutubBook(book.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                activeBook === book.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {book.title}
            </button>
          ))}
        </div>

        {/* Search + Chapter filter */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={bookSearchInput}
              onChange={(e) => setBookSearchInput(e.target.value)}
              placeholder="ابحث بكلمة أو رقم الحديث..."
              className="w-full pl-4 pr-10 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <select
            value={bookSection}
            onChange={(e) => {
              setBookSection(e.target.value);
              setBookPage(1);
            }}
            aria-label="اختيار الباب"
            className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">جميع الكتب والأبواب</option>
            {bookData?.sections.map((sec) => (
              <option key={sec.id} value={sec.id}>
                {sec.title}
              </option>
            ))}
          </select>
        </div>

        {/* Status / Content */}
        {bookLoading ? (
          <div className="p-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              جاري تحميل أحاديث {activeBookMeta.title} وتوثيق الأسانيد...
            </p>
          </div>
        ) : bookError ? (
          <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-900/50 text-center space-y-3">
            <p className="text-xs sm:text-sm text-rose-700 dark:text-rose-400">{bookError}</p>
            <button
              type="button"
              onClick={fetchKutubBook}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة المحاولة</span>
            </button>
          </div>
        ) : bookData && bookData.items.length === 0 ? (
          <div className="p-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            لا توجد أحاديث مطابقة لبحثك في {activeBookMeta.title}.
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
              <span>
                النتائج: {toArabicDigits(bookData?.totalFiltered || 0)} حديثاً
              </span>
              <span>
                صفحة {toArabicDigits(bookData?.page || 1)} من {toArabicDigits(bookData?.totalPages || 1)}
              </span>
            </div>

            <div className="space-y-4">
              {bookData?.items.map((item) => {
                const favId = `hadith_kutub_${activeBook}_${item.hadithnumber}`;
                const isSaved = Boolean(savedIdSet[favId]);
                const numDisplay =
                  toArabicDigits(Number(item.hadithnumber) || 0) || String(item.hadithnumber);
                const firstGrade = item.grades?.find((g) => g.grade)?.grade;

                return (
                  <article
                    key={`${activeBook}_${item.hadithnumber}`}
                    className="cv-auto rounded-2xl p-5 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 min-w-0 truncate">
                        <span className="font-bold text-indigo-700 dark:text-indigo-400 shrink-0">
                          حديث رقم {numDisplay}
                        </span>
                        {item.sectionTitle && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{item.sectionTitle}</span>
                          </>
                        )}
                        {firstGrade && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-600 dark:text-emerald-400 shrink-0">
                              {firstGrade}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleShareText(
                              `${activeBookMeta.title} - حديث ${numDisplay}`,
                              `${activeBookMeta.title} — حديث رقم ${numDisplay}\n\n«${item.text}»\n\n[تطبيق يلا صلي]`
                            )
                          }
                          title="مشاركة الحديث"
                          className="p-2 rounded-xl text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSaveKutubItem(activeBookMeta.title, activeBook, item)}
                          title="حفظ في المفضلة"
                          className={`p-2 rounded-xl transition-colors ${
                            isSaved
                              ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/40'
                              : 'text-slate-400 hover:text-amber-500 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>

                    <p className="font-cairo text-sm sm:text-base text-slate-900 dark:text-slate-100 leading-loose whitespace-pre-line text-right">
                      {item.text}
                    </p>

                    <div className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2">
                      <span>المصدر: {activeBookMeta.title} ({numDisplay})</span>
                      {item.arabicnumber && (
                        <span>الترقيم العالمي: {toArabicDigits(Number(item.arabicnumber) || 0) || item.arabicnumber}</span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Pagination */}
            {bookData && bookData.totalPages > 1 && (
              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  disabled={bookData.page <= 1}
                  onClick={() => {
                    setBookPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                  <span>السابق</span>
                </button>

                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {toArabicDigits(bookData.page)} / {toArabicDigits(bookData.totalPages)}
                </span>

                <button
                  type="button"
                  disabled={bookData.page >= bookData.totalPages}
                  onClick={() => {
                    setBookPage((p) => Math.min(bookData.totalPages, p + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40"
                >
                  <span>التالي</span>
                  <ChevronLeft className="w-4 h-4" />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // ===================== 3. SAVED HADITHS VIEW =====================
  if (viewMode === 'saved') {
    const curatedMap = new Map(allCuratedHadiths.map((h) => [`hadith_${h.id}`, h]));

    return (
      <div className="space-y-5 pb-28">
        {toast && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] bg-slate-900 text-white text-xs px-4 py-2 rounded-full shadow-lg text-center">
            {toast}
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => openMode('home')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
            <span>أقسام الحديث</span>
          </button>

          <div className="text-left">
            <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo">
              الأحاديث المحفوظة
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {toArabicDigits(savedFavorites.length)} حديثاً محفوظاً للعمل بدون إنترنت
            </p>
          </div>
        </div>

        {savedFavorites.length === 0 ? (
          <div className="p-10 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-center space-y-2">
            <Bookmark className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              لا توجد أحاديث محفوظة في المفضلة حتى الآن.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {savedFavorites.map((fav) => {
              const matched = curatedMap.get(fav.id);
              if (matched) {
                return renderCuratedCard(matched);
              }
              return (
                <article
                  key={fav.id}
                  className="cv-auto rounded-2xl p-5 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-sm space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      {fav.subtitle}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          handleShareText(
                            fav.title,
                            `${fav.title}\n\n${fav.content}\n\n${fav.subtitle}\n[تطبيق يلا صلي]`
                          )
                        }
                        title="مشاركة الحديث"
                        className="p-2 rounded-xl text-slate-400 hover:text-emerald-600 transition-colors"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSavedById(fav.id)}
                        title="إزالة من المفضلة"
                        className="p-2 rounded-xl text-amber-500 bg-amber-50 dark:bg-amber-950/40"
                      >
                        <Bookmark className="w-4 h-4 fill-current" />
                      </button>
                    </div>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo">
                    {fav.title}
                  </h3>
                  <blockquote className="font-cairo text-sm sm:text-base text-slate-800 dark:text-slate-100 leading-loose">
                    {fav.content}
                  </blockquote>
                </article>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ===================== 4. CURATED SECTION VIEW (NAWAWI / WASAAYA / SHARIF) =====================
  const sectionTitle =
    viewMode === 'nawawi'
      ? `الأربعون النووية (${toArabicDigits(ARBAEEN_NAWAWI.length)} حديثاً)`
      : viewMode === 'wasaaya'
      ? `وصايا الرسول ﷺ (${toArabicDigits(PROPHETIC_WASAAYA.length)} وصية)`
      : `الأحاديث الشريفة (${toArabicDigits(SHARIF_HADITHS.length)} حديثاً)`;

  const sectionSubtitle =
    viewMode === 'nawawi'
      ? 'كاملة وموثقة من صحيحي البخاري ومسلم والسنن للإمام النووي رحمه الله'
      : viewMode === 'wasaaya'
      ? 'جوامع وصايا النبي ﷺ للصحابة والأمة بأسانيد صحيحة موثقة'
      : 'مختارات جامعة في العقيدة والعبادات والأخلاق مع الشرح والفوائد';

  return (
    <div className="space-y-5 pb-28">
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] bg-slate-900 text-white text-xs px-4 py-2 rounded-full shadow-lg text-center">
          {toast}
        </div>
      )}

      {/* Top Back + Title */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => openMode('home')}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0"
        >
          <ArrowRight className="w-4 h-4" />
          <span>أقسام الحديث</span>
        </button>

        <div className="text-left min-w-0">
          <h1 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo truncate">
            {sectionTitle}
          </h1>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {sectionSubtitle}
          </p>
        </div>
      </div>

      {/* Interactive Category Tabs when in Sharif */}
      {viewMode === 'sharif' && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedSharifCategory('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
              selectedSharifCategory === 'all'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
            }`}
          >
            الكل ({toArabicDigits(SHARIF_HADITHS.length)})
          </button>
          {sharifCategories.map((cat) => (
            <button
              key={cat.name}
              type="button"
              onClick={() => setSelectedSharifCategory(cat.name)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                selectedSharifCategory === cat.name
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
              }`}
            >
              {cat.name} ({toArabicDigits(cat.count)})
            </button>
          ))}
        </div>
      )}

      {/* Search Box */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث في نص الحديث، الراوي، المصدر أو الشرح..."
          className="w-full pl-4 pr-10 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm"
        />
      </div>

      {/* List */}
      {filteredCuratedList.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          لا توجد أحاديث مطابقة لكلمة البحث.
        </div>
      ) : (
        <div className="space-y-4">
          {filteredCuratedList.map((hadith, idx) =>
            renderCuratedCard(
              hadith,
              'number' in hadith && typeof (hadith as { number?: number }).number === 'number'
                ? (hadith as { number: number }).number
                : idx + 1
            )
          )}
        </div>
      )}
    </div>
  );
};
