import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Scale,
  Droplets,
  Compass,
  Award,
  Sun,
  HelpCircle,
  CheckCircle2,
  Bookmark,
  Share2,
  Check,
  RotateCcw,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { FIQH_BOOKS, FiqhBook, FiqhChapter, FiqhLesson } from '../data/fiqhEncyclopediaData';
import { toArabicDigits } from '../utils/prayerTimes';
import { triggerCelebrationHaptic, triggerHaptic } from '../utils/audio';

const FIQH_PROGRESS_KEY = 'yalla_salli_fiqh_progress_v1';
const FIQH_FAV_KEY = 'yalla_salli_fiqh_favorites_v1';

interface FiqhEncyclopediaViewProps {
  initialBookId?: string | null;
  initialLessonId?: string | null;
}

export const FiqhEncyclopediaView: React.FC<FiqhEncyclopediaViewProps> = ({
  initialBookId = null,
  initialLessonId = null,
}) => {
  const [selectedBookId, setSelectedBookId] = useState<string | null>(initialBookId);
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(initialLessonId);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [completedLessons, setCompletedLessons] = useState<Record<string, boolean>>({});
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  // Quiz state for active lesson
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'content' | 'faqs' | 'quiz'>('content');

  useEffect(() => {
    try {
      const savedProg = localStorage.getItem(FIQH_PROGRESS_KEY);
      if (savedProg) setCompletedLessons(JSON.parse(savedProg));
      const savedFavs = localStorage.getItem(FIQH_FAV_KEY);
      if (savedFavs) setFavorites(JSON.parse(savedFavs));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (initialBookId) setSelectedBookId(initialBookId);
    if (initialLessonId) setSelectedLessonId(initialLessonId);
  }, [initialBookId, initialLessonId]);

  const toggleLessonCompleted = (lessonId: string) => {
    triggerHaptic(30);
    const next = { ...completedLessons, [lessonId]: !completedLessons[lessonId] };
    setCompletedLessons(next);
    try {
      localStorage.setItem(FIQH_PROGRESS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    if (next[lessonId]) {
      triggerCelebrationHaptic();
    }
  };

  const toggleFavorite = (lessonId: string) => {
    triggerHaptic(20);
    const next = { ...favorites, [lessonId]: !favorites[lessonId] };
    setFavorites(next);
    try {
      localStorage.setItem(FIQH_FAV_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  // Calculate total lessons and overall progress
  const allLessons = FIQH_BOOKS.flatMap((b) => b.chapters.flatMap((c) => c.lessons));
  const totalLessonsCount = allLessons.length;
  const completedCount = Object.values(completedLessons).filter(Boolean).length;
  const overallProgressPercent = totalLessonsCount > 0 ? Math.round((completedCount / totalLessonsCount) * 100) : 0;

  // Book specific progress
  const getBookProgress = (book: FiqhBook) => {
    const bookLessons = book.chapters.flatMap((c) => c.lessons);
    if (bookLessons.length === 0) return 0;
    const comp = bookLessons.filter((l) => completedLessons[l.id]).length;
    return Math.round((comp / bookLessons.length) * 100);
  };

  // Global Search
  const trimmedSearch = searchQuery.trim();
  const searchResults =
    trimmedSearch.length >= 2
      ? FIQH_BOOKS.flatMap((book) =>
          book.chapters.flatMap((chap) =>
            chap.lessons
              .filter(
                (l) =>
                  l.title.includes(trimmedSearch) ||
                  l.definition.includes(trimmedSearch) ||
                  l.ruling.includes(trimmedSearch) ||
                  l.quranEvidence.includes(trimmedSearch) ||
                  l.sunnahEvidence.includes(trimmedSearch)
              )
              .map((l) => ({
                bookId: book.id,
                bookTitle: book.title,
                chapTitle: chap.title,
                lesson: l,
              }))
          )
        )
      : [];

  const activeBook = FIQH_BOOKS.find((b) => b.id === selectedBookId) || null;
  const activeLesson = allLessons.find((l) => l.id === selectedLessonId) || null;

  // Render Lesson Reader
  if (activeLesson) {
    const isCompleted = Boolean(completedLessons[activeLesson.id]);
    const isFav = Boolean(favorites[activeLesson.id]);

    const handleSelectAnswer = (qId: string, optIdx: number) => {
      triggerHaptic(15);
      setQuizAnswers((prev) => ({ ...prev, [qId]: optIdx }));
    };

    const correctQuizCount = activeLesson.quiz.filter(
      (q, idx) => quizAnswers[q.id] === q.correctIndex
    ).length;

    return (
      <div dir="rtl" className="space-y-6 pb-28 font-cairo">
        {/* Navigation / Header */}
        <div className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm">
          <button
            type="button"
            onClick={() => {
              setSelectedLessonId(null);
              setQuizSubmitted(false);
              setQuizAnswers({});
            }}
            className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة لقائمة الدروس</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => toggleFavorite(activeLesson.id)}
              className={`p-2 rounded-xl border transition-colors ${
                isFav
                  ? 'bg-amber-400 text-slate-950 border-amber-500'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
              }`}
              title="حفظ في المفضلة"
            >
              <Bookmark className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => toggleLessonCompleted(activeLesson.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all ${
                isCompleted
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isCompleted ? 'مكتمل ✓' : 'تحديد كمكتمل'}</span>
            </button>
          </div>
        </div>

        {/* Lesson Title Banner */}
        <div className="rounded-3xl bg-gradient-to-br from-teal-900 via-emerald-950 to-slate-900 text-white p-6 shadow-xl relative overflow-hidden space-y-2">
          <div className="absolute inset-0 bg-islamic-pattern opacity-10 pointer-events-none" />
          <div className="relative z-10 space-y-1">
            <span className="text-[11px] font-bold text-amber-300 bg-amber-400/20 px-2.5 py-0.5 rounded-full inline-block">
              {activeBook?.title || 'الموسوعة الفقهية'}
            </span>
            <h2 className="text-xl sm:text-2xl font-black">{activeLesson.title}</h2>
          </div>
        </div>

        {/* Tabs for Reader vs FAQs vs Quiz */}
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('content')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              activeTab === 'content'
                ? 'bg-emerald-600 text-white shadow'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
            }`}
          >
            شرح الدرس والأدلة
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('faqs')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'faqs'
                ? 'bg-emerald-600 text-white shadow'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
            }`}
          >
            <span>الأسئلة الشائعة ({toArabicDigits(activeLesson.faqs.length)})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('quiz')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'quiz'
                ? 'bg-emerald-600 text-white shadow'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800'
            }`}
          >
            <span>اختبر معلوماتك ({toArabicDigits(activeLesson.quiz.length)})</span>
          </button>
        </div>

        {/* Tab 1: Content & Explanations */}
        {activeTab === 'content' && (
          <div className="space-y-6">
            {/* Definition & Ruling */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-2">
                <h4 className="text-xs font-bold text-emerald-600 dark:text-emerald-400">التعريف الكامل</h4>
                <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  {activeLesson.definition}
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-2">
                <h4 className="text-xs font-bold text-amber-600 dark:text-amber-400">الحكم الشرعي</h4>
                <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed font-bold">
                  {activeLesson.ruling}
                </p>
              </div>
            </div>

            {/* Proofs from Quran & Sunnah */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-600" />
                <span>الأدلة الشرعية</span>
              </h4>
              <div className="space-y-3">
                <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 font-quran text-emerald-900 dark:text-emerald-200 text-sm leading-loose">
                  <strong className="font-cairo text-xs text-amber-700 dark:text-amber-400 block mb-1">
                    من القرآن الكريم:
                  </strong>
                  {activeLesson.quranEvidence}
                </div>
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  <strong className="font-cairo text-xs text-amber-700 dark:text-amber-400 block mb-1">
                    من السنة النبوية الشريفة:
                  </strong>
                  {activeLesson.sunnahEvidence}
                </div>
              </div>
            </div>

            {/* Four Madhhabs Summary */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-3">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Scale className="w-4 h-4 text-amber-500" />
                <span>آراء المذاهب الأربعة باختصار</span>
              </h4>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {activeLesson.madhhabsSummary}
              </p>
            </div>

            {/* Step by Step Practical Guide */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-4">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>طريقة التطبيق خطوة بخطوة</span>
              </h4>
              <div className="space-y-2.5">
                {activeLesson.stepByStep.map((step, sIdx) => (
                  <div key={sIdx} className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                    <div className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {toArabicDigits(sIdx + 1)}
                    </div>
                    <span className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                      {step}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Common Mistakes */}
            <div className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-red-100 dark:border-red-950 shadow-sm space-y-3">
              <h4 className="text-sm font-bold text-red-700 dark:text-red-400 flex items-center gap-2">
                <HelpCircle className="w-4 h-4" />
                <span>أخطاء شائعة يقع فيها الناس (احذرها)</span>
              </h4>
              <div className="space-y-2">
                {activeLesson.commonMistakes.map((mistake, mIdx) => (
                  <div key={mIdx} className="flex items-start gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 p-3 rounded-2xl bg-red-50/50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30">
                    <span className="text-red-600 font-bold">✕</span>
                    <span>{mistake}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: FAQs */}
        {activeTab === 'faqs' && (
          <div className="space-y-3 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 mb-4">
              الأسئلة الشائعة وفتاوى الدرس ({toArabicDigits(activeLesson.faqs.length)} أسئلة):
            </h4>
            {activeLesson.faqs.map((faq, fIdx) => {
              const isOpen = openFaqIndex === fIdx;
              return (
                <div
                  key={fIdx}
                  className="rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/30 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : fIdx)}
                    className="w-full p-4 text-right flex items-center justify-between gap-2"
                  >
                    <span className="text-xs sm:text-sm font-bold text-amber-950 dark:text-amber-300">
                      س {toArabicDigits(fIdx + 1)}: {faq.q}
                    </span>
                    {isOpen ? <ChevronUp className="w-4 h-4 text-amber-600 shrink-0" /> : <ChevronDown className="w-4 h-4 text-amber-600 shrink-0" />}
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed border-t border-amber-200/40 dark:border-amber-900/30 bg-white/50 dark:bg-slate-900/50">
                      <strong>ج:</strong> {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Tab 3: Quiz */}
        {activeTab === 'quiz' && (
          <div className="space-y-6 bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
            <div className="flex items-center justify-between gap-2 flex-wrap pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h4 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  اختبر معلوماتك في الدرس
                </h4>
                <p className="text-xs text-slate-500">
                  أجب عن الأسئلة العشرة لتثبيت حفظك وفهمك للأحكام.
                </p>
              </div>
              {quizSubmitted && (
                <div className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-black">
                  النتيجة: {toArabicDigits(correctQuizCount)} / {toArabicDigits(activeLesson.quiz.length)}
                </div>
              )}
            </div>

            <div className="space-y-6">
              {activeLesson.quiz.map((q, qIdx) => {
                const selectedOpt = quizAnswers[q.id];
                const isCorrect = selectedOpt === q.correctIndex;
                return (
                  <div key={q.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
                    <h5 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                      {toArabicDigits(qIdx + 1)}. {q.question}
                    </h5>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, optIdx) => {
                        const isChosen = selectedOpt === optIdx;
                        let btnStyle = 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400';
                        if (quizSubmitted) {
                          if (optIdx === q.correctIndex) {
                            btnStyle = 'bg-emerald-600 text-white border-emerald-600 font-bold';
                          } else if (isChosen && !isCorrect) {
                            btnStyle = 'bg-red-600 text-white border-red-600 font-bold';
                          }
                        } else if (isChosen) {
                          btnStyle = 'bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 border-emerald-500 font-bold';
                        }

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={quizSubmitted}
                            onClick={() => handleSelectAnswer(q.id, optIdx)}
                            className={`p-3 rounded-xl border text-right text-xs transition-all ${btnStyle}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {quizSubmitted && (
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-slate-900/80 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                        <strong>التوضيح:</strong> {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-4 flex justify-end gap-2">
              {!quizSubmitted ? (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(40);
                    setQuizSubmitted(true);
                    if (correctQuizCount >= 8) {
                      triggerCelebrationHaptic();
                      toggleLessonCompleted(activeLesson.id);
                    }
                  }}
                  className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-lg"
                >
                  إرسال التصحيح ومعرفة النتيجة
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setQuizSubmitted(false);
                    setQuizAnswers({});
                  }}
                  className="px-6 py-3 rounded-2xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-bold flex items-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>إعادة الاختبار</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Render Book Chapters View
  if (activeBook) {
    const bookProg = getBookProgress(activeBook);
    return (
      <div dir="rtl" className="space-y-6 pb-28 font-cairo">
        {/* Back to Home */}
        <button
          type="button"
          onClick={() => setSelectedBookId(null)}
          className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة لفهارس الكتب العشرة</span>
        </button>

        {/* Book Header Banner */}
        <div className="rounded-3xl bg-gradient-to-br from-teal-900 via-emerald-900 to-slate-900 text-white p-6 sm:p-8 shadow-xl relative overflow-hidden space-y-3">
          <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
          <div className="relative z-10 space-y-2">
            <span className="text-xs font-bold text-amber-300 bg-amber-400/20 px-3 py-1 rounded-full inline-block">
              {activeBook.category} · إنجاز الكتاب: {toArabicDigits(bookProg)}%
            </span>
            <h2 className="text-2xl sm:text-3xl font-black">{activeBook.title}</h2>
            <p className="text-xs sm:text-sm text-emerald-100/95 leading-relaxed max-w-2xl">
              {activeBook.introduction}
            </p>

            <div className="w-full bg-black/30 rounded-full h-2.5 overflow-hidden mt-4">
              <div
                className="bg-amber-400 h-full rounded-full transition-all duration-500"
                style={{ width: `${bookProg}%` }}
              />
            </div>
          </div>
        </div>

        {/* Chapters & Lessons Index */}
        <div className="space-y-4">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-600" />
            <span>أبواب ودروس {activeBook.title} ({toArabicDigits(activeBook.chapters.length)} أبواب):</span>
          </h3>

          <div className="space-y-4">
            {activeBook.chapters.map((chap, cIdx) => (
              <div
                key={chap.id}
                className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-amber-600 dark:text-amber-400">
                      الباب {toArabicDigits(cIdx + 1)}
                    </span>
                    <h4 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo">
                      {chap.title}
                    </h4>
                  </div>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold">
                    {toArabicDigits(chap.lessons.length)} دروس
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">{chap.description}</p>

                {/* Lessons List */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                  {chap.lessons.map((lesson, lIdx) => {
                    const isDone = Boolean(completedLessons[lesson.id]);
                    const isFav = Boolean(favorites[lesson.id]);
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => setSelectedLessonId(lesson.id)}
                        className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 hover:bg-emerald-50 dark:hover:bg-slate-800 border border-slate-100 dark:border-slate-800 text-right flex items-center justify-between gap-2 transition-all group"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                            isDone ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                          }`}>
                            {isDone ? '✓' : toArabicDigits(lIdx + 1)}
                          </span>
                          <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 truncate group-hover:text-emerald-600">
                            {lesson.title}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {isFav && <Bookmark className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                          <ChevronLeft className="w-4 h-4 text-slate-400 group-hover:-translate-x-0.5 transition-transform" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Render Encyclopedia Home (10 Books Grid)
  return (
    <div dir="rtl" className="space-y-6 pb-28 font-cairo">
      {/* Top Encyclopedia Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-teal-900 via-emerald-950 to-slate-900 text-white p-6 sm:p-8 shadow-xl relative overflow-hidden space-y-3">
        <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
        <div className="relative z-10 text-center space-y-2">
          <span className="text-xs text-amber-300 font-bold tracking-wider">
            الموسوعة الفقهية الشاملة والمصورة ({toArabicDigits(FIQH_BOOKS.length)} كتب رئيسية)
          </span>
          <h2 className="text-2xl sm:text-3xl font-black font-cairo">
            موسوعة الفقه الإسلامي الميسر
          </h2>
          <p className="text-xs sm:text-sm text-emerald-100/90 max-w-xl mx-auto leading-relaxed">
            «مَن يُرِدِ اللَّهُ بِهِ خَيْرًا يُفَقِّهْهُ فِي الدِّينِ» — مراجع كاملة وأدلة صحيحة وأسئلة واختبارات لجميع أبواب العبادات والمعاملات والأسرة.
          </p>

          <div className="pt-2 flex items-center justify-center gap-4 flex-wrap text-xs">
            <span className="px-3 py-1 rounded-xl bg-white/10 border border-white/20">
              إنجازك العام: <strong>{toArabicDigits(overallProgressPercent)}%</strong> ({toArabicDigits(completedCount)} / {toArabicDigits(totalLessonsCount)} درس)
            </span>
          </div>
        </div>
      </div>

      {/* Search Bar Across Encyclopedia */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ابحث في جميع كتب الفقه وأبوابه (الوضوء، سجود السهو، الربا، الميراث، الطلاق...)"
          className="w-full pl-4 pr-10 py-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm"
        />
      </div>

      {trimmedSearch.length >= 2 ? (
        /* Search Results */
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300 px-1">
            <span>نتائج البحث في الموسوعة ({toArabicDigits(searchResults.length)})</span>
            <button
              onClick={() => setSearchQuery('')}
              className="text-emerald-600 hover:underline"
            >
              عرض الكتب العشرة
            </button>
          </div>

          {searchResults.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 text-center text-xs text-slate-500 border border-slate-100 dark:border-slate-800">
              لم يتم العثور على نتائج مطابقة لـ «{trimmedSearch}». جرب مصطلحاً آخر.
            </div>
          ) : (
            searchResults.map((item, sIdx) => (
              <div
                key={sIdx}
                className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-2 hover:border-emerald-300 transition-colors cursor-pointer"
                onClick={() => {
                  setSelectedBookId(item.bookId);
                  setSelectedLessonId(item.lesson.id);
                  setSearchQuery('');
                }}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950 px-2.5 py-0.5 rounded-full">
                    {item.bookTitle} · {item.chapTitle}
                  </span>
                  <span className="text-[11px] text-amber-600 font-bold">فتح الدرس ←</span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {item.lesson.title}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                  {item.lesson.definition}
                </p>
              </div>
            ))
          )}
        </div>
      ) : (
        /* 10 Books Grid */
        <div className="space-y-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Scale className="w-5 h-5 text-emerald-600" />
            <span>كتب الموسوعة الفقهية العشرة:</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FIQH_BOOKS.map((book, bIdx) => {
              const bProg = getBookProgress(book);
              const totalChaps = book.chapters.length;
              const totalLess = book.chapters.reduce((acc, c) => acc + c.lessons.length, 0);

              return (
                <div
                  key={book.id}
                  onClick={() => setSelectedBookId(book.id)}
                  className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-emerald-400 transition-all cursor-pointer flex flex-col justify-between gap-4 group"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-xl">
                        الكتاب رقم {toArabicDigits(bIdx + 1)}
                      </span>
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-xl">
                        {toArabicDigits(bProg)}% مكتمل
                      </span>
                    </div>

                    <h4 className="text-lg font-bold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 transition-colors">
                      {book.title}
                    </h4>

                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                      {book.subtitle}
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-emerald-600 h-full rounded-full transition-all duration-300"
                        style={{ width: `${bProg}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 font-bold">
                      <span>{toArabicDigits(totalChaps)} أبواب · {toArabicDigits(totalLess)} درساً</span>
                      <span className="text-emerald-600 dark:text-emerald-400 group-hover:translate-x-[-3px] transition-transform flex items-center gap-1">
                        <span>تصفح الكتاب</span>
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
