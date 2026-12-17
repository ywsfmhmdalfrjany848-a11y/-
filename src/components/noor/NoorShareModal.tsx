import React, { useEffect, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Share2,
  Sparkles,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';
import { NoorYouTubeVideo } from '../../data/noorYouTubeData';
import {
  buildNoorDeepLinkUrl,
  buildNoorShareMessage,
  getOrCreateNoorInviteCode,
  loadLocalNoorSharesCount,
  NOOR_INVITE_REWARD_HASANAT,
  registerNoorShareAction,
  syncMyReferralRewards,
} from '../../utils/noorDeepLink';
import { loadJannahState, YALLA_SALLI_JANNAH_EVENT } from '../../utils/jannahStorage';
import { toArabicDigits } from '../../utils/prayerTimes';

interface NoorShareModalProps {
  video: NoorYouTubeVideo | null;
  isOpen: boolean;
  onClose: () => void;
  onPreviewDeepLink?: (videoId: string, refCode: string) => void;
}

export const NoorShareModal: React.FC<NoorShareModalProps> = ({
  video,
  isOpen,
  onClose,
  onPreviewDeepLink,
}) => {
  const [copied, setCopied] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [sharesCount, setSharesCount] = useState(loadLocalNoorSharesCount);
  const [invitedCount, setInvitedCount] = useState(() => loadJannahState().friendInvitesCount || 0);
  const [newlyCreditedMsg, setNewlyCreditedMsg] = useState<string | null>(null);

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
    if (!isOpen) return;
    setCopied(false);
    setSharesCount(loadLocalNoorSharesCount());
    setInvitedCount(loadJannahState().friendInvitesCount || 0);

    const handleJannahUpdate = () => {
      setInvitedCount(loadJannahState().friendInvitesCount || 0);
    };
    window.addEventListener(YALLA_SALLI_JANNAH_EVENT, handleJannahUpdate);

    void syncMyReferralRewards().then((res) => {
      setInvitedCount(res.totalInvited);
      if (res.newlyAwardedCount > 0) {
        setNewlyCreditedMsg(
          `دعيت صاحبك! تم إضافة +${toArabicDigits(res.newlyAwardedHasanat)} حسنة في ابني جنتك 🌿`
        );
      }
    });

    return () => {
      window.removeEventListener(YALLA_SALLI_JANNAH_EVENT, handleJannahUpdate);
    };
  }, [isOpen]);

  if (!isOpen || !video) return null;

  const inviteCode = getOrCreateNoorInviteCode();
  const deepLinkUrl = buildNoorDeepLinkUrl(video.id, inviteCode);
  const shareMessage = buildNoorShareMessage(video.id, inviteCode);
  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(shareMessage)}`;

  const recordShare = () => {
    void registerNoorShareAction(video).then(() => {
      setSharesCount(loadLocalNoorSharesCount());
    });
    setSharesCount(loadLocalNoorSharesCount() + 1);
  };

  const handleCopyMessage = async () => {
    recordShare();
    try {
      await navigator.clipboard.writeText(shareMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = shareMessage;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      } catch {
        // ignore
      }
      ta.remove();
    }
  };

  const handleNativeShare = async () => {
    recordShare();
    if (Capacitor.isNativePlatform()) {
      try {
        await Share.share({
          title: `نور · يلا صلي — ${video.title}`,
          text: shareMessage,
          url: deepLinkUrl,
          dialogTitle: 'مشاركة الفيديو عبر يلا صلي',
        });
        return;
      } catch {
        // User cancelled or native share failed -> copy fallback
      }
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `نور · يلا صلي — ${video.title}`,
          text: shareMessage,
          url: deepLinkUrl,
        });
        return;
      } catch {
        // User cancelled or browser blocked Web Share -> copy fallback
      }
    }
    await handleCopyMessage();
  };

  const earnedHasanat = invitedCount * NOOR_INVITE_REWARD_HASANAT;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-neutral-950 text-white rounded-t-3xl sm:rounded-3xl border border-amber-400/40 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col font-cairo"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-white/25 rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 text-slate-950 flex items-center justify-center shadow">
              <Share2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">مشاركة الفيديو برابط يلا صلي</h3>
              <p className="text-[11px] text-amber-300 font-bold">
                يفتح التطبيق مباشرة أو صفحة التحميل
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 space-y-3.5">
          {/* Offline indicator (Sharing works completely offline) */}
          {!isOnline && (
            <div className="p-2.5 rounded-2xl bg-emerald-950/70 border border-emerald-500/40 flex items-start gap-2 text-xs text-emerald-100">
              <WifiOff className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <span>
                بدون نت حالياً: يمكنك إرسال أو نسخ الرابط الآن، وعندما يفتح صاحبك الرابط سيجد الفيديو مباشرة.
              </span>
            </div>
          )}

          {/* Newly credited celebration */}
          {newlyCreditedMsg && (
            <div className="p-3 rounded-2xl bg-emerald-600/30 border border-emerald-400 text-xs font-extrabold text-emerald-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              <span>{newlyCreditedMsg}</span>
            </div>
          )}

          {/* Referral Hasanat Counter Card */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-amber-500/15 via-emerald-950/60 to-black border border-amber-400/40 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-amber-300" />
                <span className="text-xs font-black text-amber-200">
                  عداد دعوة الأصدقاء (ابني جنتك)
                </span>
              </div>
              {invitedCount > 0 && (
                <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-extrabold">
                  دعيت صاحبك ✓
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-black/50 border border-white/10 p-2">
                <div className="text-base font-black text-amber-300 tabular-nums">
                  {toArabicDigits(invitedCount)}
                </div>
                <div className="text-[10px] text-white/75">صديق حمّل</div>
              </div>
              <div className="rounded-xl bg-black/50 border border-white/10 p-2">
                <div className="text-base font-black text-emerald-400 tabular-nums">
                  +{toArabicDigits(earnedHasanat)}
                </div>
                <div className="text-[10px] text-white/75">حسنة في جنتك</div>
              </div>
              <div className="rounded-xl bg-black/50 border border-white/10 p-2">
                <div className="text-base font-black text-white tabular-nums">
                  {toArabicDigits(sharesCount)}
                </div>
                <div className="text-[10px] text-white/75">مشاركة</div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-white/80">
              <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>كل صديق ينزل التطبيق من رابطك يضيف ٢٠٠ حسنة ويكتب لك «دعيت صاحبك».</span>
            </div>
          </div>

          {/* Exact Share Message Preview */}
          <div className="p-3 rounded-2xl bg-white/5 border border-white/15 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-amber-300 font-bold">
              <span className="flex items-center gap-1">
                <Link2 className="w-3.5 h-3.5" />
                <span>رسالة المشاركة الجاهزة</span>
              </span>
              <span className="text-white/60">App Link / Dynamic Link</span>
            </div>
            <pre
              dir="rtl"
              className="text-xs text-white/95 whitespace-pre-wrap font-cairo leading-relaxed bg-black/60 rounded-xl p-2.5 border border-white/10 select-all"
            >
              {shareMessage}
            </pre>
          </div>

          {/* Primary Offline-Ready Share Actions */}
          <div className="grid grid-cols-2 gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={recordShare}
              className="py-3 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-lg transition-transform active:scale-95"
            >
              <Share2 className="w-4 h-4" />
              <span>إرسال على واتساب</span>
            </a>

            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="py-3 px-3 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 shadow-lg transition-transform active:scale-95"
            >
              <Share2 className="w-4 h-4" />
              <span>مشاركة سريعة</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void handleCopyMessage()}
              className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-300">تم النسخ!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>نسخ الرسالة والرابط</span>
                </>
              )}
            </button>

            {onPreviewDeepLink && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onPreviewDeepLink(video.id, inviteCode);
                }}
                className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-amber-400/35 text-amber-200 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-4 h-4" />
                <span>معاينة صفحة الرابط</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
