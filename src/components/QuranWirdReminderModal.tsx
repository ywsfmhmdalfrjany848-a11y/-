import React from 'react';
import { BookOpen, X, ArrowLeft, Bookmark, Sparkles } from 'lucide-react';
import { LastReadInfo } from '../utils/storage';
import { toArabicDigits } from '../utils/prayerTimes';

interface QuranWirdReminderModalProps {
  isOpen: boolean;
  lastRead: LastReadInfo;
  onGoToLastPage: () => void;
  onClose: () => void;
}

export const QuranWirdReminderModal: React.FC<QuranWirdReminderModalProps> = ({
  isOpen,
  lastRead,
  onGoToLastPage,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 animate-fadeIn">
      <div className="w-full max-w-md rounded-3xl bg-[#FCF8EE] dark:bg-slate-900 border-2 border-emerald-500/50 shadow-2xl overflow-hidden text-right">
        <div className="bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-950 text-white p-5 relative overflow-hidden">
          <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-300/50 flex items-center justify-center">
                <BookOpen className="w-6 h-6 text-amber-300" />
              </div>
              <div>
                <span className="text-[11px] text-amber-300 font-bold block">
                  تذكير يومي بكتاب الله
                </span>
                <h3 className="text-lg font-bold font-cairo">
                  حان موعد ورد القرآن الكريم
                </h3>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            «اقْرَءُوا الْقُرْآنَ فَإِنَّهُ يَأْتِي يَوْمَ الْقِيَامَةِ شَفِيعًا لِأَصْحَابِهِ». لا تنسَ وردك اليومي ولو بصفحة واحدة!
          </p>

          <div className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-amber-300/70 dark:border-amber-700/40 shadow-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <Bookmark className="w-5 h-5 fill-current" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  آخر موضع وصلت إليه:
                </span>
                <span className="text-sm font-bold text-emerald-900 dark:text-emerald-200 block truncate">
                  سورة {lastRead.surahName} — صفحة {toArabicDigits(lastRead.pageNumber)}
                </span>
                <span className="text-[11px] text-amber-700 dark:text-amber-400 font-semibold">
                  الآية رقم {toArabicDigits(lastRead.ayahNumber)}
                </span>
              </div>
            </div>
            <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={onGoToLastPage}
              className="flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-700 to-teal-700 hover:from-emerald-800 hover:to-teal-800 text-white font-bold text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 transition-all"
            >
              <span>افتح المصحف على صفحة {toArabicDigits(lastRead.pageNumber)}</span>
              <ArrowLeft className="w-4 h-4" />
            </button>

            <button
              onClick={onClose}
              className="px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-xs hover:bg-slate-200 transition-colors"
            >
              لاحقاً
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
