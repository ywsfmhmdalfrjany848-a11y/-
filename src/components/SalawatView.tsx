import React, { useState, useEffect } from 'react';
import { Heart, RotateCcw, Volume2, VolumeX, Bookmark, Share2 } from 'lucide-react';
import { SALAWAT_FORMULAS } from '../data/islamicData';
import { toArabicDigits } from '../utils/prayerTimes';
import { playBeadClick, triggerHaptic, playCompletionChime } from '../utils/audio';
import {
  FavoriteItem,
  loadFavorites,
  loadSalawatData,
  SalawatData,
  saveFavorites,
  saveSalawatData,
} from '../utils/storage';

interface SalawatViewProps {
  onFavoritesChanged?: () => void;
}

export const SalawatView: React.FC<SalawatViewProps> = ({
  onFavoritesChanged,
}) => {
  const [data, setData] = useState<SalawatData>(loadSalawatData);
  const [selectedFormulaId, setSelectedFormulaId] = useState<string>('ibrahimiyyah');
  const [soundOn, setSoundOn] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [savedFormulaIds, setSavedFormulaIds] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    loadFavorites().forEach((f) => {
      if (f.id.startsWith('salawat_')) {
        map[f.id.replace('salawat_', '')] = true;
      }
    });
    return map;
  });

  useEffect(() => {
    saveSalawatData(data);
  }, [data]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const activeFormula =
    SALAWAT_FORMULAS.find((f) => f.id === selectedFormulaId) || SALAWAT_FORMULAS[0];

  const handleTap = () => {
    if (soundOn) playBeadClick();
    triggerHaptic(20);
    setData((prev) => {
      const nextCount = prev.count + 1;
      const nextTotal = prev.totalToday + 1;
      if (nextCount === prev.target) {
        if (soundOn) playCompletionChime();
        triggerHaptic(50);
        showToast(`أحسنت! أتممت ورد ${toArabicDigits(prev.target)} صلاة على النبي ﷺ`);
      }
      return {
        ...prev,
        count: nextCount,
        totalToday: nextTotal,
      };
    });
  };

  const handleReset = () => {
    setData((prev) => ({ ...prev, count: 0 }));
  };

  const handleSetTarget = (target: number) => {
    setData((prev) => ({ ...prev, target }));
  };

  const toggleBookmarkFormula = () => {
    const favId = `salawat_${activeFormula.id}`;
    const current = loadFavorites();
    const exists = current.some((f) => f.id === favId);
    let updated: FavoriteItem[];
    if (exists) {
      updated = current.filter((f) => f.id !== favId);
      showToast('تمت إزالة الصيغة من المفضلة');
    } else {
      updated = [
        ...current,
        {
          id: favId,
          type: 'dhikr',
          title: activeFormula.name,
          subtitle: 'الصلاة على النبي ﷺ',
          content: activeFormula.text,
          timestamp: Date.now(),
        },
      ];
      showToast('تم حفظ الصيغة في المفضلة ✓');
    }
    saveFavorites(updated);
    setSavedFormulaIds((prev) => ({ ...prev, [activeFormula.id]: !exists }));
    onFavoritesChanged?.();
  };

  const handleShare = () => {
    const text = `«${activeFormula.text}»\n\n${activeFormula.virtue}\n[تطبيق يلا صلي]`;
    if (navigator.share) {
      navigator.share({ title: activeFormula.name, text }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(text);
      showToast('تم نسخ الصيغة للمشاركة ✓');
    }
  };

  const isSaved = Boolean(savedFormulaIds[activeFormula.id]);

  return (
    <div className="space-y-6 pb-28 max-w-lg mx-auto">
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] bg-slate-900 text-white text-xs px-4 py-2 rounded-full shadow-lg text-center">
          {toast}
        </div>
      )}

      {/* Top Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-rose-900 via-pink-900 to-emerald-950 text-white p-6 shadow-xl relative overflow-hidden text-center">
        <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
        <div className="relative z-10">
          <div className="w-14 h-14 rounded-full bg-white/10 flex items-center justify-center mx-auto mb-2 text-rose-300">
            <Heart className="w-7 h-7 fill-current" />
          </div>
          <span className="text-xs text-amber-300 font-semibold tracking-wider">
            «مَنْ صَلَّى عَلَيَّ صَلَاةً صَلَّى اللَّهُ عَلَيْهِ بِهَا عَشْرًا»
          </span>
          <h2 className="text-2xl font-bold font-cairo mt-1">
            الصلاة على النبي ﷺ
          </h2>
          <p className="text-xs text-rose-100/80 mt-1">
            «اللهم صلِّ وسلم وبارك على نبينا ورسولنا محمد»
          </p>
        </div>
      </div>

      {/* Formula Selector Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none p-1 bg-slate-100 dark:bg-slate-900 rounded-2xl">
        {SALAWAT_FORMULAS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setSelectedFormulaId(f.id)}
            className={`shrink-0 py-2 px-3 text-xs font-bold rounded-xl transition-all whitespace-nowrap ${
              selectedFormulaId === f.id
                ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {f.name.split('(')[0]}
          </button>
        ))}
      </div>

      {/* Selected Formula Text Card */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-rose-100 dark:border-slate-800 shadow-sm text-center space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-rose-600 dark:text-rose-400 truncate">
            {activeFormula.name}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleShare}
              title="مشاركة"
              className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 transition-colors"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={toggleBookmarkFormula}
              title="حفظ في المفضلة"
              className={`p-1.5 rounded-lg text-slate-400 hover:text-amber-500 transition-colors ${
                isSaved ? 'text-amber-500' : ''
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        <blockquote className="font-quran text-lg sm:text-xl text-slate-900 dark:text-slate-100 leading-[2.4] px-2">
          «{activeFormula.text}»
        </blockquote>
        <p className="text-xs text-rose-700 dark:text-rose-400/90 font-medium">
          {activeFormula.virtue}
        </p>
      </div>

      {/* Cycle Target Selector */}
      <div className="flex items-center justify-center gap-2 flex-wrap">
        <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
          الهدف:
        </span>
        {[10, 33, 100, 1000].map((target) => (
          <button
            key={target}
            type="button"
            onClick={() => handleSetTarget(target)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              data.target === target
                ? 'bg-rose-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            {toArabicDigits(target)}
          </button>
        ))}
      </div>

      {/* Main Counter Interactive Wheel */}
      <div className="flex flex-col items-center justify-center py-2">
        <div className="relative">
          <div className="w-60 h-60 sm:w-72 sm:h-72 rounded-full border-8 border-rose-100 dark:border-rose-950/40 flex items-center justify-center p-2 shadow-inner bg-gradient-to-b from-rose-50/20 to-emerald-50/20 dark:from-slate-900">
            <button
              type="button"
              onClick={handleTap}
              className="w-48 h-48 sm:w-60 sm:h-60 rounded-full bg-gradient-to-br from-rose-600 via-rose-700 to-pink-800 text-white shadow-2xl shadow-rose-900/30 active:scale-95 transition-all flex flex-col items-center justify-center border-4 border-amber-300/60 p-4 select-none cursor-pointer"
            >
              <Heart className="w-7 h-7 text-amber-300 fill-current mb-1" />
              <span className="text-5xl sm:text-6xl font-extrabold font-mono tabular-nums">
                {toArabicDigits(data.count)}
              </span>
              <span className="text-xs text-rose-100 mt-1">
                الهدف: {toArabicDigits(data.target)}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2 sm:px-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-rose-50 hover:text-rose-600 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>تصفير العداد</span>
          </button>

          <button
            type="button"
            onClick={() => setSoundOn((prev) => !prev)}
            title={soundOn ? 'كتم الصوت' : 'تفعيل الصوت'}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-rose-600 transition-colors"
          >
            {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>

        <div className="text-xs font-bold text-slate-600 dark:text-slate-400">
          مجموع اليوم:{' '}
          <span className="text-rose-600 dark:text-rose-400 font-mono text-sm">
            {toArabicDigits(data.totalToday)}
          </span>
        </div>
      </div>
    </div>
  );
};
