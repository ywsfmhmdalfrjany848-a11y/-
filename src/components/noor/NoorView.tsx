import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Heart,
  Repeat,
  SlidersHorizontal,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { auth, User } from '../../services/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { AppUser } from '../../services/accountService';
import {
  fetchNoorCommunitySummary,
  toggleServerNoorLike,
  verifyIsAdmin,
} from '../../services/noorService';
import {
  loadNoorFavorites,
  NOOR_SHEIKHS,
  NOOR_VERIFIED_VIDEOS,
  NoorSheikhId,
  NoorVideoCategory,
  NoorYouTubeVideo,
  saveNoorFavorites,
} from '../../data/noorYouTubeData';
import { NoorVideoSlide } from './NoorVideoSlide';
import { NoorSavedView } from './NoorSavedView';
import {
  loadLocalNoorCommentsMap,
  NoorCommentsSheet,
} from './NoorCommentsSheet';
import { NoorShareModal } from './NoorShareModal';
import {
  getLocalNoorVideoFallback,
  resolveNoorVideoDetails,
  syncMyReferralRewards,
} from '../../utils/noorDeepLink';
import { toArabicDigits } from '../../utils/prayerTimes';

export type NoorSubView = 'feed' | 'saved' | 'admin';

const LOCAL_LIKES_KEY = 'yalla_salli_noor_local_likes_v1';
const WATCHED_VIDEOS_KEY = 'yalla_salli_noor_watched_ids_v1';

