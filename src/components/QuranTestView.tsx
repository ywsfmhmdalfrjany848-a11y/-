import React, { useState, useCallback } from 'react';
import {
  CheckCircle2,
  XCircle,
  RotateCcw,
  ChevronLeft,
  Infinity as InfinityIcon,
  Flame,
  BookOpen,
} from 'lucide-react';
import { QURAN_SURAHS, MushafSurah } from '../data/quranService';
import { toArabicDigits } from '../utils/prayerTimes';
import { playCompletionChime } from '../utils/audio';

interface GeneratedAyahQuestion {
  id: string;
  surahNumber: number;
  surahName: string;
  juz: number;
  page: number;
  promptAyahNumber: number;
  promptAyah: string;
  question: string;
  options: string[];
  correctIndex: number;
}

type TestScope = 'all' | 'juz_amma' | 'juz_tabarak' | number;

function generateQuranAyahQuestion(scope: TestScope): GeneratedAyahQuestion {
  let pool: MushafSurah[] = QURAN_SURAHS.filter((s) => s.ayahs.length >= 2);
  if (scope === 'juz_amma') {
    pool = pool.filter((s) => s.number >= 78 && s.number <= 114);
  } else if (scope === 'juz_tabarak') {
    pool = pool.filter((s) => s.number >= 67 && s.number <= 77);
  } else if (typeof scope === 'number') {
    const found = pool.find((s) => s.number === scope);
    if (found) pool = [found];
  }

  const surah = pool[Math.floor(Math.random() * pool.length)] || QURAN_SURAHS[0];
  const promptIdx = Math.floor(Math.random() * (surah.ayahs.length - 1));
  const promptAyahObj = surah.ayahs[promptIdx];
  const nextAyahObj = surah.ayahs[promptIdx + 1];

  const correctText = nextAyahObj.displayText || nextAyahObj.text;

  // Gather 3 unique authentic distractor ayahs from the same surah or nearby surahs
  const distractors = new Set<string>();
  let guard = 0;
  while (distractors.size < 3 && guard < 80) {
    guard++;
    const candidateSurah =
      surah.ayahs.length >= 5 && Math.random() < 0.6
        ? surah
        : QURAN_SURAHS[Math.floor(Math.random() * QURAN_SURAHS.length)];
    const randAyah =
      candidateSurah.ayahs[Math.floor(Math.random() * candidateSurah.ayahs.length)];
    const candidateText = randAyah.displayText || randAyah.text;
    if (
      candidateText &&
      candidateText !== correctText &&
      candidateText !== (promptAyahObj.displayText || promptAyahObj.text)
    ) {
      distractors.add(candidateText);
    }
  }

  const options = [correctText, ...Array.from(distractors).slice(0, 3)];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }

  return {
    id: `qt_${surah.number}_${promptAyahObj.numberInSurah}_${Date.now()}`,
    surahNumber: surah.number,
    surahName: surah.name,
    juz: promptAyahObj.juz,
    page: promptAyahObj.page,
    promptAyahNumber: promptAyahObj.numberInSurah,
    promptAyah: promptAyahObj.displayText || promptAyahObj.text,
    question: `ما هي الآية رقم (${toArabicDigits(nextAyahObj.numberInSurah)}) التي تليها مباشرة في سورة ${surah.name}؟`,
    options,
    correctIndex: options.indexOf(correctText),
  };
}

