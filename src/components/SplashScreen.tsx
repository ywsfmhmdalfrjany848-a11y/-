import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import officialAppIcon from '../assets/images/official_app_icon.jpg';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(onComplete, 350);
          return 100;
        }
        return prev + 5;
      });
    }, 90);

    return () => clearInterval(interval);
  }, [onComplete]);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 1 }}
        exit={{ opacity: 0, scale: 0.98 }}
        transition={{ duration: 0.45 }}
        onClick={onComplete}
        className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-gradient-to-b from-emerald-900 via-emerald-800 to-teal-950 text-white p-6 select-none cursor-pointer overflow-hidden"
      >
        {/* Subtle Islamic Arabesque background geometry */}
        <div className="absolute inset-0 bg-islamic-pattern opacity-25 pointer-events-none" />

        {/* Ambient Top Glow */}
        <div className="absolute top-1/4 -translate-y-1/2 w-80 h-80 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />

        {/* Top spacer */}
        <div className="pt-6 text-center z-10">
          <span className="text-xs font-medium tracking-widest text-emerald-200/80">
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </span>
        </div>

        {/* Main Brand Content */}
        <div className="flex flex-col items-center text-center z-10 px-4 max-w-sm">
          {/* Logo Emblem */}
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="relative mb-6"
          >
            <div className="w-32 h-32 rounded-3xl overflow-hidden shadow-2xl shadow-slate-950/70 ring-4 ring-amber-400/40 bg-[#1d263b]">
              <img
                src={officialAppIcon}
                alt="شعار يلا صلي"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="absolute -inset-1 rounded-3xl border border-amber-300/30 animate-pulse pointer-events-none" />
          </motion.div>

          {/* App Name & Main Title */}
          <motion.h1
            initial={{ y: 15, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="text-4xl font-extrabold tracking-tight text-white mb-2 font-cairo flex items-center gap-2 justify-center"
          >
            <span className="text-amber-400">يلا</span>
            <span>صلي</span>
          </motion.h1>

          {/* Primary Slogan */}
          <motion.p
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.35, duration: 0.5 }}
            className="text-base font-semibold text-emerald-100 mb-1"
          >
            «صلاتك نور حياتك»
          </motion.p>

          {/* Sub Slogan */}
          <motion.p
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.45, duration: 0.5 }}
            className="text-xs text-emerald-200/75 mb-6"
          >
            رفيقك اليومي للقرآن والذكر والطاعة
          </motion.p>

          {/* Welcome Warm Text */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6, duration: 0.5 }}
            className="space-y-1.5"
          >
            <p className="text-sm font-medium text-amber-300">
              أهلًا بك في رحلتك إلى الطاعة ❤️
            </p>
            <p className="text-xs text-emerald-100/70 font-quran">
              «اذكر الله، واطمئن قلبك»
            </p>
          </motion.div>
        </div>

        {/* Bottom Loading Indicator */}
        <div className="w-full max-w-xs pb-6 z-10">
          <div className="w-full bg-emerald-950/60 rounded-full h-1.5 overflow-hidden border border-emerald-700/40 p-0.5">
            <motion.div
              className="h-full bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 rounded-full"
              style={{ width: `${progress}%` }}
              transition={{ ease: 'linear' }}
            />
          </div>
          <div className="flex items-center justify-between mt-2.5 text-[11px] text-emerald-300/70">
            <span>جارٍ تجهيز اليوم المبارك...</span>
            <span className="tabular-nums font-mono">{progress}%</span>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
