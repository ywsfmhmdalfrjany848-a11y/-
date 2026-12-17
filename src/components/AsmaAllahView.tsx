import React, { useState, useEffect } from 'react';
import { Search, Bookmark, Share2, Sparkles } from 'lucide-react';
import { NAMES_OF_ALLAH } from '../data/islamicData';
import { toArabicDigits } from '../utils/prayerTimes';
import { FavoriteItem, loadFavorites, saveFavorites } from '../utils/storage';

interface AsmaAllahViewProps {
  onFavoritesChanged?: () => void;
}

export const AsmaAllahView: React.FC<AsmaAllahViewProps> = ({
  onFavoritesChanged,
}) => {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'saved'>('all');
  const [toast, setToast] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    loadFavorites()
      .filter((f) => f.type === 'asma')
      .forEach((f) => {
        map[f.id] = true;
      });
    return map;
  });

  useEffect(() => {
    const map: Record<string, boolean> = {};
    loadFavorites()
      .filter((f) => f.type === 'asma')
      .forEach((f) => {
        map[f.id] = true;
      });
    setSavedIds(map);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const toggleSave = (item: (typeof NAMES_OF_ALLAH)[number]) => {
    const favId = `asma_${item.id}`;
    const current = loadFavorites();
    const exists = current.some((f) => f.id === favId);
    let updated: FavoriteItem[];
    if (exists) {
      updated = current.filter((f) => f.id !== favId);
      showToast(`تمت إزالة "${item.name}" من المفضلة`);
    } else {
      updated = [
        ...current,
        {
          id: favId,
          type: 'asma',
          title: `اسم الله: ${item.name}`,
          subtitle: 'أسماء الله الحسنى',
          content: `${item.meaning} — ${item.evidence}`,
          timestamp: Date.now(),
        },
      ];
      showToast(`تم حفظ "${item.name}" في المفضلة ✓`);
    }
    saveFavorites(updated);
    setSavedIds((prev) => ({ ...prev, [favId]: !exists }));
    onFavoritesChanged?.();
  };

  const handleShare = (item: (typeof NAMES_OF_ALLAH)[number]) => {
    const text = `﴿ ${item.name} ﴾\n${item.meaning}\n${item.evidence}\n\n[تطبيق يلا صلي]`;
    if (navigator.share) {
      navigator.share({ title: `أسماء الله الحسنى - ${item.name}`, text }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(text);
      showToast('تم نسخ الاسم ومعناه للمشاركة ✓');
    }
  };

  const savedCount = NAMES_OF_ALLAH.filter((n) => savedIds[`asma_${n.id}`]).length;

  const filteredNames = NAMES_OF_ALLAH.filter((n) => {
    const matchesSearch =
      n.name.includes(search) ||
      n.meaning.includes(search) ||
      n.evidence.includes(search);
    const matchesFilter =
      filterMode === 'all' || Boolean(savedIds[`asma_${n.id}`]);
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="space-y-6 pb-28">
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] bg-slate-900 text-white text-xs px-4 py-2 rounded-full shadow-lg text-center">
          {toast}
        </div>
      )}

      {/* Top Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-amber-700 via-emerald-800 to-teal-900 text-white p-6 shadow-xl relative overflow-hidden">
        <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
        <div className="relative z-10 text-center space-y-1.5">
          <span className="text-xs text-amber-300 font-semibold tracking-wider">
            «وَلِلَّهِ الْأَسْمَاءُ الْحُسْنَىٰ فَادْعُوهُ بِهَا»
          </span>
          <h2 className="text-2xl font-bold font-cairo">
            أسماء الله الحسنى الكاملة ({toArabicDigits(NAMES_OF_ALLAH.length)} اسماً)
          </h2>
          <p className="text-xs text-emerald-100/90">
            «إن لله تسعة وتسعين اسماً مائة إلا واحداً من أحصاها دخل الجنة»
          </p>
        </div>
      </div>

      {/* Search + Filter */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن اسم من أسماء الله أو معناه..."
            className="w-full pl-4 pr-10 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-sm"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              filterMode === 'all'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-100 dark:border-slate-800'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>جميع الأسماء ({toArabicDigits(NAMES_OF_ALLAH.length)})</span>
          </button>

          <button
            type="button"
            onClick={() => setFilterMode('saved')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
              filterMode === 'saved'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-100 dark:border-slate-800'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>المحفوظة ({toArabicDigits(savedCount)})</span>
          </button>
        </div>
      </div>

      {/* Empty Saved State */}
      {filteredNames.length === 0 ? (
        <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          {filterMode === 'saved'
            ? 'لم تقم بحفظ أي اسم في المفضلة بعد. اضغط على أيقونة الحفظ أعلى البطاقة لحفظه.'
            : 'لا توجد نتائج مطابقة للبحث.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredNames.map((item) => {
            const favId = `asma_${item.id}`;
            const isSaved = Boolean(savedIds[favId]);
            return (
              <div
                key={item.id}
                className="cv-auto p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 hover:border-amber-400 dark:hover:border-amber-600 transition-colors shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-slate-800 text-amber-700 dark:text-amber-400 font-mono font-bold text-xs flex items-center justify-center border border-amber-200/50 dark:border-slate-700">
                      {toArabicDigits(item.id)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleShare(item)}
                        title="مشاركة"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 transition-colors"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSave(item)}
                        title="حفظ في المفضلة"
                        className={`p-1.5 rounded-lg text-slate-400 hover:text-amber-500 transition-colors ${
                          isSaved ? 'text-amber-500' : ''
                        }`}
                      >
                        <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {/* Name Calligraphy */}
                  <h3 className="text-xl font-bold font-quran text-center py-2 text-amber-600 dark:text-amber-400">
                    {item.name}
                  </h3>

                  {/* Meaning */}
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed text-right mt-1">
                    {item.meaning}
                  </p>
                </div>

                {/* Evidence */}
                <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-emerald-800 dark:text-emerald-400/90 font-quran text-right">
                  {item.evidence}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