export const QuranTestView: React.FC = () => {
  const [scope, setScope] = useState<TestScope>('all');
  const [currentItem, setCurrentItem] = useState<GeneratedAyahQuestion>(() =>
    generateQuranAyahQuestion('all')
  );
  const [questionNum, setQuestionNum] = useState<number>(1);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState<boolean>(false);
  const [score, setScore] = useState<number>(0);
  const [answeredCount, setAnsweredCount] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);

  const handleScopeChange = useCallback((newScope: TestScope) => {
    setScope(newScope);
    setCurrentItem(generateQuranAyahQuestion(newScope));
    setSelectedOption(null);
    setIsAnswered(false);
  }, []);

  const handleSelect = (idx: number) => {
    if (isAnswered) return;
    setSelectedOption(idx);
    setIsAnswered(true);
    setAnsweredCount((prev) => prev + 1);
    if (idx === currentItem.correctIndex) {
      setScore((prev) => prev + 1);
      setStreak((prev) => {
        const next = prev + 1;
        if (next % 5 === 0) playCompletionChime();
        return next;
      });
    } else {
      setStreak(0);
    }
  };

  const handleNext = () => {
    setCurrentItem(generateQuranAyahQuestion(scope));
    setQuestionNum((prev) => prev + 1);
    setSelectedOption(null);
    setIsAnswered(false);
  };

  const handleRestart = () => {
    setQuestionNum(1);
    setScore(0);
    setAnsweredCount(0);
    setStreak(0);
    setSelectedOption(null);
    setIsAnswered(false);
    setCurrentItem(generateQuranAyahQuestion(scope));
  };

  return (
    <div className="space-y-5 pb-28 max-w-xl mx-auto">
      {/* Top Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900 text-white p-6 shadow-xl relative overflow-hidden text-center">
        <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
        <div className="relative z-10 space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] bg-amber-400/20 text-amber-300 border border-amber-300/30 px-3 py-0.5 rounded-full font-bold">
            <InfinityIcon className="w-3.5 h-3.5" />
            <span>اختبار حفظ متجدد في ١١٤ سورة</span>
          </div>
          <h2 className="text-2xl font-bold font-cairo">
            اختبار حفظ القرآن الكريم
          </h2>
          <p className="text-xs text-emerald-100/90">
            «تَعَاهَدُوا هَذَا الْقُرْآنَ، فَوَالَّذِي نَفْسِي بِيَدِهِ لَهُوَ أَشَدُّ تَفَلُّتًا مِنَ الإِبِلِ فِي عُقُلِهَا»
          </p>
        </div>
      </div>

      {/* Scope Filter Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-3 border border-slate-100 dark:border-slate-800 shadow-sm space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-emerald-600" />
            <span>نطاق اختبار الحفظ:</span>
          </span>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-emerald-600 dark:text-emerald-400">
              {toArabicDigits(score)} / {toArabicDigits(answeredCount)}
            </span>
            <span className="text-amber-600 dark:text-amber-400 font-bold inline-flex items-center gap-0.5">
              <Flame className="w-3.5 h-3.5" />
              {toArabicDigits(streak)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'all' as const, label: 'كامل المصحف' },
            { id: 'juz_amma' as const, label: 'جزء عمّ (٧٨-١١٤)' },
            { id: 'juz_tabarak' as const, label: 'جزء تبارك (٦٧-٧٧)' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => handleScopeChange(item.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                scope === item.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              {item.label}
            </button>
          ))}

          <select
            value={typeof scope === 'number' ? scope : ''}
            onChange={(e) => {
              const val = e.target.value;
              handleScopeChange(val ? Number(val) : 'all');
            }}
            className="w-full sm:w-auto max-w-full min-w-0 text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 focus:outline-none"
          >
            <option value="">اختر سورة محددة...</option>
            {QURAN_SURAHS.filter((s) => s.ayahs.length >= 2).map((s) => (
              <option key={s.number} value={s.number}>
                {toArabicDigits(s.number)}. سورة {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Question Card */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 border border-slate-100 dark:border-slate-800 shadow-sm space-y-5">
        <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-slate-500">
          <span className="font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1 rounded-full">
            سورة {currentItem.surahName} · الجزء {toArabicDigits(currentItem.juz)} · ص {toArabicDigits(currentItem.page)}
          </span>
          <span className="font-bold">
            الموضع {toArabicDigits(questionNum)} ∞
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 text-center">
          <span className="text-xs text-slate-500 block mb-1 font-medium">
            الآية المرجعية (رقم {toArabicDigits(currentItem.promptAyahNumber)}):
          </span>
          <p className="font-quran text-xl sm:text-2xl text-emerald-950 dark:text-emerald-100 leading-loose">
            «{currentItem.promptAyah}»
          </p>
        </div>

        <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
          {currentItem.question}
        </h3>

        <div className="space-y-2.5">
          {currentItem.options.map((opt, idx) => {
            let style =
              'bg-slate-50/50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-emerald-300';
            if (isAnswered) {
              if (idx === currentItem.correctIndex) {
                style =
                  'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-bold';
              } else if (selectedOption === idx) {
                style =
                  'bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-900 dark:text-rose-200 font-bold';
              } else {
                style = 'opacity-60 border-slate-100 dark:border-slate-800';
              }
            }

            return (
              <button
                key={idx}
                onClick={() => handleSelect(idx)}
                disabled={isAnswered}
                className={`w-full p-4 rounded-2xl border text-right text-xs sm:text-sm font-quran transition-all flex items-center justify-between gap-2 ${style}`}
              >
                <span className="min-w-0 flex-1 break-words text-base sm:text-lg leading-loose">«{opt}»</span>
                {isAnswered && idx === currentItem.correctIndex && (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                )}
                {isAnswered &&
                  selectedOption === idx &&
                  idx !== currentItem.correctIndex && (
                    <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2">
          {isAnswered && (
            <button
              onClick={handleNext}
              className="flex-1 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2"
            >
              <span>الموضع التالي ∞</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={handleRestart}
            title="بدء جلسة جديدة"
            className="px-4 py-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 hover:bg-slate-200 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>جديد</span>
          </button>
        </div>
      </div>
    </div>
  );
};
