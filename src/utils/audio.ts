/**
 * Audio helper for Yalla Salli
 * Provides tactile click feedback via Web Audio API,
 * Takbeer / chime synthesis for prayer notifications,
 * and offline-capable Adhan playback controls.
 */
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import {
  findAnyOfflineAdhanFallback,
  getOfflineAdhanBlobByMuezzinOrUrl,
} from './offlineAudio';
import { stopNativeAdhanAudio } from './nativeAndroidBridge';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

/** Play a gentle wooden/stone bead click for the Tasbeeh */
export function playBeadClick(): void {
  try {
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    // Subtle drop in pitch for a tactile bead snap
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.04);

    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.05);
  } catch {
    // Ignore audio autoplay restrictions gracefully
  }
}

/** Play a soft completion bell when finishing 33 or 100 counts */
export function playCompletionChime(): void {
  try {
    const ctx = getAudioContext();
    const freqs = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6 arpeggio
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startTime = ctx.currentTime + idx * 0.09;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.2, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.45);
    });
  } catch {
    // Ignore
  }
}

/** Harmonious call to prayer Takbeer chime synth */
export function playAdhanChime(): void {
  try {
    const ctx = getAudioContext();
    const notes = [440, 493.88, 554.37, 659.25, 554.37, 440];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startTime = ctx.currentTime + idx * 0.35;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.25, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.6);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.6);
    });
  } catch {
    // Ignore
  }
}

/** Trigger device vibration if available */
export function triggerHaptic(intensity: number | number[] = 20): void {
  if (Capacitor.isNativePlatform()) {
    const duration = Array.isArray(intensity)
      ? Math.min(120, Math.max(15, intensity[0] || 25))
      : Math.min(120, Math.max(12, intensity));
    if (duration >= 30) {
      void Haptics.vibrate({ duration }).catch(() => undefined);
    } else {
      void Haptics.impact({ style: ImpactStyle.Light }).catch(() => undefined);
    }
    return;
  }
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(intensity);
    } catch {
      // Ignore
    }
  }
}

/** Celebratory vibration pattern when completing a round or daily goal */
export function triggerCelebrationHaptic(): void {
  triggerHaptic([35, 40, 45, 40, 80]);
}

export interface AdhanPlaybackState {
  isPlaying: boolean;
  isLoading: boolean;
  prayerKey: string | null;
  prayerLabel: string | null;
  muezzinName: string | null;
  isOffline: boolean;
  error: string | null;
}

export interface PlayAdhanOptions {
  audioUrl?: string;
  fallbackUrl?: string;
  muezzinId?: string;
  prayerKey?: string;
  prayerLabel?: string;
  muezzinName?: string;
  onEnded?: () => void;
  onError?: (err: unknown) => void;
}

const DEFAULT_ADHAN_STATE: AdhanPlaybackState = {
  isPlaying: false,
  isLoading: false,
  prayerKey: null,
  prayerLabel: null,
  muezzinName: null,
  isOffline: false,
  error: null,
};

let currentAdhanState: AdhanPlaybackState = { ...DEFAULT_ADHAN_STATE };
const adhanListeners = new Set<(state: AdhanPlaybackState) => void>();

function updateAdhanState(partial: Partial<AdhanPlaybackState>): void {
  currentAdhanState = { ...currentAdhanState, ...partial };
  adhanListeners.forEach((cb) => {
    try {
      cb(currentAdhanState);
    } catch {
      // Ignore listener errors
    }
  });
}

export function getAdhanPlaybackState(): AdhanPlaybackState {
  return currentAdhanState;
}

export function subscribeAdhanState(
  listener: (state: AdhanPlaybackState) => void
): () => void {
  adhanListeners.add(listener);
  listener(currentAdhanState);
  return () => {
    adhanListeners.delete(listener);
  };
}

let sharedAdhanAudio: HTMLAudioElement | null = null;
let activeAdhanObjectUrl: string | null = null;
let adhanSessionCounter = 0;
let isAudioUnlocked = false;
let unlockListenerRegistered = false;

// Tiny 44-byte valid silent WAV header to unlock the singleton <audio> element on first tap
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

