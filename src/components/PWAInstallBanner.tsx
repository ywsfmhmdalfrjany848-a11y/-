import React, { useState } from 'react';
import { Download, Smartphone, Share, PlusSquare, X, CheckCircle, Sparkles } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallBanner: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState<boolean>(false);
  const [isDismissed, setIsDismissed] = useState<boolean>(false);

  // If already running inside installed standalone PWA or user dismissed this session
  if (isInstalled || isDismissed) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
    } else if (isIOS) {
      setShowIOSModal(true);
    } else {
      // General instructions modal
      setShowIOSModal(true);
    }
  };

  return (
    <>
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 text-white p-3.5 sm:p-4 shadow-md border border-amber-400/30 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 animate-fade-in">
        {/* Glow & pattern */}
        <div className="absolute -right-8 -top-8 w-24 h-24 bg-amber-400/20 rounded-full blur-xl pointer-events-none" />

        <div className="flex items-center gap-3 relative z-10 min-w-0 flex-1">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl overflow-hidden border-2 border-amber-400/60 shadow-sm shrink-0 bg-emerald-950 flex items-center justify-center">
            <img
              src="/pwa-192x192.png"
              alt="أيقونة تطبيق يلا صلي"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).src = '/pwa-512x512.png';
              }}
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-black text-amber-300 font-cairo">تثبيت التطبيق على الهاتف</span>
              <span className="text-[10px] bg-amber-400/20 text-amber-200 px-1.5 py-0.2 rounded font-semibold border border-amber-300/30 shrink-0">
                مجاناً
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-emerald-100 truncate mt-0.5">
              ثبّت «يلا صلي» الآن على شاشة هاتفك بأيقونته الجميلة
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-1.5 relative z-10 shrink-0 w-full sm:w-auto">
          <button
            onClick={handleInstallClick}
            className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-emerald-950 px-3 py-2 rounded-xl text-xs font-bold shadow-md transition-all active:scale-95 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>تثبيت التطبيق</span>
          </button>

          <button
            onClick={() => setIsDismissed(true)}
            className="p-2 text-emerald-200 hover:text-white hover:bg-emerald-900/50 rounded-lg transition-colors shrink-0"
            title="إخفاء التنبيه"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Guide Modal for iOS Safari / General Browsers */}
      {showIOSModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-emerald-100 dark:border-slate-800 text-right space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg overflow-hidden border border-amber-400">
                  <img src="/pwa-192x192.png" alt="يلا صلي" className="w-full h-full object-cover" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 font-cairo">
                    تثبيت تطبيق «يلا صلي»
                  </h3>
                  <p className="text-[11px] text-amber-600 dark:text-amber-400">على شاشة هاتفك الرئيسية</p>
                </div>
              </div>
              <button
                onClick={() => setShowIOSModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-700 dark:text-slate-300">
              {isIOS ? (
                <>
                  <p className="leading-relaxed text-slate-600 dark:text-slate-400">
                    لتثبيت التطبيق على جهازك الـ iPhone أو iPad:
                  </p>
                  <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800">
                    <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0 text-xs">١</span>
                    <div>
                      <span className="font-bold text-slate-900 dark:text-slate-100 block">اضغط على زر المشاركة</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">زر (Share ⎋) في أسفل شريط متصفح Safari</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800">
                    <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0 text-xs">٢</span>
                    <div>
                      <span className="font-bold text-slate-900 dark:text-slate-100 block">اختر «إضافة إلى الصفحة الرئيسية»</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">(Add to Home Screen ⊞)</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800">
                    <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0 text-xs">٣</span>
                    <div>
                      <span className="font-bold text-slate-900 dark:text-slate-100 block">اضغط على «إضافة» (Add)</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">ستظهر أيقونة التطبيق الكحلية والذهبية مباشرة على هاتفك!</span>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <p className="leading-relaxed text-slate-600 dark:text-slate-400">
                    لتثبيت التطبيق على هاتف Android أو المتصفح:
                  </p>
                  <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800">
                    <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0 text-xs">١</span>
                    <div>
                      <span className="font-bold text-slate-900 dark:text-slate-100 block">اضغط على زر الخيارات (⋮)</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">في الزاوية العليا لمتصفح Chrome أو المتصفح لديك</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800">
                    <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center shrink-0 text-xs">٢</span>
                    <div>
                      <span className="font-bold text-slate-900 dark:text-slate-100 block">اختر «تثبيت التطبيق» أو «الإضافة للشاشة الرئيسية»</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">(Install App / Add to Home Screen)</span>
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              onClick={() => setShowIOSModal(false)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-colors"
            >
              حسناً، فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
};
