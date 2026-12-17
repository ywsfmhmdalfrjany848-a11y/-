import React, { useState, useEffect } from 'react';
import {
  Bookmark,
  Share2,
  RotateCcw,
  CheckCircle,
  Sparkles,
  Check,
} from 'lucide-react';
import { AZKAR_LIST } from '../data/islamicData';
import { toArabicDigits } from '../utils/prayerTimes';
import { playBeadClick, triggerHaptic, playCompletionChime } from '../utils/audio';
import {
  FavoriteItem,
  loadAzkarCounts,
  loadFavorites,
  saveAzkarCounts,
  saveFavorites,
} from '../utils/storage';
import { SectionHeaderArt } from './SectionHeaderArt';
import { grantJannahAzkar } from '../utils/jannahStorage';
import azkarHeaderArt from '../assets/images/quran_art_header_1793402427371.jpg';

interface AzkarViewProps {
  onSaveFavorite?: (item: { id: string; title: string; content: string }) => void;
  onFavoritesChanged?: () => void;
}

export const AzkarView: React.FC<AzkarViewProps> = ({
  onSaveFavorite,
  onFavoritesChanged,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('sabah');
  const [counts, setCounts] = useState<Record<string, number>>(loadAzkarCounts);
  const [toast, setToast] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    loadFavorites()
      .filter((f) => f.type === 'dhikr')
      .forEach((f) => {
        map[f.id] = true;
      });
    return map;
  });

  useEffect(() => {
    saveAzkarCounts(counts);
  }, [counts]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const categories = [
    { id: 'sabah', label: 'أذكار الصباح', icon: '🌅' },
    { id: 'masaa', label: 'أذكار المساء', icon: '🌇' },
    { id: 'nawm', label: 'أذكار النوم', icon: '🌙' },
    { id: 'salah', label: 'أذكار بعد الصلاة', icon: '🕌' },
    { id: 'travel', label: 'أدعية السفر واليوم', icon: '🧭' },
  ];

  const currentItems = AZKAR_LIST.filter((item) => item.category === selectedCategory);

  const completedCount = currentItems.filter(
    (item) => (counts[item.id] || 0) >= item.count
  ).length;
  const progressPercent =
    currentItems.length > 0 ? Math.round((completedCount / currentItems.length) * 100) : 0;

  useEffect(() => {
    if (currentItems.length === 0 || completedCount < currentItems.length) return;
    if (selectedCategory === 'sabah') {
      const res = grantJannahAzkar('morning');
      if (res.awarded) {
        showToast(res.message);
      }
    } else if (selectedCategory === 'masaa') {
      const res = grantJannahAzkar('evening');
      if (res.awarded) {
        showToast(res.message);
      }
    }
  }, [completedCount, currentItems.length, selectedCategory]);

  const handleTap = (id: string, targetCount: number) => {
    playBeadClick();
    triggerHaptic(20);
    setCounts((prev) => {
      const current = prev[id] || 0;
      if (current + 1 === targetCount) {
        playCompletionChime();
      }
      return { ...prev, [id]: current + 1 };
    });
  };

  const handleMarkCompleted = (id: string, targetCount: number) => {
    playCompletionChime();
    triggerHaptic(40);
    setCounts((prev) => ({ ...prev, [id]: targetCount }));
  };

  const handleReset = (id: string) => {
    setCounts((prev) => ({ ...prev, [id]: 0 }));
  };

  const handleResetCategory = () => {
    setCounts((prev) => {
      const next = { ...prev };
      currentItems.forEach((item) => {
        delete next[item.id];
      });
      return next;
    });
    showToast('تم تصفير عدادات القسم الحالي');
  };

  const toggleBookmark = (item: (typeof AZKAR_LIST)[0]) => {
    const current = loadFavorites();
    const exists = current.some((f) => f.id === item.id);
    if (exists) {
      const updated = current.filter((f) => f.id !== item.id);
      saveFavorites(updated);
      setSavedIds((prev) => ({ ...prev, [item.id]: false }));
      showToast('تمت إزالة الذكر من المفضلة');
      onFavoritesChanged?.();
      return;
    }

    if (onSaveFavorite) {
      onSaveFavorite({
        id: item.id,
        title: item.text.slice(0, 36) + '...',
        content: item.text,
      });
    } else {
      const updated: FavoriteItem[] = [
        ...current,
        {
          id: item.id,
          type: 'dhikr',
          title: item.text.slice(0, 36) + '...',
          content: item.text,
          timestamp: Date.now(),
        },
      ];
      saveFavorites(updated);
    }
    setSavedIds((prev) => ({ ...prev, [item.id]: true }));
    showToast('تم حفظ الذكر في المفضلة ✓');
    onFavoritesChanged?.();
  };

  const handleShare = (item: (typeof AZKAR_LIST)[0]) => {
    const shareText = `«${item.text}»\n\nالفضل: ${item.virtue}\n(${item.source})\n\n[تطبيق يلا صلي]`;
    if (navigator.share) {
      navigator.share({ title: 'أذكار المسلم - يلا صلي', text: shareText }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(shareText);
      showToast('تم نسخ الذكر للمشاركة ✓');
    }
  };

  return (
    <div className="space-y-6 pb-28">
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] bg-slate-900 text-white text-xs px-4 py-2 rounded-full shadow-lg text-center">
          {toast}
        </div>
      )}

      {/* Header Art Card */}
      <SectionHeaderArt
        imageSrc={azkarHeaderArt}
        badgeText="حصن المسلم والأذكار المأثورة"
        title="أذكار الصباح والمساء واليوم والليلة"
        subtitle="«ألا بذكر الله تطمئن القلوب» · أذكار صحيحة ومأثورة مع عداد ذكي وحفظ التقدم"
      />

      {/* Category Pills Slider */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {categories.map((cat) => {
          const isSelected = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap transition-all shadow-sm ${
                isSelected
                  ? 'bg-emerald-600 text-white shadow-emerald-700/20 scale-[1.02]'
                  : 'bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-300'
              }`}
            >
              <span>{cat.icon}</span>
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Daily Progress Tracker Card */}
      <div className="islamic-card p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
          <span>معدل إنجاز القسم اليومي</span>
          <div className="flex items-center gap-2.5">
            <span className="text-emerald-600 dark:text-emerald-400 font-mono">
              {toArabicDigits(completedCount)} من {toArabicDigits(currentItems.length)} أذكار (
              {toArabicDigits(progressPercent)}٪)
            </span>
            {currentItems.some((item) => (counts[item.id] || 0) > 0) && (
              <button
                type="button"
                onClick={handleResetCategory}
                title="تصفير الكل"
                className="text-[11px] font-bold text-slate-500 hover:text-rose-600 flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800"
              >
                <RotateCcw className="w-3 h-3" />
                <span>تصفير الكل</span>
              </button>
            )}
          </div>
        </div>
        <div className="w-full bg-slate-100 dark:bg-slate-800 h-3 rounded-full overflow-hidden">
          <div
            className="bg-gradient-to-l from-emerald-500 to-teal-600 h-full transition-all duration-500 rounded-full"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Azkar Items List */}
      <div className="space-y-4">
        {currentItems.map((item, idx) => {
          const currentCount = counts[item.id] || 0;
          const isFinished = currentCount >= item.count;
          const isBookmarked = Boolean(savedIds[item.id]);

          return (
            <div
              key={item.id}
              className={`cv-auto rounded-3xl p-5 sm:p-6 border transition-colors shadow-sm bg-white dark:bg-slate-900 ${
                isFinished
                  ? 'border-emerald-500/80 bg-emerald-50/20 dark:bg-emerald-950/20 shadow-emerald-500/5'
                  : 'border-slate-100 dark:border-slate-800'
              }`}
            >
              {/* Dhikr Header */}
              <div className="flex items-center justify-between gap-2 flex-wrap mb-3 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <span>
                    الذكر {toArabicDigits(idx + 1)} من {toArabicDigits(currentItems.length)}
                  </span>
                  {isFinished && (
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600 inline shrink-0" />
                  )}
                </span>
                <span className="bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-full font-mono font-semibold shrink-0">
                  التكرار: {toArabicDigits(item.count)} مرات
                </span>
              </div>

              {/* Dhikr Text */}
              <blockquote className="font-quran text-lg sm:text-xl text-emerald-950 dark:text-emerald-50 leading-[2.6] text-right py-2">
                «{item.text}»
              </blockquote>

              {/* Virtue and Source Box */}
              <div className="mt-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs space-y-1">
                <p className="text-emerald-800 dark:text-emerald-300 font-medium leading-relaxed">
                  <strong>الفضل والثواب:</strong> {item.virtue}
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  <strong>المصدر:</strong> {item.source}
                </p>
              </div>

              {/* Interactive Counter & Actions */}
              <div className="flex items-center justify-between gap-3 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleBookmark(item)}
                    className={`p-2 rounded-xl text-slate-400 hover:text-amber-500 transition-colors ${
                      isBookmarked ? 'text-amber-500' : ''
                    }`}
                    title="حفظ في المفضلة"
                  >
                    <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShare(item)}
                    className="p-2 rounded-xl text-slate-400 hover:text-emerald-600 transition-colors"
                    title="مشاركة الذكر"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>

                  {currentCount > 0 && (
                    <button
                      type="button"
                      onClick={() => handleReset(item.id)}
                      title="إعادة العداد"
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-500 transition-colors"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 w-full sm:w-auto">
                  {!isFinished && (
                    <button
                      type="button"
                      onClick={() => handleMarkCompleted(item.id, item.count)}
                      className="px-3.5 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
                    >
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>تم القراءة ✓</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleTap(item.id, item.count)}
                    className={`px-5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm flex items-center gap-2 transition-all active:scale-95 shadow-md ${
                      isFinished
                        ? 'bg-emerald-600 text-white shadow-emerald-700/20'
                        : 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-emerald-800/20'
                    }`}
                  >
                    {isFinished ? (
                      <>
                        <CheckCircle className="w-4 h-4" />
                        <span>
                          تم الإنجاز ({toArabicDigits(currentCount)}/{toArabicDigits(item.count)})
                        </span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>
                          اضغط للتسبيح ({toArabicDigits(currentCount)} / {toArabicDigits(item.count)})
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
