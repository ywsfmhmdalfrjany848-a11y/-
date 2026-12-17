import React, { useState, useEffect } from 'react';
import {
  Search,
  X,
  Bookmark,
  BookOpen,
  Sparkles,
  Heart,
  ChevronLeft,
  Trash2,
  Scale,
} from 'lucide-react';
import {
  ALL_SURAHS,
  AZKAR_LIST,
  FIQH_TOPICS,
  HADITHS,
  NAMES_OF_ALLAH,
  PROPHET_STORIES,
} from '../data/islamicData';
import { loadFavorites, saveFavorites, FavoriteItem } from '../utils/storage';

interface SearchFavoritesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectResult: (type: string, id: string | number) => void;
  onFavoritesChanged?: () => void;
}

export const SearchFavoritesModal: React.FC<SearchFavoritesModalProps> = ({
  isOpen,
  onClose,
  onSelectResult,
  onFavoritesChanged,
}) => {
  const [activeTab, setActiveTab] = useState<'search' | 'favorites'>('search');
  const [query, setQuery] = useState('');
  const [favorites, setFavorites] = useState<FavoriteItem[]>(loadFavorites);

  useEffect(() => {
    if (isOpen) {
      setFavorites(loadFavorites());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleRemoveFavorite = (id: string) => {
    const updated = favorites.filter((f) => f.id !== id);
    setFavorites(updated);
    saveFavorites(updated);
    onFavoritesChanged?.();
  };

  const trimmed = query.trim();
  const searchResults =
    trimmed.length > 1
      ? [
          ...ALL_SURAHS.filter(
            (s) =>
              s.name.includes(trimmed) ||
              s.englishName.toLowerCase().includes(trimmed.toLowerCase()) ||
              s.number.toString() === trimmed
          ).map((s) => ({
            type: 'quran',
            id: s.number,
            title: `سورة ${s.name}`,
            subtitle: `${s.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} · ${s.numberOfAyahs} آية`,
            icon: BookOpen,
          })),
          ...PROPHET_STORIES.filter(
            (p) =>
              p.name.includes(trimmed) ||
              p.title.includes(trimmed) ||
              (p.people && p.people.includes(trimmed)) ||
              p.summary.includes(trimmed)
          ).map((p) => ({
            type: 'prophets',
            id: p.id,
            title: `قصة ${p.name}`,
            subtitle: p.title,
            icon: Heart,
          })),
          ...FIQH_TOPICS.filter(
            (f) =>
              f.category.includes(trimmed) ||
              f.title.includes(trimmed) ||
              f.rulings.some((r) => r.title.includes(trimmed) || r.content.includes(trimmed))
          ).map((f) => ({
            type: 'fiqh',
            id: f.id,
            title: f.category,
            subtitle: f.title,
            icon: Scale,
          })),
          ...AZKAR_LIST.filter(
            (a) => a.text.includes(trimmed) || a.virtue.includes(trimmed)
          ).map((a) => ({
            type: 'azkar',
            id: a.id,
            title: a.text.slice(0, 42) + '...',
            subtitle: a.virtue,
            icon: Sparkles,
          })),
          ...HADITHS.filter(
            (h) => h.title.includes(trimmed) || h.text.includes(trimmed)
          ).map((h) => ({
            type: 'hadith',
            id: h.id,
            title: h.title,
            subtitle: h.source,
            icon: BookOpen,
          })),
          ...NAMES_OF_ALLAH.filter(
            (n) => n.name.includes(trimmed) || n.meaning.includes(trimmed)
          ).map((n) => ({
            type: 'asma',
            id: n.id,
            title: n.name,
            subtitle: n.meaning,
            icon: Sparkles,
          })),
        ]
      : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 overflow-hidden flex flex-col max-h-[85vh]">
        {/* Modal Header */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('search')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'search'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              البحث الشامل 🔎
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('favorites');
                setFavorites(loadFavorites());
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'favorites'
                  ? 'bg-amber-500 text-white'
                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              المفضلة ❤️
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab 1: Search */}
        {activeTab === 'search' && (
          <div className="p-4 flex-1 overflow-y-auto space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحث عن سورة، نبي، باب فقهي، حديث، ذكر أو اسم من أسماء الله..."
                className="w-full pl-4 pr-10 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="space-y-2">
              {trimmed.length > 1 && searchResults.length === 0 && (
                <p className="text-center text-xs text-slate-400 py-6">
                  لم يتم العثور على نتائج مطابقة لكلمة البحث
                </p>
              )}

              {searchResults.map((res, idx) => {
                const Icon = res.icon;
                return (
                  <button
                    key={`${res.type}-${res.id}-${idx}`}
                    type="button"
                    onClick={() => {
                      onSelectResult(res.type, res.id);
                      onClose();
                    }}
                    className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-100 dark:border-slate-800 flex items-center justify-between text-right transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-700 flex items-center justify-center text-emerald-600 shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {res.title}
                        </h4>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                          {res.subtitle}
                        </span>
                      </div>
                    </div>
                    <ChevronLeft className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Tab 2: Favorites */}
        {activeTab === 'favorites' && (
          <div className="p-4 flex-1 overflow-y-auto space-y-3">
            {favorites.length === 0 ? (
              <div className="text-center py-8 text-slate-400 space-y-2">
                <Bookmark className="w-8 h-8 mx-auto text-slate-300" />
                <p className="text-xs">لم تقم بإضافة عناصر إلى المفضلة بعد</p>
                <p className="text-[11px] text-slate-400">
                  يمكنك حفظ الآيات والأذكار المفضلة بالضغط على أيقونة الإشارة المرجعية أو المفضلة
                </p>
              </div>
            ) : (
              favorites.map((fav) => (
                <div
                  key={fav.id}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {fav.title}
                    </h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      {fav.content}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveFavorite(fav.id)}
                    title="حذف من المفضلة"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
