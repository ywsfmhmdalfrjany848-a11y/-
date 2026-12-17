import React, { useState, useEffect } from 'react';
import {
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Search,
  ZoomIn,
  ZoomOut,
  Users,
  Clock,
  BookOpen,
  Check,
  Bookmark,
  Share2,
} from 'lucide-react';
import { PROPHET_STORIES } from '../data/islamicData';
import { ProphetStory } from '../types';
import { toArabicDigits } from '../utils/prayerTimes';
import {
  FavoriteItem,
  loadFavorites,
  loadReadProphets,
  saveFavorites,
  saveReadProphets,
} from '../utils/storage';

interface ProphetsViewProps {
  initialStoryId?: string | null;
  onFavoritesChanged?: () => void;
}

export const ProphetsView: React.FC<ProphetsViewProps> = ({
  initialStoryId = null,
  onFavoritesChanged,
}) => {
  const [selectedStoryId, setSelectedStoryId] = useState<string | null>(initialStoryId);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [fontSize, setFontSize] = useState<'sm' | 'base' | 'lg'>('sm');
  const [toast, setToast] = useState<string | null>(null);
  const [readStories, setReadStories] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    loadReadProphets().forEach((id) => {
      map[id] = true;
    });
    return map;
  });
  const [savedStories, setSavedStories] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    loadFavorites()
      .filter((f) => f.type === 'prophet')
      .forEach((f) => {
        map[f.id] = true;
      });
    return map;
  });

  useEffect(() => {
    if (initialStoryId) {
      setSelectedStoryId(initialStoryId);
    }
  }, [initialStoryId]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const toggleStoryRead = (id: string) => {
    setReadStories((prev) => {
      const updated = { ...prev, [id]: !prev[id] };
      const list = Object.keys(updated).filter((k) => updated[k]);
      saveReadProphets(list);
      onFavoritesChanged?.();
      return updated;
    });
  };

  const toggleBookmarkStory = (story: ProphetStory) => {
    const favId = `prophet_${story.id}`;
    const current = loadFavorites();
    const exists = current.some((f) => f.id === favId);
    let updated: FavoriteItem[];
    if (exists) {
      updated = current.filter((f) => f.id !== favId);
      showToast(`تمت إزالة قصة ${story.name} من المفضلة`);
    } else {
      updated = [
        ...current,
        {
          id: favId,
          type: 'prophet',
          title: `قصة نبي الله ${story.name}`,
          subtitle: story.title,
          content: story.summary,
          timestamp: Date.now(),
        },
      ];
      showToast(`تم حفظ قصة ${story.name} في المفضلة ✓`);
    }
    saveFavorites(updated);
    setSavedStories((prev) => ({ ...prev, [favId]: !exists }));
    onFavoritesChanged?.();
  };

  const handleShareStory = (story: ProphetStory) => {
    const text = `قصة نبي الله ${story.name} (${story.title})\n\n${story.summary}\n\n[موسوعة قصص الأنبياء - تطبيق يلا صلي]`;
    if (navigator.share) {
      navigator.share({ title: `قصة ${story.name}`, text }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(text);
      showToast('تم نسخ ملخص القصة للمشاركة ✓');
    }
  };

  const filteredStories = PROPHET_STORIES.filter(
    (s) =>
      s.name.includes(searchQuery) ||
      s.title.includes(searchQuery) ||
      s.summary.includes(searchQuery) ||
      (s.people && s.people.includes(searchQuery))
  );

  const activeIndex = PROPHET_STORIES.findIndex((s) => s.id === selectedStoryId);
  const activeStory: ProphetStory | undefined =
    activeIndex >= 0 ? PROPHET_STORIES[activeIndex] : undefined;

  const prevStory = activeIndex > 0 ? PROPHET_STORIES[activeIndex - 1] : null;
  const nextStory =
    activeIndex >= 0 && activeIndex < PROPHET_STORIES.length - 1
      ? PROPHET_STORIES[activeIndex + 1]
      : null;

  const completedCount = PROPHET_STORIES.filter((s) => readStories[s.id]).length;

  const bodyTextClass =
    fontSize === 'lg'
      ? 'text-base sm:text-lg leading-[2]'
      : fontSize === 'base'
      ? 'text-sm sm:text-base leading-[1.9]'
      : 'text-xs sm:text-sm leading-relaxed';

  return (
    <div className="space-y-6 pb-28">
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] bg-slate-900 text-white text-xs px-4 py-2 rounded-full shadow-lg text-center">
          {toast}
        </div>
      )}

      {/* Top Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-amber-800 via-emerald-900 to-teal-950 text-white p-6 shadow-xl relative overflow-hidden">
        <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
        <div className="relative z-10 text-center space-y-1.5">
          <span className="text-xs text-amber-300 font-semibold tracking-wider">
            «نَحْنُ نَقُصُّ عَلَيْكَ أَحْسَنَ الْقَصَصِ»
          </span>
          <h2 className="text-2xl font-bold font-cairo">
            موسوعة قصص الأنبياء الكاملة ({toArabicDigits(PROPHET_STORIES.length)} نبياً)
          </h2>
          <p className="text-xs text-emerald-100/90">
            سير مفصلة كاملة من القرآن الكريم وصحيح السنة لكل الأنبياء والمرسلين المذكورين في القرآن
          </p>
          <div className="inline-flex items-center gap-2 mt-2 px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold text-amber-200">
            <BookOpen className="w-3.5 h-3.5" />
            <span>
              أتممت قراءة {toArabicDigits(completedCount)} من {toArabicDigits(PROPHET_STORIES.length)} قصة
            </span>
          </div>
        </div>
      </div>

      {!selectedStoryId ? (
        <div className="space-y-4">
          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث باسم النبي أو القوم (موسى، يوسف، إبراهيم، ثمود...)"
              className="w-full pl-4 pr-10 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-sm"
            />
          </div>

          {/* Stories Grid Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredStories.map((story, idx) => {
              const isRead = Boolean(readStories[story.id]);
              return (
                <div
                  key={story.id}
                  onClick={() => {
                    setSelectedStoryId(story.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`cv-auto p-5 rounded-3xl bg-white dark:bg-slate-900 border transition-colors shadow-sm cursor-pointer group flex flex-col justify-between ${
                    isRead
                      ? 'border-emerald-300 dark:border-emerald-800/70'
                      : 'border-slate-100 dark:border-slate-800 hover:border-amber-400 dark:hover:border-amber-600'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-0.5 rounded-full">
                        {toArabicDigits(story.order || idx + 1)}. {story.title}
                      </span>
                      {isRead && (
                        <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>مقروءة</span>
                        </span>
                      )}
                    </div>

                    <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 font-cairo group-hover:text-emerald-600 transition-colors mt-1">
                      {story.name}
                    </h3>

                    {story.people && (
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5 font-medium">
                        القوم: {story.people}
                      </p>
                    )}

                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed mt-2">
                      {story.summary}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-4 mt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    <span>
                      قراءة القصة الكاملة ({toArabicDigits(story.chapters.length)} فصول)
                    </span>
                    <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Single Prophet Full Detailed View */
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setSelectedStoryId(null)}
              className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-800 px-3.5 py-2 rounded-xl transition-colors shadow-sm"
            >
              <ChevronRight className="w-4 h-4" />
              <span>جميع قصص الأنبياء ({toArabicDigits(PROPHET_STORIES.length)})</span>
            </button>

            <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <button
                type="button"
                onClick={() =>
                  setFontSize((prev) => (prev === 'lg' ? 'base' : 'sm'))
                }
                title="تصغير الخط"
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setFontSize((prev) => (prev === 'sm' ? 'base' : 'lg'))
                }
                title="تكبير الخط"
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          </div>

          {activeStory && (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-7 border border-slate-100 dark:border-slate-800 shadow-sm space-y-6">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
                  <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                    النبي رقم {toArabicDigits(activeStory.order || activeIndex + 1)} · {activeStory.title}
                  </span>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleShareStory(activeStory)}
                      title="مشاركة القصة"
                      className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBookmarkStory(activeStory)}
                      title="حفظ في المفضلة"
                      className={`p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 transition-colors ${
                        savedStories[`prophet_${activeStory.id}`]
                          ? 'text-amber-500'
                          : 'text-slate-600 dark:text-slate-300 hover:text-amber-500'
                      }`}
                    >
                      <Bookmark
                        className={`w-4 h-4 ${
                          savedStories[`prophet_${activeStory.id}`] ? 'fill-current' : ''
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleStoryRead(activeStory.id)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                        readStories[activeStory.id]
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-emerald-50'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {readStories[activeStory.id] ? 'تمت قراءة القصة ✓' : 'تحديد كمقروءة'}
                      </span>
                    </button>
                  </div>
                </div>

                <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100 font-cairo mt-1">
                  قصة نبي الله {activeStory.name}
                </h3>

                {(activeStory.people || activeStory.era) && (
                  <div className="flex items-center flex-wrap gap-3 mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {activeStory.people && (
                      <span className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                        <Users className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{activeStory.people}</span>
                      </span>
                    )}
                    {activeStory.era && (
                      <span className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                        <Clock className="w-3.5 h-3.5 text-amber-600" />
                        <span>{activeStory.era}</span>
                      </span>
                    )}
                  </div>
                )}

                <p className={`${bodyTextClass} text-slate-600 dark:text-slate-300 mt-3`}>
                  {activeStory.summary}
                </p>
              </div>

              {/* Story Full Chapters */}
              <div className="space-y-4">
                <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-emerald-600" />
                  <span>أحداث القصة بالتفصيل الكامل ({toArabicDigits(activeStory.chapters.length)} فصول):</span>
                </h4>

                {activeStory.chapters.map((ch, idx) => (
                  <div
                    key={idx}
                    className="p-4 sm:p-5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 space-y-2"
                  >
                    <h5 className="text-sm sm:text-base font-bold text-emerald-900 dark:text-emerald-300 font-cairo">
                      {ch.title}
                    </h5>
                    <p className={`${bodyTextClass} text-slate-700 dark:text-slate-200 text-justify whitespace-pre-line`}>
                      {ch.content}
                    </p>
                  </div>
                ))}
              </div>

              {/* Quranic Verses */}
              {activeStory.verses.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    شواهد من القرآن الكريم في القصة:
                  </h4>
                  {activeStory.verses.map((v, idx) => (
                    <blockquote
                      key={idx}
                      className="font-quran text-base sm:text-xl text-emerald-950 dark:text-emerald-100 bg-emerald-50/60 dark:bg-emerald-950/30 p-3.5 rounded-2xl border border-emerald-100 dark:border-emerald-900/40 text-center leading-relaxed"
                    >
                      {v}
                    </blockquote>
                  ))}
                </div>
              )}

              {/* Lessons and morals */}
              <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  الدروس والعبر الإيمانية المستفادة:
                </h4>
                {activeStory.lessons.map((lesson, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300"
                  >
                    <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{lesson}</span>
                  </div>
                ))}
              </div>

              {/* Previous / Next Prophet Navigation */}
              <div className="flex items-center justify-between gap-2 flex-wrap pt-4 border-t border-slate-100 dark:border-slate-800">
                {prevStory ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStoryId(prevStory.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 flex items-center gap-1.5 transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                    <span>{prevStory.name}</span>
                  </button>
                ) : (
                  <div />
                )}

                {nextStory ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStoryId(nextStory.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white flex items-center gap-1.5 transition-colors shadow-sm"
                  >
                    <span>القصة التالية: {nextStory.name}</span>
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                ) : (
                  <div />
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
