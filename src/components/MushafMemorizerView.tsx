import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  Share2,
  Sparkles,
  Star,
  Volume2,
  Square,
  X,
} from 'lucide-react';
import {
  getCompleteQuranSurahs,
  MushafSurah,
  normalizeArabicForSearch,
  QURAN_SURAHS,
} from '../data/quranService';
import { toArabicDigits } from '../utils/prayerTimes';
import { playBeadClick, playCompletionChime, triggerCelebrationHaptic } from '../utils/audio';
import { grantJannahMemorizedAyah } from '../utils/jannahStorage';

// Optional Web Speech API declarations for bonus live preview alongside MediaRecorder
interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  readonly results: {
    readonly length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  readonly error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

function getBestRecorderMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

const MEMORIZER_STORAGE_KEY = 'yalla_salli_memorizer_v1';

interface MemorizerPersistedState {
  currentSurahNumber: number;
  currentAyahIndex: number; // 0-based inside surah
  memorizedBySurah: Record<number, number[]>; // surahNumber -> memorized ayah numbers (1-based)
  micExplained: boolean;
}

function loadMemorizerState(): MemorizerPersistedState {
  const fallback: MemorizerPersistedState = {
    currentSurahNumber: 1,
    currentAyahIndex: 0,
    memorizedBySurah: {},
    micExplained: false,
  };
  try {
    const raw = localStorage.getItem(MEMORIZER_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<MemorizerPersistedState>;
    return {
      currentSurahNumber: Number(parsed.currentSurahNumber) || 1,
      currentAyahIndex: Math.max(0, Number(parsed.currentAyahIndex) || 0),
      memorizedBySurah:
        parsed.memorizedBySurah && typeof parsed.memorizedBySurah === 'object'
          ? parsed.memorizedBySurah
          : {},
      micExplained: Boolean(parsed.micExplained),
    };
  } catch {
    return fallback;
  }
}

function saveMemorizerState(state: MemorizerPersistedState): void {
  try {
    localStorage.setItem(MEMORIZER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota error
  }
}

function cleanQuranWordForMatch(word: string): string {
  return normalizeArabicForSearch(
    word
      .replace(/[\u06D6-\u06ED\u0640\u0670]/g, '') // stop signs, tatweel, superscript alef
      .replace(/ٱ/g, 'ا')
      .replace(/[^\u0621-\u064A]/g, '')
  );
}

// Slight forgiving Levenshtein distance for natural Arabic pronunciation / STT quirks
function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function wordsMatchForgiving(expectedWord: string, spokenWords: string[]): boolean {
  const target = cleanQuranWordForMatch(expectedWord);
  if (!target) return true; // punctuation / waqf symbol only
  if (spokenWords.some((sw) => sw === target)) return true;
  if (target.length >= 3) {
    return spokenWords.some((sw) => {
      if (Math.abs(sw.length - target.length) > 2) return false;
      const maxEdits = target.length >= 5 ? 2 : 1;
      return editDistance(sw, target) <= maxEdits;
    });
  }
  return false;
}

const QUICK_SURAHS = [
  { number: 1, name: 'الفاتحة' },
  { number: 112, name: 'الإخلاص' },
  { number: 113, name: 'الفلق' },
  { number: 114, name: 'الناس' },
  { number: 108, name: 'الكوثر' },
  { number: 103, name: 'العصر' },
  { number: 36, name: 'يس' },
  { number: 18, name: 'الكهف' },
];

export const MushafMemorizerView: React.FC = () => {
  const [surahsList, setSurahsList] = useState<MushafSurah[]>(QURAN_SURAHS);
  const [state, setState] = useState<MemorizerPersistedState>(loadMemorizerState);
  const [mode, setMode] = useState<'memorize' | 'tasmee' | 'review'>('memorize');
  const [isListening, setIsListening] = useState<boolean>(false);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [micLevel, setMicLevel] = useState<number>(0);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [isPlayingUserRecording, setIsPlayingUserRecording] = useState<boolean>(false);
  const [spokenPreview, setSpokenPreview] = useState<string>('');
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'retry';
    text: string;
    wrongWordIndices?: number[];
  } | null>(null);
  const [micPromptOpen, setMicPromptOpen] = useState<boolean>(false);
  const [micErrorNotice, setMicErrorNotice] = useState<string | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
  const [certificateSurahName, setCertificateSurahName] = useState<string | null>(null);
  const [reviewIdx, setReviewIdx] = useState<number>(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const userPlaybackRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const meterFrameRef = useRef<number | null>(null);
  const durationIntervalRef = useRef<number | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const speechTranscriptRef = useRef<string>('');
  const hadVoiceEnergyRef = useRef<boolean>(false);
  const lastVoiceTimestampRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);
  const recordedAudioUrlRef = useRef<string | null>(null);

  // Load full 114 surahs into memory cleanly
  useEffect(() => {
    let active = true;
    void getCompleteQuranSurahs().then((all) => {
      if (active && all.length === 114) {
        setSurahsList(all);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    saveMemorizerState(state);
  }, [state]);

  const cleanupRecordingResources = useCallback(() => {
    if (meterFrameRef.current !== null) {
      window.cancelAnimationFrame(meterFrameRef.current);
      meterFrameRef.current = null;
    }
    if (durationIntervalRef.current !== null) {
      window.clearInterval(durationIntervalRef.current);
      durationIntervalRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      mediaStreamRef.current = null;
    }
    if (audioContextRef.current) {
      try {
        void audioContextRef.current.close();
      } catch {
        // ignore
      }
      audioContextRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setMicLevel(0);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (userPlaybackRef.current) {
        userPlaybackRef.current.pause();
        userPlaybackRef.current = null;
      }
      if (recordedAudioUrlRef.current) {
        URL.revokeObjectURL(recordedAudioUrlRef.current);
        recordedAudioUrlRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      cleanupRecordingResources();
    };
  }, [cleanupRecordingResources]);

  const currentSurah = useMemo(
    () => surahsList.find((s) => s.number === state.currentSurahNumber) || surahsList[0],
    [surahsList, state.currentSurahNumber]
  );

  // Pool of memorized ayahs for Review Mode («وضع المراجعة»)
  const memorizedReviewItems = useMemo(() => {
    const list: { surah: MushafSurah; ayahIndex: number }[] = [];
    Object.entries(state.memorizedBySurah).forEach(([surahNumStr, ayahNums]) => {
      const sNum = Number(surahNumStr);
      const surah = surahsList.find((s) => s.number === sNum);
      if (!surah || !Array.isArray(ayahNums)) return;
      ayahNums.forEach((num) => {
        const idx = surah.ayahs.findIndex((a) => a.numberInSurah === num);
        if (idx >= 0) {
          list.push({ surah, ayahIndex: idx });
        }
      });
    });
    return list;
  }, [state.memorizedBySurah, surahsList]);

  const activeTarget = useMemo(() => {
    if (mode === 'review' && memorizedReviewItems.length > 0) {
      const item = memorizedReviewItems[reviewIdx % memorizedReviewItems.length];
      return {
        surah: item.surah,
        ayahIndex: item.ayahIndex,
        ayah: item.surah.ayahs[item.ayahIndex],
      };
    }
    const safeIdx = Math.min(state.currentAyahIndex, Math.max(0, currentSurah.ayahs.length - 1));
    return {
      surah: currentSurah,
      ayahIndex: safeIdx,
      ayah: currentSurah.ayahs[safeIdx] || currentSurah.ayahs[0],
    };
  }, [mode, memorizedReviewItems, reviewIdx, currentSurah, state.currentAyahIndex]);

  const memorizedInCurrentSurah = state.memorizedBySurah[activeTarget.surah.number] || [];
  const totalAyahsInSurah = activeTarget.surah.ayahs.length;
  const memorizedCount = memorizedInCurrentSurah.length;
  const surahProgressPct =
    totalAyahsInSurah > 0 ? Math.min(100, Math.round((memorizedCount / totalAyahsInSurah) * 100)) : 0;

  const stopSheikhAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setIsPlayingAudio(false);
  }, []);

  const stopUserRecordingPlayback = useCallback(() => {
    if (userPlaybackRef.current) {
      userPlaybackRef.current.pause();
      userPlaybackRef.current.currentTime = 0;
      userPlaybackRef.current = null;
    }
    setIsPlayingUserRecording(false);
  }, []);

  const playSheikhAudio = useCallback(
    (globalNumber: number, surahNumber?: number, numberInSurah?: number) => {
      stopSheikhAudio();
      stopUserRecordingPlayback();
      try {
        const primaryUrl = `https://cdn.islamic.network/quran/audio/128/ar.husary/${globalNumber}.mp3`;
        const pad3 = (n: number) => String(n).padStart(3, '0');
        const fallbackUrl =
          surahNumber && numberInSurah
            ? `https://everyayah.com/data/Husary_128kbps/${pad3(surahNumber)}${pad3(numberInSurah)}.mp3`
            : '';

        const audio = new Audio(primaryUrl);
        let triedFallback = false;
        audioRef.current = audio;
        setIsPlayingAudio(true);
        audio.onended = () => setIsPlayingAudio(false);
        audio.onerror = () => {
          if (!triedFallback && fallbackUrl) {
            triedFallback = true;
            audio.src = fallbackUrl;
            void audio.play().catch(() => setIsPlayingAudio(false));
            return;
          }
          setIsPlayingAudio(false);
          setMicErrorNotice('تأكد من الاتصال بالإنترنت لسماع تلاوة الشيخ محمود خليل الحصري');
          setTimeout(() => setMicErrorNotice(null), 2600);
        };
        void audio.play().catch(() => {
          setIsPlayingAudio(false);
        });
      } catch {
        setIsPlayingAudio(false);
      }
    },
    [stopSheikhAudio, stopUserRecordingPlayback]
  );

  const handleToggleUserRecordingPlayback = () => {
    if (!recordedAudioUrl) return;
    if (isPlayingUserRecording) {
      stopUserRecordingPlayback();
      return;
    }
    stopSheikhAudio();
    try {
      const audio = new Audio(recordedAudioUrl);
      userPlaybackRef.current = audio;
      setIsPlayingUserRecording(true);
      audio.onended = () => setIsPlayingUserRecording(false);
      audio.onerror = () => setIsPlayingUserRecording(false);
      void audio.play().catch(() => setIsPlayingUserRecording(false));
    } catch {
      setIsPlayingUserRecording(false);
    }
  };

  const handleEvaluateRecitation = useCallback(
    (transcript: string) => {
      const targetAyah = activeTarget.ayah;
      const targetSurah = activeTarget.surah;
      if (!targetAyah) return;

      const rawWords = (targetAyah.displayText || targetAyah.text).trim().split(/\s+/);
      const spokenNormalizedWords = transcript
        .trim()
        .split(/\s+/)
        .map((w) => cleanQuranWordForMatch(w))
        .filter(Boolean);

      const wrongIndices: number[] = [];
      let checkableCount = 0;
      let matchedCount = 0;

      rawWords.forEach((word, idx) => {
        const cleaned = cleanQuranWordForMatch(word);
        if (!cleaned) return;
        checkableCount++;
        if (wordsMatchForgiving(word, spokenNormalizedWords)) {
          matchedCount++;
        } else {
          wrongIndices.push(idx);
        }
      });

      const matchRatio = checkableCount > 0 ? matchedCount / checkableCount : 0;
      const isSuccess = matchRatio >= 0.72 || wrongIndices.length === 0;

      if (isSuccess) {
        playCompletionChime();
        triggerCelebrationHaptic();
        grantJannahMemorizedAyah(targetSurah.name, targetAyah.numberInSurah);

        setFeedback({
          kind: 'success',
          text: 'ما شاء الله! صح ١٠٠%',
        });

        setState((prev) => {
          const existingSet = new Set(prev.memorizedBySurah[targetSurah.number] || []);
          existingSet.add(targetAyah.numberInSurah);
          const updatedList = Array.from(existingSet).sort((a, b) => a - b);
          const completedSurahNow = updatedList.length >= targetSurah.ayahs.length;

          if (completedSurahNow) {
            setTimeout(() => {
              setCertificateSurahName(targetSurah.name);
            }, 900);
          }

          return {
            ...prev,
            memorizedBySurah: {
              ...prev.memorizedBySurah,
              [targetSurah.number]: updatedList,
            },
          };
        });

        // Auto-advance cleanly after 1.5s celebration
        setTimeout(() => {
          if (!isMountedRef.current) return;
          setFeedback(null);
          setSpokenPreview('');
          if (mode === 'review') {
            setReviewIdx((r) => r + 1);
          } else {
            setState((prev) => {
              const sObj =
                surahsList.find((s) => s.number === prev.currentSurahNumber) || targetSurah;
              const nextIdx =
                prev.currentAyahIndex + 1 < sObj.ayahs.length ? prev.currentAyahIndex + 1 : 0;
              return { ...prev, currentAyahIndex: nextIdx };
            });
          }
        }, 1500);
      } else {
        playBeadClick();
        setFeedback({
          kind: 'retry',
          text: 'قربت! عيدها تاني',
          wrongWordIndices: wrongIndices,
        });
        // Auto-play Sheikh Mahmoud Khalil Al-Husary for correct pronunciation
        playSheikhAudio(
          targetAyah.globalNumber,
          targetSurah.number,
          targetAyah.numberInSurah
        );
      }
    },
    [activeTarget, mode, playSheikhAudio, surahsList]
  );

  const handleEvaluateRef = useRef(handleEvaluateRecitation);
  handleEvaluateRef.current = handleEvaluateRecitation;

  const stopAndTranscribeRecording = useCallback(() => {
    setIsListening(false);
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        cleanupRecordingResources();
      }
    } else {
      cleanupRecordingResources();
    }
  }, [cleanupRecordingResources]);

  const startVoiceRecording = useCallback(async () => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setMicErrorNotice('متصفحك لا يدعم تسجيل الميكروفون حالياً');
      return;
    }

    stopSheikhAudio();
    stopUserRecordingPlayback();
    setFeedback(null);
    setSpokenPreview('');
    setMicErrorNotice(null);
    setRecordingSeconds(0);
    speechTranscriptRef.current = '';
    hadVoiceEnergyRef.current = false;
    lastVoiceTimestampRef.current = 0;

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch {
      setMicErrorNotice('محتاجين إذن المايك عشان نسمعك وانت بتقرأ قرآن — فعّل الإذن من المتصفح');
      return;
    }

    mediaStreamRef.current = stream;
    audioChunksRef.current = [];

    const mimeType = getBestRecorderMimeType();
    let recorder: MediaRecorder;
    try {
      recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
    } catch {
      recorder = new MediaRecorder(stream);
    }
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        audioChunksRef.current.push(ev.data);
      }
    };

    recorder.onstop = async () => {
      cleanupRecordingResources();
      if (!isMountedRef.current) return;

      const finalMime = recorder.mimeType || mimeType || 'audio/webm';
      const audioBlob = new Blob(audioChunksRef.current, { type: finalMime });

      if (recordedAudioUrlRef.current) {
        URL.revokeObjectURL(recordedAudioUrlRef.current);
      }
      const nextUrl = audioBlob.size > 0 ? URL.createObjectURL(audioBlob) : null;
      recordedAudioUrlRef.current = nextUrl;
      setRecordedAudioUrl(nextUrl);

      const fallbackLocalTranscript = speechTranscriptRef.current.trim();

      if (audioBlob.size < 600 && !fallbackLocalTranscript) {
        setMicErrorNotice('لم يُسجّل صوت واضح — قرّب المايك واضغط للتسجيل ثم اقرأ الآية');
        return;
      }

      setIsAnalyzing(true);
      let finalTranscript = '';

      if (audioBlob.size >= 600 && navigator.onLine) {
        try {
          const ext = finalMime.includes('mp4')
            ? 'm4a'
            : finalMime.includes('ogg')
            ? 'ogg'
            : 'webm';
          const form = new FormData();
          form.append('audio', audioBlob, `recitation.${ext}`);
          const res = await fetch('/api/memorizer/transcribe', {
            method: 'POST',
            body: form,
          });
          if (res.ok) {
            const json = (await res.json()) as { transcript?: string };
            if (json.transcript && json.transcript.trim()) {
              finalTranscript = json.transcript.trim();
            }
          }
        } catch {
          // Fall back cleanly to local SpeechRecognition transcript if available
        }
      }

      if (!finalTranscript && fallbackLocalTranscript) {
        finalTranscript = fallbackLocalTranscript;
      }

      if (!isMountedRef.current) return;
      setIsAnalyzing(false);

      if (!finalTranscript) {
        setMicErrorNotice(
          hadVoiceEnergyRef.current
            ? 'سجلنا صوتك لكن تعذر تفريغ الكلام؛ تأكد من الإنترنت أو جرّب التلاوة بوضوح'
            : 'لم نسمع صوتاً في المايك — ارفع صوتك قليلاً أو تأكد من الميكروفون'
        );
        return;
      }

      setSpokenPreview(finalTranscript);
      handleEvaluateRef.current(finalTranscript);
    };

    // Real-time Web Audio microphone volume meter + optional auto-stop after speech pauses
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioContextRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const startedAt = Date.now();

        const sampleMeter = () => {
          if (!mediaStreamRef.current) return;
          analyser.getByteTimeDomainData(dataArray);
          let sumSq = 0;
          for (let i = 0; i < dataArray.length; i++) {
            const norm = (dataArray[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / dataArray.length);
          const pct = Math.min(100, Math.round(rms * 380));
          setMicLevel(pct);

          const now = Date.now();
          if (pct >= 12) {
            hadVoiceEnergyRef.current = true;
            lastVoiceTimestampRef.current = now;
          }

          // Smart silence auto-stop: once voice was heard and user pauses 2.3s (after min 1.8s recording)
          if (
            hadVoiceEnergyRef.current &&
            now - startedAt > 1800 &&
            lastVoiceTimestampRef.current > 0 &&
            now - lastVoiceTimestampRef.current > 2300
          ) {
            stopAndTranscribeRecording();
            return;
          }

          // Safety cap: stop after 35s max
          if (now - startedAt > 35000) {
            stopAndTranscribeRecording();
            return;
          }

          meterFrameRef.current = window.requestAnimationFrame(sampleMeter);
        };

        meterFrameRef.current = window.requestAnimationFrame(sampleMeter);
      }
    } catch {
      // ignore if AudioContext unavailable; MediaRecorder still works
    }

    // Bonus live SpeechRecognition preview alongside real MediaRecorder (never blocks recording)
    const Ctor = getSpeechRecognitionCtor();
    if (Ctor) {
      try {
        const rec = new Ctor();
        rec.lang = 'ar-SA';
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 2;
        rec.onresult = (event) => {
          let combined = '';
          for (let i = 0; i < event.results.length; i++) {
            const r = event.results[i];
            if (r?.[0]?.transcript) combined += ` ${r[0].transcript}`;
          }
          const clean = combined.trim();
          if (clean) {
            speechTranscriptRef.current = clean;
            setSpokenPreview(clean);
          }
        };
        rec.onerror = () => {
          // Ignore browser Web Speech API errors; MediaRecorder + server transcribe handles it
        };
        recognitionRef.current = rec;
        rec.start();
      } catch {
        // ignore optional SpeechRecognition errors
      }
    }

    setIsListening(true);
    recorder.start(250);

    durationIntervalRef.current = window.setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
  }, [cleanupRecordingResources, stopAndTranscribeRecording, stopSheikhAudio, stopUserRecordingPlayback]);

  const handleMicPress = () => {
    if (isAnalyzing) return;

    if (isListening) {
      stopAndTranscribeRecording();
      return;
    }

    if (!state.micExplained) {
      setMicPromptOpen(true);
      return;
    }

    void startVoiceRecording();
  };

  const handleSelectSurah = (surahNumber: number) => {
    stopSheikhAudio();
    stopUserRecordingPlayback();
    setFeedback(null);
    setSpokenPreview('');
    setMode('memorize');
    setState((prev) => ({
      ...prev,
      currentSurahNumber: surahNumber,
      currentAyahIndex: 0,
    }));
  };

  const rawAyahWords = (activeTarget.ayah?.displayText || activeTarget.ayah?.text || '')
    .trim()
    .split(/\s+/);

  const shareCertificateUrl = certificateSurahName
    ? `https://api.whatsapp.com/send?text=${encodeURIComponent(
        `بفضل الله أتممت حفظ سورة ${certificateSurahName} بالكامل في قسم «مصحفي بيحفظني» بتطبيق يلا صلي 🌟📖`
      )}`
    : '';

  return (
    <div className="space-y-5 pb-28">
      {/* First-Time Mic Permission Explanation Modal */}
      {micPromptOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setMicPromptOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl p-6 border-2 border-amber-400 shadow-2xl text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-16 h-16 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border-2 border-rose-200">
              <Mic className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-extrabold text-slate-900 font-cairo">
              تشغيل الميكروفون للاستماع
            </h3>
            <p className="text-sm font-bold text-emerald-800 leading-relaxed">
              محتاجين المايك عشان نسجل تلاوتك ونسمعك وانت بتقرأ قرآن
            </p>
            <p className="text-xs text-slate-500">
              يُستخدم التسجيل الصوتي لحظياً للتحقق من حفظك وتلاوتك فقط ولا يُنشر أو يُحفظ للآخرين.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setMicPromptOpen(false);
                  setState((prev) => ({ ...prev, micExplained: true }));
                  void startVoiceRecording();
                }}
                className="flex-1 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-extrabold shadow"
              >
                موافق، ابدأ السماع
              </button>
              <button
                type="button"
                onClick={() => setMicPromptOpen(false)}
                className="px-4 py-3 rounded-2xl bg-slate-100 text-slate-700 text-xs font-bold"
              >
                لاحقاً
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Surah Completion Certificate Modal */}
      {certificateSurahName && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setCertificateSurahName(null)}
        >
          <div
            className="w-full max-w-md bg-[#fdfbf4] rounded-3xl p-6 border-4 border-amber-400 shadow-2xl text-center space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setCertificateSurahName(null)}
              className="absolute top-3 left-3 w-8 h-8 rounded-full bg-amber-100 text-amber-900 flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-amber-300 to-yellow-500 text-slate-950 flex items-center justify-center mx-auto shadow-lg">
              <Award className="w-10 h-10" />
            </div>

            <div className="space-y-1">
              <span className="text-xs font-extrabold text-emerald-700">شهادة إتقان ومباركة</span>
              <h2 className="text-2xl font-black text-emerald-950 font-cairo">
                حفظت سورة {certificateSurahName} 🎉
              </h2>
              <p className="text-xs text-slate-600">
                ما شاء الله! اللهم بارك لك في حفظك واجعل القرآن ربيع قلبك.
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <a
                href={shareCertificateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow"
              >
                <Share2 className="w-4 h-4" />
                <span>شارك الشهادة على واتساب</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* White Mushaf Paper Top Header */}
      <section className="rounded-3xl bg-[#fdfbf4] border-2 border-amber-300/80 p-5 shadow-md space-y-4 text-slate-900">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-700 text-amber-200 flex items-center justify-center shadow-sm shrink-0">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-emerald-950 font-cairo">
                مصحفي بيحفظني
              </h2>
              <p className="text-xs sm:text-sm font-bold text-amber-700">
                اقرأ، وانا هسمعك 🎙️
              </p>
            </div>
          </div>

          <div className="text-left bg-emerald-50 border border-emerald-200 rounded-2xl px-3.5 py-2">
            <div className="text-[11px] font-bold text-emerald-800">التقدم في السورة</div>
            <div className="text-xs sm:text-sm font-black text-emerald-950">
              حفظت {toArabicDigits(memorizedCount)} آيات من {toArabicDigits(totalAyahsInSurah)}
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1">
          <div className="h-2.5 w-full bg-amber-100 rounded-full overflow-hidden border border-amber-200/70">
            <div
              className="h-full bg-gradient-to-l from-emerald-500 to-teal-600 transition-all duration-500 rounded-full"
              style={{ width: `${surahProgressPct}%` }}
            />
          </div>
        </div>

        {/* Quick Popular Surahs + Full 114-Surah Selector */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {QUICK_SURAHS.map((qs) => (
              <button
                key={qs.number}
                type="button"
                onClick={() => handleSelectSurah(qs.number)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap border transition-colors ${
                  activeTarget.surah.number === qs.number && mode !== 'review'
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-emerald-900 border-amber-300/70 hover:bg-amber-50'
                }`}
              >
                {qs.name}
              </button>
            ))}
          </div>

          <select
            value={activeTarget.surah.number}
            onChange={(e) => handleSelectSurah(Number(e.target.value))}
            aria-label="اختر السورة"
            className="w-full p-2.5 rounded-2xl bg-white border border-amber-300 text-xs sm:text-sm font-extrabold text-emerald-950 focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            {surahsList.map((s) => (
              <option key={s.number} value={s.number}>
                {toArabicDigits(s.number)}. سورة {s.name} ({toArabicDigits(s.numberOfAyahs)} آية)
              </option>
            ))}
          </select>
        </div>

        {/* Mode Switches: حفظ / وضع التسميع / وضع المراجعة */}
        <div className="grid grid-cols-3 gap-1.5 bg-amber-50/90 p-1 rounded-2xl border border-amber-200/70">
          <button
            type="button"
            onClick={() => {
              setMode('memorize');
              setFeedback(null);
            }}
            className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-extrabold transition-all ${
              mode === 'memorize'
                ? 'bg-white text-emerald-900 shadow-sm border border-amber-200'
                : 'text-slate-600'
            }`}
          >
            الحفظ والتدريب
          </button>

          <button
            type="button"
            onClick={() => {
              setMode((m) => (m === 'tasmee' ? 'memorize' : 'tasmee'));
              setFeedback(null);
            }}
            className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1 transition-all ${
              mode === 'tasmee'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-slate-600'
            }`}
          >
            {mode === 'tasmee' ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>وضع التسميع</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('review');
              setFeedback(null);
            }}
            className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1 transition-all ${
              mode === 'review'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-600'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>وضع المراجعة</span>
          </button>
        </div>
      </section>

      {/* Main Mushaf Paper Reading & Voice Recognition Card */}
      {mode === 'review' && memorizedReviewItems.length === 0 ? (
        <section className="rounded-3xl bg-white border-2 border-amber-300/80 p-8 text-center space-y-3 shadow-md">
          <Sparkles className="w-10 h-10 text-amber-500 mx-auto" />
          <h3 className="text-base font-extrabold text-slate-900">
            لم تحفظ آيات للمراجعة بعد
          </h3>
          <p className="text-xs text-slate-600">
            ابدأ في حفظ أول آية بالضغط على زر «ابدأ القراءة - دوس وسمعني»، وستظهر هنا تلقائياً لمراجعتها!
          </p>
          <button
            type="button"
            onClick={() => setMode('memorize')}
            className="px-5 py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-extrabold"
          >
            العودة للحفظ الآن
          </button>
        </section>
      ) : (
        <section
          className={`rounded-3xl border-2 p-5 sm:p-7 shadow-lg transition-all duration-300 space-y-5 ${
            feedback?.kind === 'success'
              ? 'bg-emerald-50 border-emerald-400 ring-4 ring-emerald-200'
              : feedback?.kind === 'retry'
              ? 'bg-amber-50 border-amber-300 ring-4 ring-amber-100'
              : 'bg-[#fdfbf4] border-amber-300/90'
          }`}
        >
          {/* Surah + Ayah Number Header */}
          <div className="flex items-center justify-between gap-2 border-b border-amber-200/80 pb-3">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-xl bg-emerald-800 text-amber-200 text-xs font-extrabold">
                سورة {activeTarget.surah.name}
              </span>
              <span className="text-xs font-bold text-slate-600">
                الآية {toArabicDigits(activeTarget.ayah?.numberInSurah || 1)} من{' '}
                {toArabicDigits(totalAyahsInSurah)}
              </span>
            </div>

            {memorizedInCurrentSurah.includes(activeTarget.ayah?.numberInSurah || 1) && (
              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-xl">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>محفوظة ✓</span>
              </span>
            )}
          </div>

          {/* Ayah Mushaf Display (or Hidden in «وضع التسميع» until feedback/retry) */}
          <div className="min-h-[120px] flex flex-col items-center justify-center text-center py-3 px-2 rounded-2xl bg-white/85 border border-amber-200/60">
            {mode === 'tasmee' && feedback?.kind !== 'retry' && feedback?.kind !== 'success' ? (
              <div className="space-y-2 py-4">
                <EyeOff className="w-8 h-8 text-emerald-700 mx-auto" />
                <p className="text-sm font-extrabold text-emerald-950">
                  وضع التسميع مفعّل — الآية مخفية
                </p>
                <p className="text-xs text-slate-500">
                  اقرأ الآية رقم {toArabicDigits(activeTarget.ayah?.numberInSurah || 1)} من حفظك
                </p>
              </div>
            ) : (
              <p
                dir="rtl"
                className="font-quran text-2xl sm:text-3xl leading-[2.4] text-slate-900 select-text"
              >
                {rawAyahWords.map((word, idx) => {
                  const isWrong = feedback?.wrongWordIndices?.includes(idx);
                  return (
                    <span
                      key={idx}
                      className={
                        isWrong
                          ? 'text-rose-600 underline decoration-rose-400 decoration-2 underline-offset-4 bg-rose-50 px-1 rounded-md mx-0.5'
                          : 'mx-0.5'
                      }
                    >
                      {word}{' '}
                    </span>
                  );
                })}
                <span className="text-amber-700 font-quran mx-1">
                  ﴿{toArabicDigits(activeTarget.ayah?.numberInSurah || 1)}﴾
                </span>
              </p>
            )}
          </div>

          {/* Live Feedback Toast Banner inside Mushaf Card */}
          {feedback && (
            <div
              className={`p-3.5 rounded-2xl border flex items-center justify-center gap-2 text-center animate-fadeIn ${
                feedback.kind === 'success'
                  ? 'bg-emerald-600 text-white border-emerald-400'
                  : 'bg-amber-100 text-amber-950 border-amber-300'
              }`}
            >
              {feedback.kind === 'success' ? (
                <>
                  <Star className="w-5 h-5 text-yellow-300 fill-current animate-spin" />
                  <span className="text-sm sm:text-base font-black">{feedback.text}</span>
                  <span className="text-xs bg-white/20 px-2 py-0.5 rounded-lg font-bold">
                    +٥٠ حسنة في جنتك
                  </span>
                </>
              ) : (
                <span className="text-sm font-extrabold">{feedback.text} 💛</span>
              )}
            </div>
          )}

          {/* Live Heard Transcript Preview */}
          {spokenPreview && (
            <div className="p-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold text-center">
              سمعناك بتقول: «{spokenPreview}»
            </div>
          )}

          {micErrorNotice && (
            <div className="p-2.5 rounded-xl bg-amber-100 text-amber-950 text-xs font-bold text-center border border-amber-300">
              {micErrorNotice}
            </div>
          )}

          {/* Big Centered Red Circular Mic Button + Real-Time Sound Level Meter */}
          <div className="flex flex-col items-center gap-2.5 pt-1">
            <div className="relative flex items-center justify-center">
              {isListening && (
                <div
                  aria-hidden="true"
                  className="absolute rounded-full bg-rose-400/35 pointer-events-none transition-transform duration-75"
                  style={{
                    width: '6.5rem',
                    height: '6.5rem',
                    transform: `scale(${1 + Math.min(0.45, micLevel / 140)})`,
                  }}
                />
              )}
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={handleMicPress}
                className={`relative z-10 w-24 h-24 rounded-full flex flex-col items-center justify-center shadow-xl border-4 transition-all active:scale-95 disabled:opacity-75 ${
                  isAnalyzing
                    ? 'bg-emerald-700 border-emerald-300 text-white'
                    : isListening
                    ? 'bg-rose-700 border-amber-300 text-white scale-105'
                    : 'bg-rose-600 hover:bg-rose-700 border-rose-200 text-white'
                }`}
                aria-label="ابدأ القراءة - دوس وسمعني"
              >
                {isAnalyzing ? (
                  <Loader2 className="w-9 h-9 animate-spin" />
                ) : isListening ? (
                  <MicOff className="w-9 h-9" />
                ) : (
                  <Mic className="w-9 h-9" />
                )}
              </button>
            </div>

            {isListening && (
              <div className="w-full max-w-[220px] space-y-1">
                <div className="h-2 w-full bg-rose-100 rounded-full overflow-hidden border border-rose-200">
                  <div
                    className="h-full bg-gradient-to-l from-rose-600 to-amber-500 transition-all duration-75 rounded-full"
                    style={{ width: `${Math.max(8, micLevel)}%` }}
                  />
                </div>
                <div className="text-[11px] font-bold text-rose-700 text-center tabular-nums">
                  جاري التسجيل ({toArabicDigits(recordingSeconds)} ث) · اقرأ الآن أو اضغط للإيقاف
                </div>
              </div>
            )}

            <span className="text-xs sm:text-sm font-extrabold text-rose-700 text-center">
              {isAnalyzing
                ? 'جاري تحليل تلاوتك ومقارنتها بالآية...'
                : isListening
                ? 'بنسجل صوتك الآن... اضغط على المايك عند الانتهاء'
                : 'ابدأ القراءة - دوس وسمعني'}
            </span>
          </div>

          {/* Listen to Sheikh («اسمع الآية · الحصري») + Play My Recording + Prev / Next Ayah Navigation */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-amber-200/70 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  if (!activeTarget.ayah) return;
                  if (isPlayingAudio) stopSheikhAudio();
                  else {
                    playSheikhAudio(
                      activeTarget.ayah.globalNumber,
                      activeTarget.surah.number,
                      activeTarget.ayah.numberInSurah
                    );
                  }
                }}
                className={`px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-sm transition-colors ${
                  isPlayingAudio
                    ? 'bg-rose-600 text-white'
                    : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                }`}
              >
                {isPlayingAudio ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    <span>إيقاف التلاوة</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>اسمع الآية · الحصري</span>
                  </>
                )}
              </button>

              {recordedAudioUrl && (
                <button
                  type="button"
                  onClick={handleToggleUserRecordingPlayback}
                  className={`px-3 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-1.5 border transition-colors ${
                    isPlayingUserRecording
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-white text-emerald-900 border-amber-300 hover:bg-amber-50'
                  }`}
                >
                  {isPlayingUserRecording ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>إيقاف صوتك</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>اسمع تسجيلك</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setSpokenPreview('');
                  if (mode === 'review') {
                    setReviewIdx((r) => Math.max(0, r - 1));
                  } else {
                    setState((prev) => ({
                      ...prev,
                      currentAyahIndex: Math.max(0, prev.currentAyahIndex - 1),
                    }));
                  }
                }}
                className="px-3 py-2 rounded-xl bg-white border border-amber-300 text-slate-800 text-xs font-bold flex items-center gap-1 hover:bg-amber-50"
              >
                <ChevronRight className="w-4 h-4" />
                <span>السابقة</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setSpokenPreview('');
                  if (mode === 'review') {
                    setReviewIdx((r) => r + 1);
                  } else {
                    setState((prev) => ({
                      ...prev,
                      currentAyahIndex:
                        prev.currentAyahIndex + 1 < activeTarget.surah.ayahs.length
                          ? prev.currentAyahIndex + 1
                          : 0,
                    }));
                  }
                }}
                className="px-3 py-2 rounded-xl bg-white border border-amber-300 text-slate-800 text-xs font-bold flex items-center gap-1 hover:bg-amber-50"
              >
                <span>التالية</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
