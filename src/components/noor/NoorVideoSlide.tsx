import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  ExternalLink,
  Heart,
  Loader2,
  MessageCircle,
  Share2,
  SkipForward,
  Youtube,
} from 'lucide-react';
import { NOOR_SHEIKHS, NoorYouTubeVideo } from '../../data/noorYouTubeData';
import { toArabicDigits } from '../../utils/prayerTimes';

interface NoorVideoSlideProps {
  video: NoorYouTubeVideo;
  isActive: boolean;
  shouldMount: boolean;
  autoAdvance: boolean;
  isLiked: boolean;
  likesCount: number;
  commentsCount: number;
  isFavorite: boolean;
  onToggleLike: (videoId: string) => void;
  onOpenComments: (video: NoorYouTubeVideo) => void;
  onToggleFavorite: (video: NoorYouTubeVideo) => void;
  onShareVideo: (video: NoorYouTubeVideo) => void;
  onVideoEnded: () => void;
  onVideoUnavailable: (videoId: string) => void;
}

export const NoorVideoSlide: React.FC<NoorVideoSlideProps> = ({
  video,
  isActive,
  shouldMount,
  autoAdvance,
  isLiked,
  likesCount,
  commentsCount,
  isFavorite,
  onToggleLike,
  onOpenComments,
  onToggleFavorite,
  onShareVideo,
  onVideoEnded,
  onVideoUnavailable,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const widgetChannelIdRef = useRef<string>(
    `noor_${video.id}_${Math.random().toString(36).slice(2, 8)}`
  );
  const advancedForCurrentActiveRef = useRef<boolean>(false);
  const ytHandshakeAckRef = useRef<boolean>(false);
  const playerStateRef = useRef<number>(-1);

  const onEndedRef = useRef(onVideoEnded);
  const onUnavailableRef = useRef(onVideoUnavailable);
  const autoAdvanceRef = useRef(autoAdvance);
  onEndedRef.current = onVideoEnded;
  onUnavailableRef.current = onVideoUnavailable;
  autoAdvanceRef.current = autoAdvance;

  const [isReady, setIsReady] = useState<boolean>(false);
  const [embedBlocked, setEmbedBlocked] = useState<boolean>(false);

  const postYtCommand = useCallback((func: string, args: unknown[] = []) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({
          event: 'command',
          func,
          args,
          id: widgetChannelIdRef.current,
          channel: 'widget',
        }),
        '*'
      );
    } catch {
      // ignore
    }
  }, []);

  const sendYtListeningHandshake = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({
          event: 'listening',
          id: widgetChannelIdRef.current,
          channel: 'widget',
        }),
        '*'
      );
    } catch {
      // ignore
    }
  }, []);

  const triggerAutoNextOnce = useCallback(() => {
    if (!autoAdvanceRef.current || advancedForCurrentActiveRef.current) return;
    advancedForCurrentActiveRef.current = true;
    onEndedRef.current();
  }, []);

  useEffect(() => {
    setEmbedBlocked(false);
    setIsReady(false);
    advancedForCurrentActiveRef.current = false;
    ytHandshakeAckRef.current = false;
    playerStateRef.current = -1;
  }, [video.id, isActive]);

  // Listen to official YouTube iframe postMessage events (zero DOM mutation)
  useEffect(() => {
    if (!shouldMount || !isActive || embedBlocked) return;

    let cancelled = false;

    const handleMessage = (event: MessageEvent) => {
      if (cancelled) return;
      if (typeof event.origin !== 'string' || !event.origin.includes('youtube.com')) {
        return;
      }

      // Only handle messages originating from this slide's iframe when source matches
      if (iframeRef.current?.contentWindow && event.source !== iframeRef.current.contentWindow) {
        return;
      }

      let data: Record<string, unknown> | null = null;
      try {
        data =
          typeof event.data === 'string'
            ? (JSON.parse(event.data) as Record<string, unknown>)
            : (event.data as Record<string, unknown>);
      } catch {
        return;
      }
      if (!data || typeof data !== 'object') return;

      const evtName = data.event;
      if (evtName === 'onReady' || evtName === 'initialDelivery') {
        ytHandshakeAckRef.current = true;
        setIsReady(true);
        postYtCommand('addEventListener', ['onStateChange']);
        postYtCommand('addEventListener', ['onError']);
        postYtCommand('unMute');
        postYtCommand('setVolume', [100]);
        postYtCommand('playVideo');
      }

      if (evtName === 'onError') {
        setEmbedBlocked(true);
        window.setTimeout(() => {
          if (!cancelled) {
            onUnavailableRef.current(video.id);
          }
        }, 1400);
        return;
      }

      if (evtName === 'onStateChange' && typeof data.info === 'number') {
        playerStateRef.current = data.info;
        if (data.info === 1) {
          setIsReady(true);
        } else if (data.info === 0) {
          triggerAutoNextOnce();
        }
      }

      if (evtName === 'infoDelivery' && data.info && typeof data.info === 'object') {
        ytHandshakeAckRef.current = true;
        const info = data.info as {
          playerState?: number;
          currentTime?: number;
          duration?: number;
          muted?: boolean;
        };

        if (info.muted === true) {
          postYtCommand('unMute');
          postYtCommand('setVolume', [100]);
        }

        if (typeof info.playerState === 'number') {
          playerStateRef.current = info.playerState;
          if (info.playerState === 1) {
            setIsReady(true);
          } else if (info.playerState === 0) {
            triggerAutoNextOnce();
            return;
          }
        }

        if (
          typeof info.duration === 'number' &&
          typeof info.currentTime === 'number' &&
          info.duration > 2 &&
          info.currentTime >= info.duration - 0.35 &&
          playerStateRef.current === 1
        ) {
          triggerAutoNextOnce();
        }
      }
    };

    window.addEventListener('message', handleMessage);

    // Retry YouTube widget listening handshake briefly until acknowledged
    let attempts = 0;
    const handshakeTimer = window.setInterval(() => {
      if (cancelled || ytHandshakeAckRef.current || attempts >= 10) {
        window.clearInterval(handshakeTimer);
        return;
      }
      attempts += 1;
      sendYtListeningHandshake();
    }, 350);

    // Ensure unmuted autoplay starts cleanly
    const autoplayGuardTimer = window.setTimeout(() => {
      if (cancelled) return;
      if (playerStateRef.current !== 1 && playerStateRef.current !== 3) {
        postYtCommand('unMute');
        postYtCommand('setVolume', [100]);
        postYtCommand('playVideo');
        setIsReady(true);
      }
    }, 1100);

    return () => {
      cancelled = true;
      window.removeEventListener('message', handleMessage);
      window.clearInterval(handshakeTimer);
      window.clearTimeout(autoplayGuardTimer);
    };
  }, [
    shouldMount,
    isActive,
    embedBlocked,
    video.id,
    postYtCommand,
    sendYtListeningHandshake,
    triggerAutoNextOnce,
  ]);

  const sheikhAvatar =
    NOOR_SHEIKHS.find((s) => s.id === video.sheikhId)?.avatarUrl ||
    NOOR_SHEIKHS[0].avatarUrl;

  const thumbnailUrl = `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`;

  const embedOrigin =
    typeof window !== 'undefined' ? `&origin=${encodeURIComponent(window.location.origin)}` : '';
  const embedSrc = `https://www.youtube.com/embed/${video.id}?autoplay=1&mute=0&playsinline=1&rel=0&modestbranding=1&enablejsapi=1&widgetid=1${embedOrigin}`;

  return (
    <div className="relative w-full h-[100dvh] bg-black text-white overflow-hidden flex items-center justify-center snap-start shrink-0">
      {/* Full-Screen TikTok Video Canvas */}
      <div
        className={`relative bg-black overflow-hidden flex items-center justify-center ${
          video.isShort
            ? 'w-full h-full sm:w-auto sm:h-full sm:aspect-[9/16] sm:max-w-[520px]'
            : 'w-full max-w-4xl aspect-video sm:rounded-2xl'
        }`}
      >
        {embedBlocked ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-neutral-950">
            <AlertCircle className="w-11 h-11 text-amber-400" />
            <p className="text-base font-extrabold text-white">
              الفيديو ده مش متاح، شوف غيره
            </p>
            <button
              type="button"
              onClick={() => onVideoEnded()}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5"
            >
              <SkipForward className="w-4 h-4" />
              <span>الفيديو التالي</span>
            </button>
          </div>
        ) : !isActive || !shouldMount ? (
          <div className="relative w-full h-full">
            <img
              src={thumbnailUrl}
              alt={video.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-75"
            />
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
              <div className="w-14 h-14 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                <Youtube className="w-7 h-7 text-white" />
              </div>
            </div>
          </div>
        ) : (
          <div className="relative w-full h-full">
            <iframe
              key={video.id}
              ref={iframeRef}
              src={embedSrc}
              title={video.title}
              onLoad={() => {
                sendYtListeningHandshake();
                postYtCommand('unMute');
                postYtCommand('setVolume', [100]);
                postYtCommand('playVideo');
                setIsReady(true);
              }}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full border-0"
            />
            {!isReady && (
              <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center gap-2 pointer-events-none">
                <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
                <span className="text-xs font-bold text-white/85">
                  جارٍ تشغيل الفيديو...
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Gradient Scrim for Crisp Typography Over Video */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/95 via-black/55 to-transparent pointer-events-none z-10"
      />

      {/* TikTok Vertical Action Rail (Left side for RTL) */}
      <div className="absolute left-3 bottom-6 sm:bottom-8 z-20 flex flex-col items-center gap-3.5 pointer-events-auto">
        {/* Like Button + Counter */}
        <button
          type="button"
          onClick={() => onToggleLike(video.id)}
          aria-label="إعجاب"
          className="flex flex-col items-center gap-1 group"
        >
          <div
            className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md border transition-all active:scale-90 ${
              isLiked
                ? 'bg-rose-600/90 border-rose-400 text-white shadow-lg shadow-rose-950/60'
                : 'bg-black/50 border-white/25 text-white hover:bg-black/70'
            }`}
          >
            <Heart className={`w-5 h-5 ${isLiked ? 'fill-current' : ''}`} />
          </div>
          <span className="text-[11px] font-extrabold text-white drop-shadow tabular-nums">
            {likesCount > 0 ? toArabicDigits(likesCount) : 'إعجاب'}
          </span>
        </button>

        {/* Comment Button + Counter */}
        <button
          type="button"
          onClick={() => onOpenComments(video)}
          aria-label="التعليقات"
          className="flex flex-col items-center gap-1 group"
        >
          <div className="w-11 h-11 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-md border border-white/25 text-white flex items-center justify-center transition-all active:scale-90">
            <MessageCircle className="w-5 h-5" />
          </div>
          <span className="text-[11px] font-extrabold text-white drop-shadow tabular-nums">
            {commentsCount > 0 ? toArabicDigits(commentsCount) : 'تعليق'}
          </span>
        </button>

        {/* Deep Link Share Button */}
        <button
          type="button"
          onClick={() => onShareVideo(video)}
          aria-label="مشاركة الفيديو"
          className="flex flex-col items-center gap-1 group"
        >
          <div className="w-11 h-11 rounded-full bg-emerald-600/85 hover:bg-emerald-500 backdrop-blur-md border border-emerald-400/50 text-white flex items-center justify-center transition-all active:scale-90 shadow-md">
            <Share2 className="w-5 h-5" />
          </div>
          <span className="text-[11px] font-extrabold text-white drop-shadow">
            مشاركة
          </span>
        </button>

        {/* Save to Favorites */}
        <button
          type="button"
          onClick={() => onToggleFavorite(video)}
          aria-label={isFavorite ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
          className="flex flex-col items-center gap-1 group"
        >
          <div
            className={`w-11 h-11 rounded-full flex items-center justify-center backdrop-blur-md border transition-all active:scale-90 ${
              isFavorite
                ? 'bg-amber-500/90 border-amber-300 text-black'
                : 'bg-black/50 border-white/25 text-white hover:bg-black/70'
            }`}
          >
            <Bookmark className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`} />
          </div>
          <span className="text-[11px] font-extrabold text-white drop-shadow">
            {isFavorite ? 'محفوظ' : 'حفظ'}
          </span>
        </button>
      </div>

      {/* Bottom-Right Sheikh Name + Small "افتح في يوتيوب" Beside Name + Video Info */}
      <div className="absolute bottom-5 sm:bottom-7 right-3.5 left-20 z-20 text-right pointer-events-none space-y-1.5">
        <div className="flex items-center gap-2 flex-wrap pointer-events-auto">
          <img
            src={sheikhAvatar}
            alt={video.sheikhName}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-full object-cover border border-white/45 shrink-0 bg-neutral-900"
          />
          <h3 className="text-sm sm:text-base font-black text-white drop-shadow">
            {video.sheikhName}
          </h3>
          <a
            href={video.channelUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10px] sm:text-[11px] font-extrabold shadow-md transition-transform active:scale-95 shrink-0"
          >
            <Youtube className="w-3.5 h-3.5 shrink-0" />
            <span>افتح في يوتيوب</span>
            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
          </a>
        </div>

        <p className="text-xs sm:text-sm text-white/90 line-clamp-2 leading-relaxed drop-shadow pr-0.5">
          {video.channelTitle} · {video.title}
        </p>
      </div>
    </div>
  );
};
