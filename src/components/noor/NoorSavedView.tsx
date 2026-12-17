import React from 'react';
import { ArrowRight, ExternalLink, Heart, Play, Share2, Trash2, Youtube } from 'lucide-react';
import { NoorYouTubeVideo } from '../../data/noorYouTubeData';
import { toArabicDigits } from '../../utils/prayerTimes';

interface NoorSavedViewProps {
  favoriteVideos: NoorYouTubeVideo[];
  onPlayVideo: (videoId: string) => void;
  onRemoveFavorite: (videoId: string) => void;
  onBackToFeed: () => void;
}

export const NoorSavedView: React.FC<NoorSavedViewProps> = ({
  favoriteVideos,
  onPlayVideo,
  onRemoveFavorite,
  onBackToFeed,
}) => {
  return (
    <div className="min-h-screen bg-black text-white p-4 pb-24 space-y-5 font-cairo" dir="rtl">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/15 pb-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onBackToFeed}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
            <div>
              <h2 className="text-lg font-extrabold text-white flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-rose-500 fill-current" />
                <span>المفضلة — نور</span>
              </h2>
              <p className="text-[11px] text-white/70">
                {toArabicDigits(favoriteVideos.length)} فيديو محفوظ
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onBackToFeed}
            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
          >
            العودة لنور
          </button>
        </div>

        {favoriteVideos.length === 0 ? (
          <div className="rounded-3xl bg-neutral-900 border border-white/10 p-8 text-center space-y-3">
            <Heart className="w-10 h-10 text-rose-500/70 mx-auto" />
            <h3 className="text-base font-extrabold text-white">لا توجد مقاطع في المفضلة بعد</h3>
            <p className="text-xs text-white/70">
              اضغط على زر القلب بجانب أي فيديو في قسم «نور» لحفظه هنا والرجوع إليه بسهولة.
            </p>
            <button
              type="button"
              onClick={onBackToFeed}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold"
            >
              شاهد فيديوهات نور الآن
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {favoriteVideos.map((video) => {
              const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(
                `${video.title} - ${video.sheikhName}\nhttps://www.youtube.com/watch?v=${video.id}`
              )}`;
              return (
                <div
                  key={video.id}
                  className="rounded-2xl bg-neutral-900 border border-white/15 overflow-hidden flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => onPlayVideo(video.id)}
                    className="relative aspect-video w-full bg-neutral-950 group overflow-hidden"
                  >
                    <img
                      src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`}
                      alt={video.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform"
                    />
                    <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                      <div className="w-12 h-12 rounded-full bg-white/90 text-black flex items-center justify-center shadow-lg">
                        <Play className="w-5 h-5 fill-current" />
                      </div>
                    </div>
                  </button>

                  <div className="p-3 space-y-2">
                    <div>
                      <h4 className="text-sm font-extrabold text-white truncate">
                        {video.sheikhName}
                      </h4>
                      <p className="text-[11px] text-white/70 truncate">
                        {video.channelTitle} · {video.title}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <a
                        href={video.channelUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-1.5 px-2.5 rounded-xl bg-red-600 text-white text-[11px] font-bold flex items-center justify-center gap-1"
                      >
                        <Youtube className="w-3.5 h-3.5" />
                        <span>القناة على يوتيوب</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>

                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-xl bg-emerald-600 text-white"
                        title="مشاركة على واتساب"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </a>

                      <button
                        type="button"
                        onClick={() => onRemoveFavorite(video.id)}
                        className="p-2 rounded-xl bg-white/10 text-rose-400 hover:bg-rose-600 hover:text-white"
                        title="حذف من المفضلة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
