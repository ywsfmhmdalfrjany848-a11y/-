import React, { useState, useRef } from 'react';
import {
  CheckCircle,
  XCircle,
  RotateCcw,
  Award,
  ChevronLeft,
  Infinity as InfinityIcon,
  Flame,
  BarChart2,
} from 'lucide-react';
import {
  InfiniteIslamicQuizEngine,
  QUIZ_CATEGORIES,
  QuizCategoryFilter,
} from '../data/quizGenerator';
import { QuizQuestion } from '../types';
import { toArabicDigits } from '../utils/prayerTimes';
import { playCompletionChime } from '../utils/audio';

export const QuizzesView: React.FC = () => {
  const engineRef = useRef<InfiniteIslamicQuizEngine>(new InfiniteIslamicQuizEngine('الكل'));
  const [selectedCategory, setSelectedCategory] = useState<QuizCategoryFilter>('الكل');
  const [currentQ, setCurrentQ] = useState<QuizQuestion>(() => engineRef.current.nextQuestion());
  const [questionNumber, setQuestionNumber] = useState<number>(1);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [score, setScore] = useState<number>(0);
  const [answeredCount, setAnsweredCount] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [showSummary, setShowSummary] = useState<boolean>(false);

  const handleCategoryChange = (cat: QuizCategoryFilter) => {
    setSelectedCategory(cat);
    engineRef.current.setCategory(cat);
    setCurrentQ(engineRef.current.nextQuestion());
    setQuestionNumber(1);
    setSelectedOption(null);
    setIsSubmitted(false);
    setShowSummary(false);
  };

  const handleSelect = (idx: number) => {
    if (isSubmitted) return;
    setSelectedOption(idx);
  };

  const handleConfirm = () => {
    if (selectedOption === null || isSubmitted) return;
    setIsSubmitted(true);
    setAnsweredCount((prev) => prev + 1);
    if (selectedOption === currentQ.correctIndex) {
      setScore((prev) => prev + 1);
      setStreak((prev) => {
        const next = prev + 1;
        setBestStreak((b) => Math.max(b, next));
        if (next % 5 === 0) playCompletionChime();
        return next;
      });
    } else {
      setStreak(0);
    }
  };

  const handleNext = () => {
    setCurrentQ(engineRef.current.nextQuestion());
    setQuestionNumber((prev) => prev + 1);
    setSelectedOption(null);
    setIsSubmitted(false);
  };

  const handleResetSession = () => {
    engineRef.current.setCategory(selectedCategory);
    setCurrentQ(engineRef.current.nextQuestion());
    setQuestionNumber(1);
    setSelectedOption(null);
    setIsSubmitted(false);
    setScore(0);
    setAnsweredCount(0);
    setStreak(0);
    setBestStreak(0);
    setShowSummary(false);
  };

  const accuracy =
    answeredCount > 0 ? Math.round((score / answeredCount) * 100) : 100;

  return (
    <div className="space-y-5 pb-28 max-w-xl mx-auto">
      {/* Top Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-purple-900 via-indigo-900 to-emerald-950 text-white p-6 shadow-xl relative overflow-hidden text-center">
        <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
        <div className="relative z-10 space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] bg-amber-400/20 text-amber-300 border border-amber-300/30 px-3 py-0.5 rounded-full font-bold">
            <InfinityIcon className="w-3.5 h-3.5" />
            <span>أسئلة إسلامية موثقة لا نهائية</span>
          </div>
          <h2 className="text-2xl font-bold font-cairo">
            الاختبارات الدينية التفاعلية
          </h2>
          <p className="text-xs text-purple-200/90">
            بنك متجدد لا ينتهي من الأسئلة في القرآن، الفقه، الأنبياء، السيرة، والصحابة والحديث
          </p>
        </div>
      </div>

      {/* Live Score & Streak Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-100 dark:border-slate-800 shadow-sm text-center">
          <span className="text-[10px] text-slate-400 block">الإجابات الصحيحة</span>
          <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {toArabicDigits(score)} / {toArabicDigits(answeredCount)}
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-100 dark:border-slate-800 shadow-sm text-center">
          <span className="text-[10px] text-slate-400 block">سلسلة التتابع</span>
          <span className="text-sm font-extrabold text-amber-600 dark:text-amber-400 tabular-nums inline-flex items-center gap-1">
            <Flame className="w-3.5 h-3.5" />
            <span>{toArabicDigits(streak)}</span>
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-100 dark:border-slate-800 shadow-sm text-center">
          <span className="text-[10px] text-slate-400 block">نسبة الدقة</span>
          <span className="text-sm font-extrabold text-purple-700 dark:text-purple-300 tabular-nums">
            {toArabicDigits(accuracy)}٪
          </span>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {QUIZ_CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => handleCategoryChange(cat)}
            className={`px-3.5 py-2 rounded-2xl text-xs font-bold whitespace-nowrap transition-all shadow-sm ${
              selectedCategory === cat
                ? 'bg-purple-700 text-white shadow-purple-700/20'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-100 dark:border-slate-800'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {!showSummary ? (
        /* Endless Quiz Question Card */
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-100 dark:border-slate-800 shadow-sm space-y-5">
          {/* Progress Header */}
          <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-slate-500">
            <span className="font-bold text-purple-700 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/60 px-3 py-1 rounded-full">
              {currentQ.category}
            </span>
            <span className="font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
              <span>السؤال رقم {toArabicDigits(questionNumber)}</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-mono">∞</span>
            </span>
          </div>

          {/* Question Text */}
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 font-cairo leading-relaxed">
            {currentQ.question}
          </h3>

          {/* Options */}
          <div className="space-y-2.5">
            {currentQ.options.map((opt, idx) => {
              let btnStyle =
                'border-slate-200 dark:border-slate-800 hover:border-purple-300 bg-slate-50/50 dark:bg-slate-800/40 text-slate-800 dark:text-slate-200';

              if (selectedOption === idx) {
                btnStyle =
                  'border-purple-600 bg-purple-50 dark:bg-purple-950/50 text-purple-900 dark:text-purple-200 font-bold';
              }

              if (isSubmitted) {
                if (idx === currentQ.correctIndex) {
                  btnStyle =
                    'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 font-bold';
                } else if (selectedOption === idx) {
                  btnStyle =
                    'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200 font-bold';
                } else {
                  btnStyle = 'border-slate-100 dark:border-slate-800 opacity-60';
                }
              }

              return (
                <button
                  key={idx}
                  onClick={() => handleSelect(idx)}
                  disabled={isSubmitted}
                  className={`w-full p-4 rounded-2xl border text-right text-xs sm:text-sm transition-all flex items-center justify-between gap-2 ${btnStyle}`}
                >
                  <span className="min-w-0 flex-1 break-words">{opt}</span>
                  {isSubmitted && idx === currentQ.correctIndex && (
                    <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                  )}
                  {isSubmitted &&
                    selectedOption === idx &&
                    idx !== currentQ.correctIndex && (
                      <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                    )}
                </button>
              );
            })}
          </div>

          {/* Explanation if submitted */}
          {isSubmitted && (
            <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-800 text-xs sm:text-sm text-slate-800 dark:text-slate-200 space-y-1.5 animate-fadeIn">
              <strong className="block text-emerald-800 dark:text-emerald-300">
                {selectedOption === currentQ.correctIndex
                  ? 'إجابة صحيحة ومباركة! 🎉'
                  : 'إجابة خاطئة، إليك المعلومة الإسلامية الصحيحة:'}
              </strong>
              <p className="leading-relaxed">{currentQ.explanation}</p>
              {currentQ.source && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  المصدر: {currentQ.source}
                </span>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="pt-2 space-y-2">
            {!isSubmitted ? (
              <button
                onClick={handleConfirm}
                disabled={selectedOption === null}
                className="w-full py-3.5 rounded-2xl bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white font-bold text-sm shadow-md transition-all"
              >
                تأكيد الإجابة
              </button>
            ) : (
              <button
                onClick={handleNext}
                className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
              >
                <span>السؤال التالي (استمرار بلا نهاية ∞)</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}

            {answeredCount > 0 && (
              <button
                onClick={() => setShowSummary(true)}
                className="w-full py-2 text-xs font-bold text-slate-500 hover:text-purple-700 dark:hover:text-purple-300 flex items-center justify-center gap-1.5"
              >
                <BarChart2 className="w-3.5 h-3.5" />
                <span>عرض ملخص أدائي في هذه الجلسة</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Session Summary Card (with Continue or Reset) */
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-7 border border-slate-100 dark:border-slate-800 shadow-xl text-center space-y-4">
          <div className="w-20 h-20 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center mx-auto">
            <Award className="w-10 h-10" />
          </div>

          <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-cairo">
            ملخص جلسة الاختبار الإسلامي
          </h3>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            أجبت على <strong className="text-slate-900 dark:text-white">{toArabicDigits(answeredCount)}</strong> سؤالاً، منها{' '}
            <strong className="text-emerald-600 text-lg">{toArabicDigits(score)}</strong> إجابة صحيحة بنسبة دقة{' '}
            <strong className="text-amber-600">{toArabicDigits(accuracy)}٪</strong>، وأطول سلسلة تتابع صحيحة:{' '}
            <strong className="text-purple-600">{toArabicDigits(bestStreak)}</strong>.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              onClick={() => setShowSummary(false)}
              className="flex-1 py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm transition-colors"
            >
              متابعة الأسئلة الآن ∞
            </button>
            <button
              onClick={handleResetSession}
              className="py-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs sm:text-sm flex items-center gap-1.5 hover:bg-slate-200 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>تصفير النتيجة</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
