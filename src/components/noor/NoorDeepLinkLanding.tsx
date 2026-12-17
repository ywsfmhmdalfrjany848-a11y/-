import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Play,
  Share2,
  Smartphone,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import officialAppIcon from '../../assets/images/official_app_icon.jpg';
import { NoorYouTubeVideo } from '../../data/noorYouTubeData';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import {
  buildAndroidIntentUrl,
  buildGooglePlayInstallUrl,
  claimFriendReferralBestEffort,
  deferNoorDeepLink,
  enableGuestNoorAccess,
  getLocalNoorVideoFallback,
  resolveNoorVideoDetails,
} from '../../utils/noorDeepLink';
import { NoorShareModal } from './NoorShareModal';

interface NoorDeepLinkLandingProps {
  videoId: string;
  refCode?: string | null;
  onOpenInApp: (videoId: string, refCode?: string | null) => void;
}

export const NoorDeepLinkLanding: React.FC<NoorDeepLinkLandingProps> = ({
  videoId,
  refCode,
  onOpenInApp,
}) => {
  const [video, setVideo] = useState<NoorYouTubeVideo>(() => getLocalNoorVideoFallback(videoId));
  const [thumbError, setThumbError] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [deferredSaved, setDeferredSaved] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const { isInstallable, install } = usePWAInstall();

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setThumbError(false);
    setVideo(getLocalNoorVideoFallback(videoId));
    void deferNoorDeepLink(videoId, refCode);

    void resolveNoorVideoDetails(videoId).then((resolved) => {
      if (!cancelled) setVideo(resolved);
    });

    return () => {
      cancelled = true;
    };
  }, [videoId, refCode]);

  const playStoreUrl = buildGooglePlayInstallUrl(videoId, refCode);
  const currentFallbackUrl =
    typeof window !== 'undefined' ? window.location.href : `https://yalasally.app/noor/${videoId}`;
  const androidIntentUrl = buildAndroidIntentUrl(videoId, refCode, currentFallbackUrl);
  const thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  const handlePrepareDownload = () => {
    void deferNoorDeepLink(videoId, refCode);
    setDeferredSaved(true);
    if (isInstallable) {
      void install();
    }
  };

  const handleWatchNowInApp = () => {
    enableGuestNoorAccess();
    if (refCode) {
      void claimFriendReferralBestEffort(refCode, videoId);
    }
    onOpenInApp(videoId, refCode);
  };

  return (
    <div
      dir="rtl"
      className="min-h-[100dvh] w-full bg-gradient-to-b from-[#0f172a] via-[#062822] to-black text-white flex flex-col font-cairo"
    >
      {/* Top Bar with Prominent Golden Share Button */}
      <header className="w-full max-w-lg mx-auto px-4 pt-4 pb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <img
            src={officialAppIcon}
            alt="يلا صلي"
            className="w-10 h-10 rounded-xl object-cover border border-amber-400/70 shadow-md"
          />
          <div>
            <h1 className="text-base font-black text-white leading-none">يلا صلي · نور</h1>
            <p className="text-[11px] font-bold text-amber-300 mt-0.5">نور على نور</p>
          </div>
        </div>

        {/* Golden Share Button at Top */}
        <button
          type="button"
          onClick={() => setShareOpen(true)}
          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-lg shadow-amber-500/25 border border-amber-200 transition-transform active:scale-95"
        >
          <Share2 className="w-4 h-4" />
          <span>مشاركة</span>
        </button>
      </header>

      {/* Main Simple Landing Card */}
      <main className="flex-1 w-full max-w-lg mx-auto px-4 py-4 flex flex-col justify-center gap-4">
        {!isOnline && (
          <div className="p-3 rounded-2xl bg-amber-950/70 border border-amber-400/40 flex items-center gap-2 text-xs text-amber-100">
            <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
            <span>أنت غير متصل بالإنترنت الآن — تم حفظ الفيديو ليفتح لك فور الاتصال أو فتح التطبيق.</span>
          </div>
        )}

        <div className="rounded-3xl overflow-hidden bg-white/5 border border-white/15 shadow-2xl">
          {/* Video Cover Image */}
          <div className="relative aspect-video w-full bg-neutral-900 overflow-hidden">
            {!thumbError ? (
              <img
                src={thumbnailUrl}
                alt={video.title}
                referrerPolicy="no-referrer"
                onError={() => setThumbError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-emerald-900 to-slate-900 flex flex-col items-center justify-center gap-2 p-4 text-center">
                <img
                  src={officialAppIcon}
                  alt="نور يلا صلي"
                  className="w-16 h-16 rounded-2xl object-cover border border-amber-400/60"
                />
                <span className="text-xs font-bold text-amber-200">مقطع من قسم نور · يلا صلي</span>
              </div>
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent flex items-center justify-center">
              <button
                type="button"
                onClick={handleWatchNowInApp}
                aria-label="تشغيل الفيديو"
                className="w-16 h-16 rounded-full bg-amber-400/95 hover:bg-amber-300 text-slate-950 flex items-center justify-center shadow-2xl transition-transform hover:scale-105 active:scale-95"
              >
                <Play className="w-7 h-7 fill-current mr-[-2px]" />
              </button>
            </div>
          </div>

          {/* Video Details */}
          <div className="p-4 sm:p-5 space-y-3.5">
            <div>
              <div className="text-xs font-extrabold text-amber-300">{video.sheikhName}</div>
              <h2 className="text-base sm:text-lg font-black text-white leading-snug mt-1">
                {video.title}
              </h2>
              <p className="text-[11px] text-white/65 mt-1">{video.channelTitle}</p>
            </div>

            {refCode && (
              <div className="p-2.5 rounded-2xl bg-emerald-600/20 border border-emerald-400/35 flex items-center gap-2 text-xs text-emerald-100">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                <span>
                  صديقك أرسل لك هذا المقطع! عند تثبيت التطبيق وفتحه سينال ٢٠٠ حسنة في «ابني جنتك».
                </span>
              </div>
            )}

            {deferredSaved && (
              <div className="p-2.5 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center gap-2 text-xs text-amber-100">
                <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />
                <span>تم ربط الفيديو بجهازك — عند فتح التطبيق بعد التحميل سيبدأ هذا الفيديو تلقائياً.</span>
              </div>
            )}

            {/* Primary CTA: Download App (Google Play + Deferred Deep Link) */}
            <a
              href={playStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handlePrepareDownload}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-sm shadow-xl flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              <Download className="w-5 h-5" />
              <span>حمل التطبيق</span>
            </a>

            {/* Open Directly in App / Browser Player without Account */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleWatchNowInApp}
                className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>شاهد الفيديو الآن بدون حساب</span>
              </button>

              <a
                href={androidIntentUrl}
                onClick={() => void deferNoorDeepLink(videoId, refCode)}
                className="w-full py-3 px-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Smartphone className="w-4 h-4 text-amber-300" />
                <span>فتح في تطبيق الأندرويد</span>
              </a>
            </div>
          </div>
        </div>
      </main>

      <NoorShareModal
        video={video}
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
      />
    </div>
  );
};