function loadLocalLikes(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(LOCAL_LIKES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalLikes(map: Record<string, boolean>): void {
  try {
    localStorage.setItem(LOCAL_LIKES_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function loadWatchedVideoIds(): string[] {
  try {
    const raw = localStorage.getItem(WATCHED_VIDEOS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveWatchedVideoIds(ids: string[]): void {
  try {
    localStorage.setItem(WATCHED_VIDEOS_KEY, JSON.stringify(ids.slice(-500)));
  } catch {
    // ignore
  }
}

function markVideoIdWatched(videoId: string): void {
  if (!videoId) return;
  const prev = loadWatchedVideoIds().filter((id) => id !== videoId);
  prev.push(videoId);
  saveWatchedVideoIds(prev);
}

function shuffleList<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function orderFreshVideosForSession(
  list: NoorYouTubeVideo[],
  watchedSnapshot: string[],
  keepFirstId?: string
): NoorYouTubeVideo[] {
  if (list.length <= 1) return list;

  let effectiveWatched = watchedSnapshot;
  let watchedSet = new Set(effectiveWatched);
  let unwatched = list.filter((v) => !watchedSet.has(v.id));

  // If the user has seen every video in the pool, start a new cycle keeping only the most recent 3
  if (unwatched.length === 0) {
    effectiveWatched = watchedSnapshot.slice(-3);
    saveWatchedVideoIds(effectiveWatched);
    watchedSet = new Set(effectiveWatched);
    unwatched = list.filter((v) => !watchedSet.has(v.id));
  }

  const watched = list.filter((v) => watchedSet.has(v.id));
  // Sort watched from oldest-seen to most-recently-seen so last watched is at the very end
  const watchedOrder = new Map<string, number>();
  effectiveWatched.forEach((id, idx) => watchedOrder.set(id, idx));
  watched.sort((a, b) => (watchedOrder.get(a.id) ?? 0) - (watchedOrder.get(b.id) ?? 0));

  const shuffledUnwatched = shuffleList(unwatched);
  const combined = [...shuffledUnwatched, ...watched];

  if (keepFirstId) {
    const idx = combined.findIndex((v) => v.id === keepFirstId);
    if (idx > 0) {
      const [pinned] = combined.splice(idx, 1);
      combined.unshift(pinned);
    }
  }

  return combined;
}

interface NoorViewProps {
  initialSubView?: NoorSubView;
  initialVideoId?: string | null;
  onExitNoor: () => void;
  onPreviewDeepLink?: (videoId: string, refCode: string) => void;
  appUser?: AppUser | null;
  onAccountUpdated?: (user: AppUser) => void;
  onSignedOut?: () => void;
}

export const NoorView: React.FC<NoorViewProps> = ({
  initialSubView = 'feed',
  initialVideoId = null,
  onExitNoor,
  onPreviewDeepLink,
  appUser,
}) => {
  const [subView, setSubView] = useState<'feed' | 'saved'>(
    initialSubView === 'saved' ? 'saved' : 'feed'
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [showFilters, setShowFilters] = useState<boolean>(!initialVideoId);
  const [autoAdvance, setAutoAdvance] = useState<boolean>(true);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(() => auth.currentUser);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);

  const watchedSnapshotRef = useRef<string[]>(loadWatchedVideoIds());
  const [videos, setVideos] = useState<NoorYouTubeVideo[]>(() => {
    const ordered = orderFreshVideosForSession(
      NOOR_VERIFIED_VIDEOS,
      watchedSnapshotRef.current,
      initialVideoId || undefined
    );
    if (initialVideoId && !ordered.some((v) => v.id === initialVideoId)) {
      return [getLocalNoorVideoFallback(initialVideoId), ...ordered];
    }
    return ordered;
  });
  const [selectedSheikhId, setSelectedSheikhId] = useState<NoorSheikhId | 'all'>('all');
  const [selectedCategory, setSelectedCategory] = useState<'all' | NoorVideoCategory>('all');
  const [unavailableIds, setUnavailableIds] = useState<Record<string, boolean>>({});
  const [favoriteVideos, setFavoriteVideos] = useState<NoorYouTubeVideo[]>(loadNoorFavorites);
  const [activeIndex, setActiveIndex] = useState<number>(0);

  // Community Likes, Comments, Sharing & Referral State
  const [likedByUser, setLikedByUser] = useState<Record<string, boolean>>(loadLocalLikes);
  const [serverLikedByUser, setServerLikedByUser] = useState<Record<string, boolean>>({});
  const [likesCountMap, setLikesCountMap] = useState<Record<string, number>>({});
  const [commentsCountMap, setCommentsCountMap] = useState<Record<string, number>>({});
  const [commentingVideo, setCommentingVideo] = useState<NoorYouTubeVideo | null>(null);
  const [sharingVideo, setSharingVideo] = useState<NoorYouTubeVideo | null>(null);
  const [noorToast, setNoorToast] = useState<string | null>(null);

  const feedContainerRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const programmaticScrollUntilRef = useRef<number>(0);
  const activeVideoIdRef = useRef<string>('');

  useEffect(() => {
    setSubView(initialSubView === 'saved' ? 'saved' : 'feed');
  }, [initialSubView]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
      verifyIsAdmin(u)
        .then(setIsAdmin)
        .catch(() => setIsAdmin(false));
    });
    return () => unsub();
  }, []);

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

  // Handle incoming deep-linked videoId cleanly (works offline & resolves metadata when online)
  useEffect(() => {
    if (!initialVideoId) return;
    let cancelled = false;

    setSelectedSheikhId('all');
    setSelectedCategory('all');
    setSubView('feed');
    setUnavailableIds((prev) => {
      if (!prev[initialVideoId]) return prev;
      const copy = { ...prev };
      delete copy[initialVideoId];
      return copy;
    });

    setVideos((prev) => {
      const existingIdx = prev.findIndex((v) => v.id === initialVideoId);
      if (existingIdx === 0) return prev;
      if (existingIdx > 0) {
        const copy = [...prev];
        const [item] = copy.splice(existingIdx, 1);
        return [item, ...copy];
      }
      return [getLocalNoorVideoFallback(initialVideoId), ...prev];
    });
    setActiveIndex(0);
    if (feedContainerRef.current) {
      feedContainerRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }

    void resolveNoorVideoDetails(initialVideoId).then((resolved) => {
      if (cancelled) return;
      setVideos((prev) => {
        const without = prev.filter((v) => v.id !== resolved.id);
        return [resolved, ...without];
      });
    });

    return () => {
      cancelled = true;
    };
  }, [initialVideoId]);

  // Award +200 Hasanat when a friend opens/downloads from user's link
  useEffect(() => {
    const runSync = () => {
      void syncMyReferralRewards().then((res) => {
        if (res.newlyAwardedCount > 0) {
          const msg = `دعيت صاحبك! ما شاء الله +${toArabicDigits(res.newlyAwardedHasanat)} حسنة في ابني جنتك 🌿`;
          setNoorToast(msg);
          setTimeout(() => setNoorToast((prev) => (prev === msg ? null : prev)), 4500);
        }
      });
    };

    runSync();
    window.addEventListener('online', runSync);
    window.addEventListener('focus', runSync);
    return () => {
      window.removeEventListener('online', runSync);
      window.removeEventListener('focus', runSync);
    };
  }, []);

  // Load live RSS + Shorts feed for the 6 Sheikhs when online, keeping unseen & pinned videos first
  useEffect(() => {
    if (!isOnline) return;
    let cancelled = false;
    fetch('/api/noor/youtube-feed')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { videos?: NoorYouTubeVideo[] } | null) => {
        if (!cancelled && data && Array.isArray(data.videos) && data.videos.length > 0) {
          setVideos((currentList) => {
            const mergedMap = new Map<string, NoorYouTubeVideo>();
            data.videos!.forEach((v) => mergedMap.set(v.id, v));
            currentList.forEach((v) => {
              if (!mergedMap.has(v.id)) mergedMap.set(v.id, v);
            });
            return orderFreshVideosForSession(
              Array.from(mergedMap.values()),
              watchedSnapshotRef.current,
              initialVideoId || activeVideoIdRef.current || undefined
            );
          });
        }
      })
      .catch(() => {
        // fallback cleanly to NOOR_VERIFIED_VIDEOS
      });
    return () => {
      cancelled = true;
    };
  }, [isOnline, initialVideoId]);

  // Load community likes & comments counts
  useEffect(() => {
    let cancelled = false;
    const localCommentsMap = loadLocalNoorCommentsMap();
    const localCommentCounts: Record<string, number> = {};
    Object.entries(localCommentsMap).forEach(([vid, list]) => {
      if (Array.isArray(list)) localCommentCounts[vid] = list.length;
    });

    fetchNoorCommunitySummary()
      .then((summary) => {
        if (cancelled) return;
        setLikesCountMap(summary.likesCountByVideo);
        setServerLikedByUser(summary.userLikedVideoIds);
        const mergedComments: Record<string, number> = { ...localCommentCounts };
        Object.entries(summary.commentsCountByVideo).forEach(([vid, count]) => {
          mergedComments[vid] = (mergedComments[vid] || 0) + count;
        });
        setCommentsCountMap(mergedComments);

        if (Object.keys(summary.userLikedVideoIds).length > 0) {
          setLikedByUser((prev) => {
            const next = { ...prev, ...summary.userLikedVideoIds };
            saveLocalLikes(next);
            return next;
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCommentsCountMap(localCommentCounts);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [appUser?.uid, firebaseUser?.uid]);

  const filteredVideos = useMemo(() => {
    const seen = new Set<string>();
    return videos.filter((v) => {
      if (seen.has(v.id)) return false;
      seen.add(v.id);
      if (unavailableIds[v.id]) return false;
      if (selectedSheikhId !== 'all' && v.sheikhId !== selectedSheikhId) return false;
      if (selectedCategory !== 'all' && v.category !== selectedCategory) return false;
      return true;
    });
  }, [videos, unavailableIds, selectedSheikhId, selectedCategory]);

  // Reset active slide when filters change
  useEffect(() => {
    setActiveIndex(0);
    if (feedContainerRef.current) {
      feedContainerRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [selectedSheikhId, selectedCategory]);

  // Track active video as watched after 1.5s and always on unmount so re-entering brings fresh videos
  useEffect(() => {
    const activeVid = filteredVideos[activeIndex]?.id || '';
    activeVideoIdRef.current = activeVid;
    if (!activeVid || subView !== 'feed' || !isOnline) return;
    const timer = window.setTimeout(() => {
      markVideoIdWatched(activeVid);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [filteredVideos, activeIndex, subView, isOnline]);

  useEffect(() => {
    return () => {
      if (activeVideoIdRef.current) {
        markVideoIdWatched(activeVideoIdRef.current);
      }
    };
  }, []);

  const favoriteIdsSet = useMemo(() => {
    const s = new Set<string>();
    favoriteVideos.forEach((v) => s.add(v.id));
    return s;
  }, [favoriteVideos]);

  const handleToggleFavorite = useCallback((video: NoorYouTubeVideo) => {
    setFavoriteVideos((prev) => {
      const exists = prev.some((v) => v.id === video.id);
      const next = exists ? prev.filter((v) => v.id !== video.id) : [video, ...prev];
      saveNoorFavorites(next);
      return next;
    });
  }, []);

  const handleRemoveFavorite = useCallback((videoId: string) => {
    setFavoriteVideos((prev) => {
      const next = prev.filter((v) => v.id !== videoId);
      saveNoorFavorites(next);
      return next;
    });
  }, []);

  const handleToggleLike = useCallback(
    (videoId: string) => {
      const currentlyLiked = Boolean(likedByUser[videoId]);
      const nextLiked = !currentlyLiked;

      setLikedByUser((prev) => {
        const next = { ...prev, [videoId]: nextLiked };
        saveLocalLikes(next);
        return next;
      });

      if (appUser || firebaseUser) {
        toggleServerNoorLike(videoId)
          .then((res) => {
            setLikedByUser((prev) => {
              const next = { ...prev, [videoId]: res.liked };
              saveLocalLikes(next);
              return next;
            });
            setServerLikedByUser((prev) => ({
              ...prev,
              [videoId]: res.liked,
            }));
            setLikesCountMap((prev) => ({
              ...prev,
              [videoId]: res.serverLikesCount,
            }));
          })
          .catch(() => {
            // Keep optimistic local state if server sync isn't reachable
          });
      }
    },
    [likedByUser, appUser, firebaseUser]
  );

  const scrollToIndex = useCallback(
    (targetIdx: number) => {
      if (filteredVideos.length === 0) return;
      const clamped = Math.max(0, Math.min(filteredVideos.length - 1, targetIdx));
      programmaticScrollUntilRef.current = Date.now() + 700;
      setActiveIndex(clamped);
      const container = feedContainerRef.current;
      if (container && container.clientHeight > 0) {
        container.scrollTo({
          top: clamped * container.clientHeight,
          behavior: 'smooth',
        });
      } else {
        const el = slideRefs.current[clamped];
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    },
    [filteredVideos.length]
  );

  // Sync activeIndex cleanly when user scrolls manually
  useEffect(() => {
    const root = feedContainerRef.current;
    if (!root || filteredVideos.length === 0) return;

    slideRefs.current.length = filteredVideos.length;

    const observer = new IntersectionObserver(
      (entries) => {
        if (Date.now() < programmaticScrollUntilRef.current) return;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const idxAttr = entry.target.getAttribute('data-noor-idx');
            if (idxAttr !== null) {
              setActiveIndex(Number(idxAttr));
            }
          }
        }
      },
      { root, threshold: 0.65 }
    );

    slideRefs.current.forEach((node) => {
      if (node) observer.observe(node);
    });

    return () => observer.disconnect();
  }, [filteredVideos]);

  const handleVideoEnded = useCallback(() => {
    if (filteredVideos.length <= 1) return;
    const nextIdx = activeIndex + 1 < filteredVideos.length ? activeIndex + 1 : 0;
    scrollToIndex(nextIdx);
  }, [activeIndex, filteredVideos.length, scrollToIndex]);

  const handleVideoUnavailable = useCallback(
    (videoId: string) => {
      setUnavailableIds((prev) => ({ ...prev, [videoId]: true }));
      if (filteredVideos.length > 1) {
        const nextIdx = activeIndex + 1 < filteredVideos.length ? activeIndex + 1 : 0;
        scrollToIndex(nextIdx);
      }
    },
    [activeIndex, filteredVideos.length, scrollToIndex]
  );

  const handleOpenSavedVideo = (videoId: string) => {
    setSelectedSheikhId('all');
    setSelectedCategory('all');
    setSubView('feed');
    setTimeout(() => {
      const idx = videos.findIndex((v) => v.id === videoId);
      if (idx >= 0) {
        scrollToIndex(idx);
      }
    }, 80);
  };

  if (subView === 'saved') {
    return (
      <div className="-mx-3 sm:-mx-4 -mt-4 -mb-28">
        <NoorSavedView
          favoriteVideos={favoriteVideos}
          onPlayVideo={handleOpenSavedVideo}
          onRemoveFavorite={handleRemoveFavorite}
          onBackToFeed={() => setSubView('feed')}
        />
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-40 bg-black text-white overflow-hidden font-cairo"
    >
      {/* Live Invite Reward Toast */}
      {noorToast && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] bg-emerald-600 text-white px-4 py-2.5 rounded-2xl shadow-2xl border border-amber-300 text-xs sm:text-sm font-extrabold flex items-center gap-2 animate-bounce text-center">
          <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
          <span>{noorToast}</span>
        </div>
      )}

      {/* Floating Translucent Top Overlay over Full-Screen Video */}
      <header className="absolute top-0 inset-x-0 z-30 pointer-events-none bg-gradient-to-b from-black/90 via-black/55 to-transparent px-3 pt-2.5 pb-4">
        <div className="max-w-3xl mx-auto space-y-2 pointer-events-auto">
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (activeVideoIdRef.current) {
                    markVideoIdWatched(activeVideoIdRef.current);
                  }
                  onExitNoor();
                }}
                aria-label="رجوع"
                className="w-9 h-9 rounded-full bg-black/55 hover:bg-black/75 border border-white/15 backdrop-blur-md text-white flex items-center justify-center"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
              <div>
                <h1 className="text-base sm:text-lg font-black text-white leading-none drop-shadow">
                  نور
                </h1>
                <p className="text-[10px] font-bold text-amber-300 mt-0.5 drop-shadow">
                  نور على نور
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setAutoAdvance((v) => !v)}
                aria-label={autoAdvance ? 'إيقاف التبديل التلقائي' : 'تفعيل التبديل التلقائي'}
                className={`px-2.5 py-1.5 rounded-xl backdrop-blur-md border text-[11px] font-bold flex items-center gap-1 transition-colors ${
                  autoAdvance
                    ? 'bg-emerald-600/85 border-emerald-400/60 text-white'
                    : 'bg-black/55 border-white/15 text-white/75'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span className="hidden xs:inline sm:inline">تلقائي</span>
              </button>

              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                className="px-2.5 py-1.5 rounded-xl bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/15 text-[11px] font-bold text-white flex items-center gap-1"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-amber-300" />
                <span>الشيوخ</span>
                {showFilters ? (
                  <ChevronUp className="w-3.5 h-3.5 text-white/70" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-white/70" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setSubView('saved')}
                className="px-2.5 py-1.5 rounded-xl bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/15 text-[11px] font-bold text-white flex items-center gap-1.5"
              >
                <Heart className="w-3.5 h-3.5 text-rose-500 fill-current" />
                <span>المفضلة</span>
                {favoriteVideos.length > 0 && (
                  <span className="text-[10px] bg-rose-600 px-1.5 rounded-full tabular-nums">
                    {toArabicDigits(favoriteVideos.length)}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Collapsible Sheikh Circles & Category Filters */}
          {showFilters && (
            <div className="space-y-2 pt-0.5">
              {/* 6 Sheikh Circles */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                {NOOR_SHEIKHS.map((sheikh) => {
                  const isSelected = selectedSheikhId === sheikh.id;
                  return (
                    <button
                      key={sheikh.id}
                      type="button"
                      onClick={() =>
                        setSelectedSheikhId((prev) =>
                          prev === sheikh.id ? 'all' : sheikh.id
                        )
                      }
                      className="flex flex-col items-center gap-1 shrink-0 w-[56px] group"
                    >
                      <div
                        className={`w-10 h-10 rounded-full p-0.5 transition-all ${
                          isSelected
                            ? 'bg-gradient-to-tr from-amber-400 to-emerald-400 scale-105 ring-2 ring-amber-300'
                            : 'bg-white/30 group-hover:bg-white/60'
                        }`}
                      >
                        <img
                          src={sheikh.avatarUrl}
                          alt={sheikh.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full rounded-full object-cover bg-neutral-900"
                        />
                      </div>
                      <span
                        className={`text-[9px] leading-tight text-center line-clamp-1 w-full drop-shadow ${
                          isSelected
                            ? 'text-amber-300 font-extrabold'
                            : 'text-white/90 font-semibold'
                        }`}
                      >
                        {sheikh.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Category Tabs */}
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: 'all', label: 'الكل' },
                    { id: 'quran', label: 'قرآن' },
                    { id: 'lessons', label: 'دروس' },
                    { id: 'shorts', label: 'شورتس' },
                  ] as const
                ).map((tab) => {
                  const active = selectedCategory === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSelectedCategory(tab.id)}
                      className={`py-1 rounded-lg text-[11px] font-extrabold transition-colors backdrop-blur-md ${
                        active
                          ? 'bg-emerald-600 text-white shadow'
                          : 'bg-black/50 text-white/85 hover:bg-black/70 border border-white/10'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Main Full-Screen Feed */}
      {!isOnline ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-3 bg-black">
          <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center">
            <WifiOff className="w-8 h-8 text-amber-400" />
          </div>
          <h2 className="text-lg font-extrabold text-white">شغل النت عشان تشوف نور</h2>
          <p className="text-xs text-white/70 max-w-xs">
            فيديوهات قسم نور تشتغل مباشرة من قنوات الشيوخ على يوتيوب بدون تحميل على جهازك.
          </p>
        </div>
      ) : filteredVideos.length === 0 ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-3 bg-black">
          <p className="text-sm font-bold text-white/85">
            لا توجد مقاطع متاحة في هذا التصنيف حالياً
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedSheikhId('all');
              setSelectedCategory('all');
              setUnavailableIds({});
            }}
            className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-extrabold"
          >
            عرض جميع الفيديوهات
          </button>
        </div>
      ) : (
        <div
          ref={feedContainerRef}
          className="w-full h-[100dvh] overflow-y-auto snap-y snap-mandatory scrollbar-none"
        >
          {filteredVideos.map((video, idx) => {
            const isActive = idx === activeIndex;
            const shouldMount = Math.abs(idx - activeIndex) <= 1;
            const likesCount = Math.max(
              0,
              (likesCountMap[video.id] || 0) +
                (likedByUser[video.id] ? 1 : 0) -
                (serverLikedByUser[video.id] ? 1 : 0)
            );

            return (
              <div
                key={video.id}
                data-noor-idx={idx}
                ref={(el) => {
                  slideRefs.current[idx] = el;
                }}
                className="w-full h-[100dvh] snap-start snap-always"
              >
                <NoorVideoSlide
                  video={video}
                  isActive={isActive}
                  shouldMount={shouldMount}
                  autoAdvance={autoAdvance}
                  isLiked={Boolean(likedByUser[video.id])}
                  likesCount={likesCount}
                  commentsCount={commentsCountMap[video.id] || 0}
                  isFavorite={favoriteIdsSet.has(video.id)}
                  onToggleLike={handleToggleLike}
                  onOpenComments={(v) => setCommentingVideo(v)}
                  onToggleFavorite={handleToggleFavorite}
                  onShareVideo={(v) => setSharingVideo(v)}
                  onVideoEnded={handleVideoEnded}
                  onVideoUnavailable={handleVideoUnavailable}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* TikTok Slide-Up Comments Drawer */}
      <NoorCommentsSheet
        videoId={commentingVideo?.id ?? null}
        videoTitle={commentingVideo?.title ?? ''}
        isOpen={Boolean(commentingVideo)}
        onClose={() => setCommentingVideo(null)}
        user={firebaseUser}
        appUser={appUser}
        isAdmin={isAdmin}
        onRequestSignIn={() => {}}
        onCommentsCountChanged={(vid, newCount) => {
          setCommentsCountMap((prev) => ({
            ...prev,
            [vid]: newCount,
          }));
        }}
      />

      {/* Offline-Safe Deep Link Share & Referral Modal */}
      <NoorShareModal
        video={sharingVideo}
        isOpen={Boolean(sharingVideo)}
        onClose={() => setSharingVideo(null)}
        onPreviewDeepLink={onPreviewDeepLink}
      />
    </div>
  );
};