function getSharedAdhanAudio(): HTMLAudioElement {
  if (!sharedAdhanAudio) {
    sharedAdhanAudio = new Audio();
    sharedAdhanAudio.preload = 'auto';
  }
  return sharedAdhanAudio;
}

/**
 * Unlocks AudioContext and the singleton HTMLAudioElement on the user's first interaction
 * so scheduled prayer-time Adhan playback inside timers succeeds without NotAllowedError.
 */
export function unlockAdhanAudioOnFirstInteraction(): void {
  if (typeof window === 'undefined' || unlockListenerRegistered) return;
  unlockListenerRegistered = true;

  const performUnlock = () => {
    if (isAudioUnlocked) return;
    isAudioUnlocked = true;

    try {
      getAudioContext();
    } catch {
      // Ignore
    }

    // Only unlock silently if real Adhan is not already playing/loading
    if (!currentAdhanState.isPlaying && !currentAdhanState.isLoading) {
      try {
        const audio = getSharedAdhanAudio();
        audio.muted = true;
        audio.src = SILENT_WAV_DATA_URI;
        const p = audio.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (!currentAdhanState.isPlaying && !currentAdhanState.isLoading) {
              audio.pause();
              audio.currentTime = 0;
              audio.muted = false;
            }
          }).catch(() => {
            audio.muted = false;
            isAudioUnlocked = false;
          });
        } else {
          audio.muted = false;
        }
      } catch {
        isAudioUnlocked = false;
      }
    }
  };

  window.addEventListener('pointerdown', performUnlock, { passive: true });
  window.addEventListener('touchstart', performUnlock, { passive: true });
  window.addEventListener('click', performUnlock, { passive: true });
  window.addEventListener('keydown', performUnlock, { passive: true });
}

function revokeActiveAdhanObjectUrl(): void {
  if (activeAdhanObjectUrl) {
    try {
      URL.revokeObjectURL(activeAdhanObjectUrl);
    } catch {
      // Ignore
    }
    activeAdhanObjectUrl = null;
  }
}

export function stopAdhan(): void {
  adhanSessionCounter += 1;
  void stopNativeAdhanAudio();
  if (sharedAdhanAudio) {
    try {
      sharedAdhanAudio.onended = null;
      sharedAdhanAudio.onerror = null;
      sharedAdhanAudio.onplaying = null;
      sharedAdhanAudio.oncanplay = null;
      sharedAdhanAudio.pause();
      sharedAdhanAudio.currentTime = 0;
    } catch {
      // Ignore
    }
  }
  revokeActiveAdhanObjectUrl();
  updateAdhanState({ ...DEFAULT_ADHAN_STATE });
}

/**
 * Play full audio of specific Muezzin's Adhan using the unlocked singleton <audio> element.
 * Checks local IndexedDB offline cache first so Adhan works reliably without internet,
 * falling back to online stream or any offline cached Muezzin before synthesized chime.
 */
