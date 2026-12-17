import React, { useState } from 'react';
import { X, Copy, Check, Sparkles, BookHeart } from 'lucide-react';
import { POST_ADHAN_DUAS } from '../data/islamicData';
import { PostAdhanDuaOption } from '../types';

interface PostAdhanDuaModalProps {
  isOpen: boolean;
  prayerName: string;
  selectedDuaId: string;
  onClose: () => void;
  onOpenSettings?: () => void;
}

export const PostAdhanDuaModal: React.FC<PostAdhanDuaModalProps> = ({
  isOpen,
  prayerName,
  selectedDuaId,
  onClose,
  onOpenSettings,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const actualPool = POST_ADHAN_DUAS.filter((d) => d.id !== 'rotating');
  let dua: PostAdhanDuaOption;
  if (selectedDuaId === 'rotating') {
    const idx = new Date().getMinutes() % actualPool.length;
    dua = actualPool[idx];
  } else {
    dua = actualPool.find((d) => d.id === selectedDuaId) || actualPool[0];
  }

  const handleCopy = () => {
    navigator.clipboard?.writeText(dua.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 animate-fadeIn">
      <div className="w-full max-w-md rounded-3xl bg-[#FCF8EE] dark:bg-slate-900 border-2 border-amber-400/60 shadow-2xl overflow-hidden text-right">
        {/* Header */}
        <div className="bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-900 text-white p-5 relative overflow-hidden">
          <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center">
                <BookHeart className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <span className="text-[11px] text-amber-300 font-bold block">
                  أدعية ما بعد الأذان والصلاة
                </span>
                <h3 className="text-base font-bold font-cairo">
                  {prayerName ? `بعد أذان وصلاة ${prayerName}` : 'الدعاء المأثور بعد الأذان'}
                </h3>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Dua Body */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>{dua.title}</span>
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800/80 border border-amber-300/60 dark:border-amber-700/40 shadow-inner">
            <p className="font-quran text-lg sm:text-xl text-slate-900 dark:text-emerald-50 leading-[2.1] text-center">
              {dua.text}
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/50 text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed space-y-1">
            <p>{dua.virtue}</p>
            <span className="text-[11px] text-amber-700 dark:text-amber-400 font-bold block">
              المصدر: {dua.source}
            </span>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={onClose}
              className="flex-1 py-3 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs sm:text-sm shadow-md transition-colors"
            >
              آمين، تقبل الله منا ومنكم
            </button>

            <button
              onClick={handleCopy}
              title="نسخ الدعاء"
              className="p-3 rounded-2xl bg-amber-100 hover:bg-amber-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-amber-800 dark:text-amber-300 transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>

          {onOpenSettings && (
            <button
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="w-full text-center text-[11px] text-slate-500 hover:text-emerald-700 dark:hover:text-emerald-300 underline pt-1"
            >
              تغيير الدعاء المختار من الإعدادات
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
