import React, { useState, useRef, useEffect } from 'react';
import {
  Radio as RadioIcon,
  Play,
  Pause,
  Square,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  AlertCircle,
} from 'lucide-react';
import { RADIO_STATIONS } from '../data/islamicData';
import { RadioStation } from '../types';

export const RadioView: React.FC = () => {
  const [selectedStation, setSelectedStation] = useState<RadioStation>(
    RADIO_STATIONS[0]
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [isMuted, setIsMuted] = useState<boolean>(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (audioRef.current && isPlaying) {
      setStatus('connecting');
      audioRef.current.load();
      audioRef.current
        .play()
        .then(() => {
          setStatus('connected');
          setIsPlaying(true);
        })
        .catch(() => {
          setStatus('error');
          setIsPlaying(false);
        });
    }
  }, [selectedStation]);

  const handlePlayToggle = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
      setStatus('idle');
    } else {
      setStatus('connecting');
      audioRef.current
        .play()
        .then(() => {
          setStatus('connected');
          setIsPlaying(true);
        })
        .catch(() => {
          setStatus('error');
          setIsPlaying(false);
        });
    }
  };

  const handleStop = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setStatus('idle');
  };

  const getStatusBadge = () => {
    switch (status) {
      case 'connected':
        return (
          <span className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-950/70 px-3 py-1 rounded-full border border-emerald-600/40">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>متصل - بث مباشر حي</span>
          </span>
        );
      case 'connecting':
        return (
          <span className="flex items-center gap-1.5 text-xs text-amber-300 bg-amber-950/70 px-3 py-1 rounded-full border border-amber-600/40">
            <Wifi className="w-3.5 h-3.5 animate-pulse" />
            <span>جارٍ الاتصال بالإذاعة...</span>
          </span>
        );
      case 'error':
        return (
          <span className="flex items-center gap-1.5 text-xs text-rose-300 bg-rose-950/70 px-3 py-1 rounded-full border border-rose-600/40">
            <WifiOff className="w-3.5 h-3.5" />
            <span>تعذر الاتصال (تحقق من الإنترنت)</span>
          </span>
        );
      default:
        return (
          <span className="text-xs text-slate-300 bg-slate-800 px-3 py-1 rounded-full">
            جاهز للتشغيل
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 pb-28">
      {/* Hidden Audio */}
      <audio
        ref={audioRef}
        src={selectedStation.url}
        muted={isMuted}
        onWaiting={() => setStatus('connecting')}
        onPlaying={() => setStatus('connected')}
        onError={() => {
          setStatus('error');
          setIsPlaying(false);
        }}
      />

      {/* Main Radio Visual Card */}
      <div className="rounded-3xl bg-gradient-to-br from-teal-900 via-emerald-900 to-slate-950 text-white p-7 text-center shadow-xl relative overflow-hidden">
        <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
        <div className="relative z-10 flex flex-col items-center">
          {/* Radio Icon Container with glowing aura */}
          <div className="relative mb-4">
            <div
              className={`w-24 h-24 rounded-full bg-gradient-to-tr from-emerald-800 to-teal-700 border-2 border-amber-400/40 flex items-center justify-center shadow-2xl transition-all ${
                isPlaying ? 'scale-105 shadow-emerald-500/20' : ''
              }`}
            >
              <RadioIcon className={`w-10 h-10 ${isPlaying ? 'text-amber-300' : 'text-slate-300'}`} />
            </div>
            {isPlaying && (
              <div className="absolute -inset-2 rounded-full border-2 border-emerald-400/40 animate-ping pointer-events-none" />
            )}
          </div>

          <span className="text-xs text-amber-300 font-semibold tracking-wider">
            إذاعة القرآن الكريم
          </span>
          <h2 className="text-2xl font-bold font-cairo mt-1">
            {selectedStation.name}
          </h2>
          <p className="text-xs text-emerald-200/80 max-w-sm mt-1">
            {selectedStation.desc}
          </p>

          <div className="mt-4">{getStatusBadge()}</div>

          {/* Controls Bar */}
          <div className="flex flex-wrap items-center justify-center gap-4 mt-6">
            <button
              onClick={handleStop}
              title="إيقاف تام"
              className="p-3 rounded-full bg-white/10 hover:bg-white/20 text-white/80 transition-colors"
            >
              <Square className="w-5 h-5" />
            </button>

            <button
              onClick={handlePlayToggle}
              className="w-16 h-16 rounded-full bg-gradient-to-tr from-amber-400 to-amber-500 text-slate-950 font-bold flex items-center justify-center shadow-lg shadow-amber-500/30 hover:scale-105 active:scale-95 transition-all"
            >
              {isPlaying ? (
                <Pause className="w-7 h-7 fill-current" />
              ) : (
                <Play className="w-7 h-7 fill-current mr-0.5" />
              )}
            </button>

            <button
              onClick={() => setIsMuted(!isMuted)}
              title={isMuted ? 'إلغاء الكتم' : 'كتم الصوت'}
              className="p-3 rounded-full bg-white/10 hover:bg-white/20 text-white/80 transition-colors"
            >
              {isMuted ? <VolumeX className="w-5 h-5 text-rose-300" /> : <Volume2 className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Online Requirement Note */}
      <div className="flex items-center gap-2 p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/30 text-xs text-amber-800 dark:text-amber-300">
        <AlertCircle className="w-4 h-4 shrink-0" />
        <span>البث الإذاعي المباشر يحتاج إلى اتصال نشط بشبكة الإنترنت.</span>
      </div>

      {/* Available Stations List */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          الإذاعات والقنوات الصوتية المتاحة:
        </h3>

        <div className="space-y-2">
          {RADIO_STATIONS.map((station) => {
            const isSelected = station.id === selectedStation.id;
            return (
              <button
                key={station.id}
                onClick={() => {
                  setSelectedStation(station);
                  setIsPlaying(true);
                }}
                className={`w-full p-4 rounded-2xl border text-right transition-all flex items-center justify-between gap-2 ${
                  isSelected
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 shadow-sm'
                    : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                      isSelected
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <RadioIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4
                      className={`text-sm font-bold truncate ${
                        isSelected
                          ? 'text-emerald-950 dark:text-emerald-100'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {station.name}
                    </h4>
                    <span className="text-xs text-slate-500 dark:text-slate-400 block truncate">
                      {station.desc}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {station.badge}
                  </span>
                  {isSelected && isPlaying && (
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