export function playMuezzinAdhan(
  audioUrlOrOptions?: string | PlayAdhanOptions,
  legacyOnEnded?: () => void,
  legacyOnError?: (err: unknown) => void
): HTMLAudioElement | null {
  const opts: PlayAdhanOptions =
    typeof audioUrlOrOptions === 'string' || audioUrlOrOptions === undefined
      ? {
          audioUrl: audioUrlOrOptions,
          onEnded: legacyOnEnded,
          onError: legacyOnError,
        }
      : audioUrlOrOptions;

  stopAdhan();
  const sessionId = adhanSessionCounter;

  const primaryUrl = opts.audioUrl;
  const fallbackUrl =
    opts.fallbackUrl && opts.fallbackUrl !== primaryUrl ? opts.fallbackUrl : undefined;

  if (!primaryUrl && !opts.muezzinId) {
    playAdhanChime();
    opts.onEnded?.();
    return null;
  }

  const audio = getSharedAdhanAudio();
  audio.muted = false;
  audio.volume = 1;
  // Important: leave crossOrigin unset so 302 redirects (e.g. archive.org) play reliably on mobile & desktop
  audio.removeAttribute('crossorigin');

  updateAdhanState({
    isLoading: true,
    isPlaying: false,
    prayerKey: opts.prayerKey || null,
    prayerLabel: opts.prayerLabel || null,
    muezzinName: opts.muezzinName || null,
    isOffline: false,
    error: null,
  });

  let triedFallback = false;
  let triedOfflineFallback = false;

  const handleComplete = () => {
    if (adhanSessionCounter !== sessionId) return;
    revokeActiveAdhanObjectUrl();
    updateAdhanState({ ...DEFAULT_ADHAN_STATE });
    opts.onEnded?.();
  };

  const handleFatalFailure = (err: unknown, wasBlockedByAutoplay = false) => {
    if (adhanSessionCounter !== sessionId) return;
    revokeActiveAdhanObjectUrl();
    updateAdhanState({
      isLoading: false,
      isPlaying: false,
      isOffline: false,
      error: wasBlockedByAutoplay
        ? 'اضغط على أي مكان لتفعيل صوت الأذان التلقائي'
        : 'تعذر تشغيل صوت المؤذن — يمكنك تنزيله للاستماع بدون إنترنت',
    });
    // Fallback chime only as last resort when real stream & offline cache cannot play
    playAdhanChime();
    opts.onError?.(err);
  };

  const startStream = (url: string, isOfflineLocal: boolean) => {
    if (adhanSessionCounter !== sessionId) return;

    audio.onplaying = () => {
      if (adhanSessionCounter !== sessionId) return;
      isAudioUnlocked = true;
      updateAdhanState({
        isLoading: false,
        isPlaying: true,
        isOffline: isOfflineLocal,
        error: null,
      });
    };

    audio.onended = handleComplete;

    const tryNextSource = async (err: unknown, wasBlockedByAutoplay = false) => {
      if (adhanSessionCounter !== sessionId) return;
      if (wasBlockedByAutoplay) {
        handleFatalFailure(err, true);
        return;
      }
      if (!triedFallback && fallbackUrl) {
        triedFallback = true;
        const offlineFallback = await getOfflineAdhanBlobByMuezzinOrUrl(undefined, fallbackUrl);
        if (adhanSessionCounter !== sessionId) return;
        if (offlineFallback) {
          revokeActiveAdhanObjectUrl();
          activeAdhanObjectUrl = offlineFallback.objectUrl;
          startStream(offlineFallback.objectUrl, true);
          return;
        }
        startStream(fallbackUrl, false);
        return;
      }
      if (!triedOfflineFallback) {
        triedOfflineFallback = true;
        const anyCached = await findAnyOfflineAdhanFallback();
        if (adhanSessionCounter !== sessionId) return;
        if (anyCached) {
          revokeActiveAdhanObjectUrl();
          activeAdhanObjectUrl = anyCached.objectUrl;
          startStream(anyCached.objectUrl, true);
          return;
        }
      }
      handleFatalFailure(err, false);
    };

    audio.onerror = () => {
      void tryNextSource(new Error('Audio element media error'));
    };

    audio.src = url;
    audio.load();

    const playPromise = audio.play();
    if (playPromise !== undefined) {
      playPromise.catch((err: unknown) => {
        if (adhanSessionCounter !== sessionId) return;
        const errName = (err as { name?: string })?.name;
        if (errName === 'AbortError') {
          return;
        }
        if (errName === 'NotAllowedError') {
          void tryNextSource(err, true);
          return;
        }
        void tryNextSource(err, false);
      });
    }
  };

  void (async () => {
    const cached = await getOfflineAdhanBlobByMuezzinOrUrl(opts.muezzinId, primaryUrl);
    if (adhanSessionCounter !== sessionId) return;
    if (cached) {
      activeAdhanObjectUrl = cached.objectUrl;
      startStream(cached.objectUrl, true);
      return;
    }
    if (primaryUrl) {
      startStream(primaryUrl, false);
      return;
    }
    const anyCached = await findAnyOfflineAdhanFallback();
    if (adhanSessionCounter !== sessionId) return;
    if (anyCached) {
      activeAdhanObjectUrl = anyCached.objectUrl;
      startStream(anyCached.objectUrl, true);
      return;
    }
    handleFatalFailure(new Error('No audio source available'));
  })();

  return audio;
}
