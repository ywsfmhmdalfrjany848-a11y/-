import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { SplashScreen as CapacitorSplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Loader2, Volume2, Square } from 'lucide-react';
import { SplashScreen } from './components/SplashScreen';
import { TopNav } from './components/TopNav';
import { BottomNav, MainTab } from './components/BottomNav';
import { WelcomeAuthScreen } from './components/WelcomeAuthScreen';
import { AccountModal } from './components/AccountModal';
import { HomeView } from './components/HomeView';
import { PrayerTimesView } from './components/PrayerTimesView';
import { QuranView } from './components/QuranView';
import { AudioRecitationsView } from './components/AudioRecitationsView';
import { RadioView } from './components/RadioView';
import { AzkarView } from './components/AzkarView';
import { TasbeehView } from './components/TasbeehView';
import { SalawatView } from './components/SalawatView';
import { QiblaView } from './components/QiblaView';
import { AsmaAllahView } from './components/AsmaAllahView';
import { HadithView } from './components/HadithView';
import { FiqhEncyclopediaView } from './components/FiqhEncyclopediaView';
import { ProphetsView } from './components/ProphetsView';
import { SirahView } from './components/SirahView';
import { QuizzesView } from './components/QuizzesView';
import { QuranTestView } from './components/QuranTestView';
import { ToolsCalendarView } from './components/ToolsCalendarView';
import { KidsView } from './components/KidsView';
import { SettingsView } from './components/SettingsView';
import { MoreSectionsMenu } from './components/MoreSectionsMenu';
import { SearchFavoritesModal } from './components/SearchFavoritesModal';
import { PostAdhanDuaModal } from './components/PostAdhanDuaModal';
import { QuranWirdReminderModal } from './components/QuranWirdReminderModal';
import { NoorView } from './components/noor/NoorView';
import { NoorDeepLinkLanding } from './components/noor/NoorDeepLinkLanding';
import { DailyTasksView } from './components/DailyTasksView';
import { BuildJannahView } from './components/BuildJannahView';
import { MushafMemorizerView } from './components/MushafMemorizerView';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  buildNoorPreviewPath,
  claimFriendReferralBestEffort,
  consumeDeferredNoorDeepLink,
  enableGuestNoorAccess,
  isGuestNoorAccessEnabled,
  isRunningInInstalledApp,
  parseNoorDeepLinkFromLocation,
  parseNoorDeepLinkFromUrl,
  syncMyReferralRewards,
} from './utils/noorDeepLink';
import { toArabicDigits } from './utils/prayerTimes';
import {
  ensureNativeAndroidNotificationChannels,
  syncNativeAndroidPrayerAlarms,
  YallaSalliNative,
} from './utils/nativeAndroidBridge';

import {
  AdhanAlertMode,
  CityInfo,
  PrayerAdhanModeSettings,
  PrayerAdhanToggleSettings,
  PrayerMuezzinSettings,
  PrayerTimes,
} from './types';
import {
  calculatePrayerTimes,
  detectUserGeolocation,
  fetchPrayerTimesForLocation,
  getLocationTimeParts,
  getNextPrayer,
  CITIES,
} from './utils/prayerTimes';
import {
  loadSettings,
  saveSettings,
  AppSettings,
  loadDailyWird,
  saveDailyWird,
  DailyWirdState,
  loadLastRead,
  saveLastRead,
  LastReadInfo,
  saveFavorites,
  loadFavorites,
  loadQuranBookmarks,
  exportUserDataSnapshot,
  FavoriteItem,
} from './utils/storage';
import {
  AppUser,
  getActiveAuthToken,
  restoreAccountSession,
  syncAccountDataToServer,
} from './services/accountService';
import {
  AdhanPlaybackState,
  getAdhanPlaybackState,
  playMuezzinAdhan,
  stopAdhan,
  subscribeAdhanState,
  unlockAdhanAudioOnFirstInteraction,
} from './utils/audio';
import { MUEZZINS } from './data/islamicData';
import {
  checkAndTriggerPrePrayerAlerts,
  checkAndTriggerAdhanOnTime,
  checkAndTriggerPostPrayerDua,
  checkAndTriggerQuranWirdReminder,
  requestNotificationPermission,
} from './utils/notifications';
import { syncPushSubscriptionWithServer } from './utils/pushClient';
import {
  loadOfflineTasksSnapshot,
  OFFLINE_BONUS_REWARD_COINS,
  saveOfflineTasksSnapshot,
  syncPendingTaskActionsWithServer,
} from './utils/offlineDailyTasks';
import officialAppIcon from './assets/images/official_app_icon.jpg';

export default function App() {
  const initialDeepLinkRef = useRef(parseNoorDeepLinkFromLocation());
  const [deepLinkLanding, setDeepLinkLanding] = useState<{
    videoId: string;
    refCode: string | null;
  } | null>(() => {
    const parsed = initialDeepLinkRef.current;
    if (parsed.isNoorRoute && parsed.videoId && !isRunningInInstalledApp()) {
      return { videoId: parsed.videoId, refCode: parsed.refCode };
    }
    return null;
  });
  const [pinnedNoorVideoId, setPinnedNoorVideoId] = useState<string | null>(() => {
    const parsed = initialDeepLinkRef.current;
    if (parsed.isNoorRoute && parsed.videoId && isRunningInInstalledApp()) {
      return parsed.videoId;
    }
    return null;
  });
  const [guestMode, setGuestMode] = useState<boolean>(() => {
    const parsed = initialDeepLinkRef.current;
    if (parsed.isNoorRoute) {
      enableGuestNoorAccess();
      return true;
    }
    return isGuestNoorAccessEnabled();
  });
  const [showAuthPrompt, setShowAuthPrompt] = useState<boolean>(false);

  const [showSplash, setShowSplash] = useState<boolean>(
    () => !initialDeepLinkRef.current.isNoorRoute
  );
  const [appUser, setAppUser] = useState<AppUser | null>(null);
  const [authChecked, setAuthChecked] = useState<boolean>(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState<boolean>(false);
  const [favoritesCount, setFavoritesCount] = useState<number>(() => loadFavorites().length);
  const [bookmarksCount, setBookmarksCount] = useState<number>(() => loadQuranBookmarks().length);
  const [coinsBalance, setCoinsBalance] = useState<number>(0);
  const [currentTab, setCurrentTab] = useState<MainTab>(() =>
    initialDeepLinkRef.current.isNoorRoute && isRunningInInstalledApp() ? 'noor' : 'home'
  );
  const [activeSection, setActiveSection] = useState<string>(() =>
    initialDeepLinkRef.current.isNoorRoute && isRunningInInstalledApp() ? 'noor' : 'home'
  );
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [dailyWird, setDailyWird] = useState<DailyWirdState>(loadDailyWird);
  const [lastRead, setLastRead] = useState<LastReadInfo>(loadLastRead);
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [focusedSurah, setFocusedSurah] = useState<number | null>(null);
  const [openKhatmaSignal, setOpenKhatmaSignal] = useState<number>(0);
  const [recitationSurah, setRecitationSurah] = useState<number | null>(null);
  const [focusedProphetId, setFocusedProphetId] = useState<string | null>(null);
  const [focusedFiqhTopicId, setFocusedFiqhTopicId] = useState<string | null>(null);

  const [isDetectingLocation, setIsDetectingLocation] = useState<boolean>(false);
  const [locationFeedback, setLocationFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [postDuaPrayerName, setPostDuaPrayerName] = useState<string | null>(null);
  const [isWirdModalOpen, setIsWirdModalOpen] = useState<boolean>(false);

  // Active location object (GPS coordinates if enabled, otherwise selected city)
  const selectedCityFallback: CityInfo =
    CITIES.find((c) => c.name === settings.cityName) || CITIES[0];

  const currentCity: CityInfo =
    settings.locationMode === 'gps' && settings.customLocation
      ? {
          name: settings.customLocation.name,
          country: settings.customLocation.country,
          lat: settings.customLocation.lat,
          lng: settings.customLocation.lng,
          timezone: settings.customLocation.timezone,
          timezoneName: settings.customLocation.timezoneName,
        }
      : selectedCityFallback;

  const [prayerDateKey, setPrayerDateKey] = useState<string>(() =>
    getLocationTimeParts(new Date(), currentCity.timezoneName, currentCity.timezone).dateKey
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [adhanState, setAdhanState] = useState<AdhanPlaybackState>(getAdhanPlaybackState);

  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pushSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const appUserRef = useRef<AppUser | null>(appUser);
  appUserRef.current = appUser;

  const hydrateAppStateFromStorage = useCallback(() => {
    setSettings(loadSettings());
    setDailyWird(loadDailyWird());
    setLastRead(loadLastRead());
    setFavoritesCount(loadFavorites().length);
    setBookmarksCount(loadQuranBookmarks().length);
  }, []);

  const scheduleServerSync = useCallback(() => {
    if (!appUserRef.current) return;
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      if (appUserRef.current) {
        void syncAccountDataToServer(exportUserDataSnapshot());
      }
    }, 800);
  }, []);

  const handleDataChanged = useCallback(() => {
    setFavoritesCount(loadFavorites().length);
    setBookmarksCount(loadQuranBookmarks().length);
    scheduleServerSync();
  }, [scheduleServerSync]);

  useEffect(() => {
    unlockAdhanAudioOnFirstInteraction();
    return subscribeAdhanState(setAdhanState);
  }, []);

  // Restore active Google OAuth or Manual Account session on startup
  useEffect(() => {
    let cancelled = false;
    restoreAccountSession()
      .then((restored) => {
        if (cancelled) return;
        setAppUser(restored);
        if (restored) {
          hydrateAppStateFromStorage();
        }
      })
      .finally(() => {
        if (!cancelled) setAuthChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [hydrateAppStateFromStorage]);

  // Handle Direct App Link / Protocol Link & Deferred Deep Link after Play Store / PWA install
  useEffect(() => {
    const parsed = initialDeepLinkRef.current;
    if (parsed.isNoorRoute && parsed.videoId && isRunningInInstalledApp()) {
      enableGuestNoorAccess();
      setGuestMode(true);
      setPinnedNoorVideoId(parsed.videoId);
      setActiveSection('noor');
      setCurrentTab('noor');
      setShowSplash(false);
      if (parsed.refCode) {
        void claimFriendReferralBestEffort(parsed.refCode, parsed.videoId);
      }
      if (typeof window !== 'undefined' && window.location.pathname.startsWith('/noor')) {
        window.history.replaceState({ sectionId: 'noor' }, '', '/#noor');
      }
      return;
    }

    if (parsed.isNoorRoute && !parsed.videoId) {
      enableGuestNoorAccess();
      setGuestMode(true);
      setActiveSection('noor');
      setCurrentTab('noor');
      setShowSplash(false);
      return;
    }

    if (parsed.isNoorRoute) return;

    let cancelled = false;
    void consumeDeferredNoorDeepLink().then((deferred) => {
      if (cancelled || !deferred) return;
      enableGuestNoorAccess();
      setGuestMode(true);
      setPinnedNoorVideoId(deferred.videoId);
      setActiveSection('noor');
      setCurrentTab('noor');
      setShowSplash(false);
      if (deferred.refCode) {
        void claimFriendReferralBestEffort(deferred.refCode, deferred.videoId);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Sync friend referral +200 Hasanat rewards whenever online or window regains focus
  useEffect(() => {
    const runRewardSync = () => {
      void syncMyReferralRewards().then((res) => {
        if (res.newlyAwardedCount > 0) {
          setToastMessage(
            `دعيت صاحبك! ما شاء الله +${toArabicDigits(res.newlyAwardedHasanat)} حسنة في ابني جنتك 🌿`
          );
          setTimeout(() => setToastMessage(null), 4500);
        }
      });
    };
    runRewardSync();
    window.addEventListener('online', runRewardSync);
    window.addEventListener('focus', runRewardSync);
    return () => {
      window.removeEventListener('online', runRewardSync);
      window.removeEventListener('focus', runRewardSync);
    };
  }, []);

  // Hydrate & sync live coin balance for TopNav (works offline and auto-syncs when online)
  useEffect(() => {
    const activeUid = appUser?.uid || 'guest';
    const cachedSnapshot = loadOfflineTasksSnapshot(activeUid);
    if (cachedSnapshot) {
      setCoinsBalance(cachedSnapshot.coinsBalance);
    } else if (!appUser?.uid) {
      setCoinsBalance(0);
    }

    if (!appUser?.uid) {
      return;
    }

    let cancelled = false;
    const syncAndFetchBalance = async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        return;
      }
      try {
        const token = await getActiveAuthToken();
        if (!token || cancelled) return;

        await syncPendingTaskActionsWithServer(appUser.uid, token);
        if (cancelled) return;

        const res = await fetch('/api/tasks/status', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) return;

        const data = (await res.json()) as {
          dateStr?: string;
          tasks?: unknown[];
          progress?: unknown;
          coinsBalance?: number;
          totalEarnings?: number;
          transactions?: unknown[];
          bonusReward?: number;
          ownedTasbeehIds?: string[];
          equippedTasbeehId?: string;
        };
        if (!cancelled && typeof data.coinsBalance === 'number') {
          setCoinsBalance(data.coinsBalance);
          const prevSnap = loadOfflineTasksSnapshot(appUser.uid);
          if (data.dateStr) {
            saveOfflineTasksSnapshot(appUser.uid, {
              coinsBalance: data.coinsBalance,
              totalEarnings:
                typeof data.totalEarnings === 'number'
                  ? data.totalEarnings
                  : prevSnap?.totalEarnings ?? data.coinsBalance,
              transactions: Array.isArray(data.transactions)
                ? (data.transactions as NonNullable<typeof prevSnap>['transactions'])
                : prevSnap?.transactions ?? [],
              ownedTasbeehIds: Array.isArray(data.ownedTasbeehIds)
                ? data.ownedTasbeehIds
                : prevSnap?.ownedTasbeehIds,
              equippedTasbeehId:
                typeof data.equippedTasbeehId === 'string'
                  ? data.equippedTasbeehId
                  : prevSnap?.equippedTasbeehId,
              progressByDate: {
                ...(prevSnap?.progressByDate || {}),
                ...(data.progress
                  ? {
                      [data.dateStr]:
                        data.progress as NonNullable<typeof prevSnap>['progressByDate'][string],
                    }
                  : {}),
              },
              tasksByDate: {
                ...(prevSnap?.tasksByDate || {}),
                ...(Array.isArray(data.tasks)
                  ? {
                      [data.dateStr]:
                        data.tasks as NonNullable<typeof prevSnap>['tasksByDate'][string],
                    }
                  : {}),
              },
              bonusReward:
                typeof data.bonusReward === 'number'
                  ? data.bonusReward
                  : prevSnap?.bonusReward ?? OFFLINE_BONUS_REWARD_COINS,
              updatedAt: Date.now(),
            });
          }
        }
      } catch {
        // Keep hydrated offline balance silently if network request fails
      }
    };

    void syncAndFetchBalance();
    const handleOnline = () => {
      void syncAndFetchBalance();
    };
    window.addEventListener('online', handleOnline);
    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
    };
  }, [appUser?.uid]);

  // Stateful Prayer Times for today, automatically calculated with exact city/GPS timezone
  const [prayerTimes, setPrayerTimes] = useState<PrayerTimes>(() =>
    calculatePrayerTimes(
      currentCity.lat,
      currentCity.lng,
      new Date(),
      settings.calcMethod,
      currentCity.timezone,
      currentCity.timezoneName
    )
  );

  // Automatically recalculate & fetch precise timings when location, method, or calendar day changes
  useEffect(() => {
    let cancelled = false;
    const now = new Date();
    const calculated = calculatePrayerTimes(
      currentCity.lat,
      currentCity.lng,
      now,
      settings.calcMethod,
      currentCity.timezone,
      currentCity.timezoneName
    );
    setPrayerTimes(calculated);

    fetchPrayerTimesForLocation({
      lat: currentCity.lat,
      lng: currentCity.lng,
      methodId: settings.calcMethod,
      date: now,
      timezoneName: currentCity.timezoneName,
      timezoneOffsetHours: currentCity.timezone,
    })
      .then((apiResult) => {
        if (cancelled || !apiResult) return;
        setPrayerTimes(apiResult.times);

        // Save authoritative IANA timezone for GPS custom locations if returned by Aladhan
        if (
          settings.locationMode === 'gps' &&
          settings.customLocation &&
          apiResult.timezoneName &&
          apiResult.timezoneName !== settings.customLocation.timezoneName
        ) {
          const updatedLocParts = getLocationTimeParts(
            new Date(),
            apiResult.timezoneName,
            settings.customLocation.timezone
          );
          setSettings((prev) =>
            prev.locationMode === 'gps' && prev.customLocation
              ? {
                  ...prev,
                  customLocation: {
                    ...prev.customLocation,
                    timezoneName: apiResult.timezoneName,
                    timezone: updatedLocParts.effectiveTimezoneHours,
                  },
                }
              : prev
          );
        }
      })
      .catch(() => {
        // Keeps calculated fallback
      });

    return () => {
      cancelled = true;
    };
  }, [
    settings.locationMode,
    settings.cityName,
    settings.customLocation?.lat,
    settings.customLocation?.lng,
    settings.calcMethod,
    prayerDateKey,
    currentCity.lat,
    currentCity.lng,
    currentCity.timezone,
    currentCity.timezoneName,
  ]);

  // Keep latest handlers, location, and settings in ref so background/interval timer never uses stale closures
  const latestTickRef = useRef({
    prayerTimes,
    settings,
    lastRead,
    currentCity,
    prayerDateKey,
    playScheduledAdhan: (_label: string) => {},
    onOpenDuaModal: (_prayerNameAr: string) => {},
    onOpenWirdModal: () => {},
    onNavigateQuran: () => {},
    onDateRollover: (_newDateKey: string) => {},
  });

  // Live timer tick every second for exact Adhan playback, pre-prayer alerts, midnight rollover, and daily reminders
  useEffect(() => {
    const runChecks = () => {
      const currentDate = new Date();
      const {
        prayerTimes: latestTimes,
        settings: latestSettings,
        lastRead: latestLastRead,
        currentCity: latestCity,
        prayerDateKey: activeDateKey,
        playScheduledAdhan,
        onOpenDuaModal,
        onOpenWirdModal,
        onNavigateQuran,
        onDateRollover,
      } = latestTickRef.current;

      const locCtx = {
        timezoneHours: latestCity.timezone,
        timezoneName: latestCity.timezoneName,
      };
      const locNow = getLocationTimeParts(currentDate, locCtx.timezoneName, locCtx.timezoneHours);
      if (locNow.dateKey !== activeDateKey) {
        onDateRollover(locNow.dateKey);
      }

      // 1. Pre-prayer alerts (e.g. 15 mins before)
      if (latestSettings.notificationsEnabled && latestSettings.prePrayerAlerts) {
        checkAndTriggerPrePrayerAlerts(
          latestTimes,
          latestSettings.prePrayerAlerts,
          currentDate,
          undefined,
          locCtx,
          latestSettings.soundEnabled
        );
      }

      // 2. Exact prayer time Adhan (respects full / silent / off per prayer, once per prayer/day)
      checkAndTriggerAdhanOnTime(
        latestTimes,
        currentDate,
        (prayerNameAr, prayerKey) => playScheduledAdhan(prayerKey || prayerNameAr),
        latestSettings.adhanEnabled,
        latestSettings.adhanModes,
        locCtx,
        latestSettings.notificationsEnabled
      );

      // 3. Post-prayer Dua reminder modal (20 min after prayer)
      if (latestSettings.postAdhanDua?.enabled) {
        checkAndTriggerPostPrayerDua(
          latestTimes,
          currentDate,
          onOpenDuaModal,
          locCtx
        );
      }

      // 4. Daily Quran Wird reminder
      if (latestSettings.quranWirdReminder?.enabled) {
        checkAndTriggerQuranWirdReminder(
          latestSettings.quranWirdReminder,
          latestLastRead,
          currentDate,
          onOpenWirdModal,
          onNavigateQuran,
          locCtx,
          latestSettings.notificationsEnabled
        );
      }
    };

    const timer = setInterval(runChecks, 1000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runChecks();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Theme synchronization with html class + per-account sync
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveSettings(settings);
    if (appUserRef.current) {
      scheduleServerSync();
    }
  }, [settings, scheduleServerSync]);

  const handleToggleTheme = () => {
    const nextTheme = settings.theme === 'dark' ? 'light' : 'dark';
    setSettings((prev) => ({ ...prev, theme: nextTheme }));
  };

  const handleUpdateSettings = (updated: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...updated }));
  };

  const handleToggleWirdTask = (id: string) => {
    const updatedTasks = dailyWird.tasks.map((t) =>
      t.id === id ? { ...t, completed: !t.completed } : t
    );
    const newState: DailyWirdState = { ...dailyWird, tasks: updatedTasks };
    setDailyWird(newState);
    saveDailyWird(newState);
    scheduleServerSync();
  };

  const handleSaveLastRead = (info: LastReadInfo) => {
    setLastRead(info);
    saveLastRead(info);
    scheduleServerSync();
  };

  const handleSaveFavorite = (item: { id: string; title: string; content: string }) => {
    const currentFavs = loadFavorites();
    const existingIndex = currentFavs.findIndex((f) => f.id === item.id);
    let updated: FavoriteItem[];
    if (existingIndex >= 0) {
      updated = currentFavs.filter((f) => f.id !== item.id);
    } else {
      updated = [
        ...currentFavs,
        {
          id: item.id,
          type: 'dhikr',
          title: item.title,
          content: item.content,
          timestamp: Date.now(),
        },
      ];
    }
    saveFavorites(updated);
    handleDataChanged();
  };

  // Sync background Web Push subscription (web) & exact native Android AlarmManager alarms (APK)
  useEffect(() => {
    if (Capacitor.isNativePlatform()) {
      if (pushSyncTimerRef.current) clearTimeout(pushSyncTimerRef.current);
      pushSyncTimerRef.current = setTimeout(() => {
        void syncNativeAndroidPrayerAlarms({
          settings,
          currentCity,
          currentPrayerTimes: prayerTimes,
          lastRead,
        });
      }, 450);
      return () => {
        if (pushSyncTimerRef.current) clearTimeout(pushSyncTimerRef.current);
      };
    }

    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    if (pushSyncTimerRef.current) clearTimeout(pushSyncTimerRef.current);
    pushSyncTimerRef.current = setTimeout(() => {
      void syncPushSubscriptionWithServer(settings, currentCity, {
        createIfMissing: settings.notificationsEnabled,
      });
    }, 600);

    return () => {
      if (pushSyncTimerRef.current) clearTimeout(pushSyncTimerRef.current);
    };
  }, [
    settings.notificationsEnabled,
    settings.adhanEnabled,
    settings.locationMode,
    settings.cityName,
    settings.customLocation?.lat,
    settings.customLocation?.lng,
    settings.calcMethod,
    settings.adhanModes,
    settings.prePrayerAlerts,
    settings.prayerMuezzins,
    settings.quranWirdReminder,
    currentCity,
    prayerTimes,
    lastRead,
  ]);

  const handleDetectGpsLocation = async () => {
    setIsDetectingLocation(true);
    setLocationFeedback(null);
    try {
      const detected = await detectUserGeolocation();
      setSettings((prev) => ({
        ...prev,
        locationMode: 'gps',
        customLocation: detected,
      }));
      setLocationFeedback({
        type: 'success',
        text: `تم تحديد موقعك (${detected.name}) وتحديث المواقيت والمنطقة الزمنية بنجاح.`,
      });
      setToastMessage(`تم ضبط مواقيت الصلاة حسب موقعك الجغرافي (${detected.name}) 📍`);
      setTimeout(() => setToastMessage(null), 3500);
    } catch (err) {
      setLocationFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر تحديد موقعك الجغرافي',
      });
    } finally {
      setIsDetectingLocation(false);
    }
  };

  const handleSelectCity = (city: CityInfo) => {
    setLocationFeedback(null);
    setSettings((prev) => ({
      ...prev,
      locationMode: 'city',
      cityName: city.name,
    }));
    setToastMessage(`تم تحديث مواقيت الصلاة لمدينة ${city.name} 🕌`);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleUpdatePrayerMuezzin = (
    prayerKey: keyof PrayerMuezzinSettings,
    muezzinId: string
  ) => {
    setSettings((prev) => ({
      ...prev,
      prayerMuezzins: {
        ...prev.prayerMuezzins,
        [prayerKey]: muezzinId,
      },
    }));
  };

  const handleApplyMuezzinToAll = (muezzinId: string) => {
    const muezzin = MUEZZINS.find((m) => m.id === muezzinId);
    setSettings((prev) => ({
      ...prev,
      prayerMuezzins: {
        fajr: muezzinId,
        dhuhr: muezzinId,
        asr: muezzinId,
        maghrib: muezzinId,
        isha: muezzinId,
      },
    }));
    if (muezzin) {
      setToastMessage(`تم تعيين صوت ${muezzin.name} لجميع الصلوات الخمس ✓`);
      setTimeout(() => setToastMessage(null), 3000);
    }
  };

  const handleTogglePrePrayerAlert = (
    prayerKey: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'
  ) => {
    setSettings((prev) => ({
      ...prev,
      prePrayerAlerts: {
        ...prev.prePrayerAlerts,
        [prayerKey]: !prev.prePrayerAlerts[prayerKey],
      },
    }));
  };

  const handleUpdateAdhanMode = (
    prayerKey: keyof PrayerAdhanModeSettings,
    mode: AdhanAlertMode
  ) => {
    setSettings((prev) => ({
      ...prev,
      adhanModes: {
        ...prev.adhanModes,
        [prayerKey]: mode,
      },
      adhanEnabled: {
        ...prev.adhanEnabled,
        [prayerKey]: mode !== 'off',
      },
    }));
  };

  const handleToggleAdhanEnabled = (
    prayerKey: keyof PrayerAdhanToggleSettings
  ) => {
    setSettings((prev) => {
      const nextEnabled = !prev.adhanEnabled[prayerKey];
      return {
        ...prev,
        adhanEnabled: {
          ...prev.adhanEnabled,
          [prayerKey]: nextEnabled,
        },
        adhanModes: {
          ...prev.adhanModes,
          [prayerKey]: nextEnabled ? 'full' : 'off',
        },
      };
    });
  };

  const handlePlayAdhan = useCallback(
    (prayerLabel: string, toggleIfSame: boolean = true) => {
      if (prayerLabel === 'الشروق' || prayerLabel === 'sunrise') {
        setToastMessage('وقت الشروق هو نهاية وقت صلاة الفجر وليس له أذان ☀️');
        setTimeout(() => setToastMessage(null), 3000);
        return;
      }

      const prayerMap: Record<string, keyof PrayerMuezzinSettings> = {
        'الفجر': 'fajr',
        'صلاة الفجر': 'fajr',
        'fajr': 'fajr',
        'الظهر': 'dhuhr',
        'صلاة الظهر': 'dhuhr',
        'dhuhr': 'dhuhr',
        'العصر': 'asr',
        'صلاة العصر': 'asr',
        'asr': 'asr',
        'المغرب': 'maghrib',
        'صلاة المغرب': 'maghrib',
        'maghrib': 'maghrib',
        'العشاء': 'isha',
        'صلاة العشاء': 'isha',
        'isha': 'isha',
      };

      const arabicNames: Record<keyof PrayerMuezzinSettings, string> = {
        fajr: 'الفجر',
        dhuhr: 'الظهر',
        asr: 'العصر',
        maghrib: 'المغرب',
        isha: 'العشاء',
      };

      const key: keyof PrayerMuezzinSettings = prayerMap[prayerLabel] || 'dhuhr';

      if (
        toggleIfSame &&
        (adhanState.isPlaying || adhanState.isLoading) &&
        adhanState.prayerKey === key
      ) {
        stopAdhan();
        return;
      }

      const muezzinId = settings.prayerMuezzins[key];
      const muezzin = MUEZZINS.find((m) => m.id === muezzinId) || MUEZZINS[0];
      playMuezzinAdhan({
        audioUrl: muezzin.audioUrl,
        fallbackUrl: MUEZZINS[0].audioUrl,
        muezzinId: muezzin.id,
        prayerKey: key,
        prayerLabel: arabicNames[key],
        muezzinName: muezzin.name,
        onError: () => {
          setToastMessage('تعذر تشغيل صوت المؤذن تلقائياً — يمكنك تنزيل صوت الأذان من قسم المواقيت ليعمل بدون نت');
          setTimeout(() => setToastMessage(null), 3500);
        },
      });
    },
    [adhanState.isLoading, adhanState.isPlaying, adhanState.prayerKey, settings.prayerMuezzins]
  );

  latestTickRef.current = {
    prayerTimes,
    settings,
    lastRead,
    currentCity,
    prayerDateKey,
    playScheduledAdhan: (label: string) => handlePlayAdhan(label, false),
    onOpenDuaModal: (prayerNameAr: string) => setPostDuaPrayerName(prayerNameAr),
    onOpenWirdModal: () => setIsWirdModalOpen(true),
    onNavigateQuran: () => {
      setFocusedSurah(lastRead.surahNumber);
      setActiveSection('quran');
      setCurrentTab('quran');
    },
    onDateRollover: (newDateKey: string) => setPrayerDateKey(newDateKey),
  };

  // Handle Service Worker notification click messages & ?playAdhan= / ?openKhatma=1 deep links
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const playAdhanParam = params.get('playAdhan');
    const openKhatmaParam = params.get('openKhatma');

    if (playAdhanParam && ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(playAdhanParam)) {
      setActiveSection('prayer');
      setCurrentTab('prayer');
      handlePlayAdhan(playAdhanParam, false);
      const cleanUrl = `${window.location.pathname}${window.location.hash || '#prayer'}`;
      window.history.replaceState({}, '', cleanUrl);
    } else if (openKhatmaParam === '1') {
      setActiveSection('quran');
      setCurrentTab('quran');
      setOpenKhatmaSignal((prev) => prev + 1);
      const cleanUrl = `${window.location.pathname}${window.location.hash || '#quran'}`;
      window.history.replaceState({}, '', cleanUrl);
    }

    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      const msg = event.data as {
        type?: string;
        data?: { url?: string; prayerKey?: string; type?: string; silent?: boolean };
      };
      if (msg?.type === 'YALLA_SALLI_NOTIFICATION_CLICK' && msg.data) {
        const { url, prayerKey, type, silent } = msg.data;
        if (url?.includes('openKhatma=1') || type === 'quran_wird') {
          setActiveSection('quran');
          setCurrentTab('quran');
          setOpenKhatmaSignal((prev) => prev + 1);
        } else if (url?.includes('#quran')) {
          setActiveSection('quran');
          setCurrentTab('quran');
        } else if (url?.includes('#settings')) {
          setActiveSection('settings');
          setCurrentTab('more');
        } else {
          setActiveSection('prayer');
          setCurrentTab('prayer');
        }
        if (
          type === 'adhan' &&
          !silent &&
          prayerKey &&
          ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(prayerKey)
        ) {
          handlePlayAdhan(prayerKey, false);
        }
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, [handlePlayAdhan]);

  // Native Capacitor Android shell initialization (StatusBar, SplashScreen, Deep Links, Back Button, Notification tap)
  const activeSectionRef = useRef(activeSection);
  activeSectionRef.current = activeSection;

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const handleNativeUrl = (rawUrl?: string) => {
      if (!rawUrl) return;
      const parsed = parseNoorDeepLinkFromUrl(rawUrl);
      if (parsed.isNoorRoute) {
        enableGuestNoorAccess();
        setGuestMode(true);
        setDeepLinkLanding(null);
        if (parsed.videoId) {
          setPinnedNoorVideoId(parsed.videoId);
          if (parsed.refCode) {
            void claimFriendReferralBestEffort(parsed.refCode, parsed.videoId);
          }
        }
        setShowSplash(false);
        setActiveSection('noor');
        setCurrentTab('noor');
      }
    };

    const handleNativeActionPayload = (payload: {
      url?: string;
      playAdhanPrayerKey?: string;
      section?: string;
    }) => {
      if (payload.url) {
        handleNativeUrl(payload.url);
      }
      if (
        payload.playAdhanPrayerKey &&
        ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(payload.playAdhanPrayerKey)
      ) {
        setActiveSection('prayer');
        setCurrentTab('prayer');
        handlePlayAdhan(payload.playAdhanPrayerKey, false);
        return;
      }
      if (payload.section === 'quran') {
        setActiveSection('quran');
        setCurrentTab('quran');
        setOpenKhatmaSignal((prev) => prev + 1);
      } else if (payload.section === 'prayer') {
        setActiveSection('prayer');
        setCurrentTab('prayer');
      }
    };

    const syncPendingNativeAction = () =>
      YallaSalliNative.consumePendingLaunchAction()
        .then((pending) => {
          if (pending) handleNativeActionPayload(pending);
        })
        .catch(() => undefined);

    void (async () => {
      try {
        await ensureNativeAndroidNotificationChannels();
        if (Capacitor.getPlatform() === 'android') {
          await StatusBar.setBackgroundColor({ color: '#1d263b' });
          await StatusBar.setStyle({ style: Style.Dark });
        }
        await CapacitorSplashScreen.hide().catch(() => undefined);
        await syncPendingNativeAction();
      } catch {
        // Ignore non-critical native plugin init errors
      }
    })();

    const urlListenerPromise = CapacitorApp.addListener('appUrlOpen', (event) => {
      handleNativeUrl(event.url);
    });

    const appStateListenerPromise = CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        void syncPendingNativeAction();
      }
    });

    const nativeActionListenerPromise = YallaSalliNative.addListener(
      'nativeActionAvailable',
      () => {
        void syncPendingNativeAction();
      }
    );

    const backListenerPromise = CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      if (isSearchOpen) {
        setIsSearchOpen(false);
        return;
      }
      if (isAccountModalOpen) {
        setIsAccountModalOpen(false);
        return;
      }
      if (isWirdModalOpen) {
        setIsWirdModalOpen(false);
        return;
      }
      if (postDuaPrayerName) {
        setPostDuaPrayerName(null);
        return;
      }
      if (activeSectionRef.current !== 'home') {
        if (canGoBack && window.history.length > 1) {
          window.history.back();
        } else {
          setActiveSection('home');
          setCurrentTab('home');
        }
        return;
      }
      void CapacitorApp.minimizeApp();
    });

    const notifListenerPromise = LocalNotifications.addListener(
      'localNotificationActionPerformed',
      (action) => {
        const extra = (action.notification?.extra || {}) as {
          url?: string;
          prayerKey?: string;
          type?: string;
        };
        if (extra.url?.includes('#quran') || extra.type === 'quran_wird') {
          setActiveSection('quran');
          setCurrentTab('quran');
          setOpenKhatmaSignal((prev) => prev + 1);
        } else if (extra.url?.includes('#settings')) {
          setActiveSection('settings');
          setCurrentTab('more');
        } else {
          setActiveSection('prayer');
          setCurrentTab('prayer');
        }
        if (
          extra.type === 'adhan' &&
          extra.prayerKey &&
          ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(extra.prayerKey)
        ) {
          handlePlayAdhan(extra.prayerKey, false);
        }
      }
    );

    return () => {
      void urlListenerPromise.then((h) => h.remove());
      void appStateListenerPromise.then((h) => h.remove());
      void nativeActionListenerPromise.then((h) => h.remove());
      void backListenerPromise.then((h) => h.remove());
      void notifListenerPromise.then((h) => h.remove());
    };
  }, [handlePlayAdhan, isSearchOpen, isAccountModalOpen, isWirdModalOpen, postDuaPrayerName]);

  const handleConfigureKhatmaReminder = useCallback(
    async (
      time: string,
      enabled: boolean,
      dailyPages: number,
      startSurahName: string
    ) => {
      let permissionGranted = Capacitor.isNativePlatform()
        ? true
        : typeof Notification !== 'undefined' && Notification.permission === 'granted';
      if (enabled && (!permissionGranted || Capacitor.isNativePlatform())) {
        permissionGranted = await requestNotificationPermission();
      }

      const nextSettings: AppSettings = {
        ...settings,
        notificationsEnabled: enabled
          ? permissionGranted || settings.notificationsEnabled
          : settings.notificationsEnabled,
        quranWirdReminder: {
          enabled,
          time: time || '20:00',
          khatmaDailyPages: dailyPages,
          khatmaStartSurah: startSurahName,
        },
      };

      setSettings(nextSettings);
      if (permissionGranted && !Capacitor.isNativePlatform()) {
        void syncPushSubscriptionWithServer(nextSettings, currentCity, {
          createIfMissing: true,
        });
      }
    },
    [settings, currentCity]
  );

  const handleToggleNotifications = async () => {
    if (!settings.notificationsEnabled) {
      const granted = await requestNotificationPermission();
      setSettings((prev) => ({
        ...prev,
        notificationsEnabled: granted,
      }));
      if (granted) {
        const nextSettings = { ...settings, notificationsEnabled: true };
        if (!Capacitor.isNativePlatform()) {
          void syncPushSubscriptionWithServer(nextSettings, currentCity, {
            createIfMissing: true,
          });
        }
        setToastMessage(
          Capacitor.isNativePlatform()
            ? 'تم تفعيل الإشعارات وأذان الخلفية بنجاح 🔔'
            : 'تم تفعيل الإشعارات وإشعارات الخلفية بنجاح 🔔'
        );
        setTimeout(() => setToastMessage(null), 3000);
      } else {
        setToastMessage(
          Capacitor.isNativePlatform()
            ? 'يرجى السماح بإشعارات التطبيق من إعدادات الجهاز'
            : 'يرجى السماح بالإشعارات من إعدادات المتصفح'
        );
        setTimeout(() => setToastMessage(null), 3500);
      }
    } else {
      setSettings((prev) => ({
        ...prev,
        notificationsEnabled: false,
      }));
    }
  };

  // Handle browser back button and mobile edge-swipe gestures
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const parsed = parseNoorDeepLinkFromLocation();
      if (parsed.isNoorRoute && parsed.videoId && !isRunningInInstalledApp()) {
        setDeepLinkLanding({ videoId: parsed.videoId, refCode: parsed.refCode });
        return;
      }
      setDeepLinkLanding(null);

      if (event.state && event.state.sectionId) {
        const secId = event.state.sectionId;
        setActiveSection(secId);
        if (['home'].includes(secId)) setCurrentTab('home');
        else if (['noor', 'noor_saved'].includes(secId)) setCurrentTab('noor');
        else if (['quran', 'recitations', 'memorize_quran'].includes(secId)) setCurrentTab('quran');
        else if (['azkar', 'tasbeeh', 'salawat', 'build_jannah'].includes(secId)) setCurrentTab('azkar');
        else if (['prayer', 'qibla'].includes(secId)) setCurrentTab('prayer');
        else setCurrentTab('more');
      } else {
        setActiveSection('home');
        setCurrentTab('home');
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleSelectBottomTab = (tab: MainTab) => {
    setCurrentTab(tab);
    setFocusedSurah(null);
    setFocusedProphetId(null);
    setFocusedFiqhTopicId(null);
    if (tab === 'home') handleNavigateSection('home');
    else if (tab === 'noor') handleNavigateSection('noor');
    else if (tab === 'quran') handleNavigateSection('quran');
    else if (tab === 'azkar') handleNavigateSection('azkar');
    else if (tab === 'prayer') handleNavigateSection('prayer');
    else if (tab === 'more') handleNavigateSection('more_menu');
  };

  const handleNavigateSection = (sectionId: string, pushHistory: boolean = true) => {
    setActiveSection(sectionId);
    if (pushHistory) {
      window.history.pushState({ sectionId }, '', `#${sectionId}`);
    }
    // keep tab highlight in sync
    if (['home'].includes(sectionId)) setCurrentTab('home');
    else if (['noor', 'noor_saved'].includes(sectionId)) setCurrentTab('noor');
    else if (['quran', 'recitations', 'memorize_quran'].includes(sectionId)) setCurrentTab('quran');
    else if (['azkar', 'tasbeeh', 'salawat', 'build_jannah'].includes(sectionId)) setCurrentTab('azkar');
    else if (['prayer', 'qibla'].includes(sectionId)) setCurrentTab('prayer');
    else setCurrentTab('more');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isInNoorSection = activeSection === 'noor' || activeSection === 'noor_saved';

  const handleSignedOut = useCallback(() => {
    setAppUser(null);
    setIsAccountModalOpen(false);
    hydrateAppStateFromStorage();
    setActiveSection('home');
    setCurrentTab('home');
  }, [hydrateAppStateFromStorage]);

  // Deep Link web landing page (works without splash, without account, and offline)
  if (deepLinkLanding) {
    return (
      <NoorDeepLinkLanding
        videoId={deepLinkLanding.videoId}
        refCode={deepLinkLanding.refCode}
        onOpenInApp={(videoId, refCode) => {
          enableGuestNoorAccess();
          setGuestMode(true);
          setDeepLinkLanding(null);
          setPinnedNoorVideoId(videoId);
          setShowSplash(false);
          setActiveSection('noor');
          setCurrentTab('noor');
          if (refCode) {
            void claimFriendReferralBestEffort(refCode, videoId);
          }
          if (typeof window !== 'undefined') {
            window.history.replaceState({ sectionId: 'noor' }, '', '/#noor');
          }
        }}
      />
    );
  }

  if (showSplash) {
    return <SplashScreen onComplete={() => setShowSplash(false)} />;
  }

  if (!authChecked && !guestMode) {
    return (
      <div
        dir="rtl"
        className="min-h-screen w-full bg-gradient-to-b from-[#1d263b] via-[#132a3c] to-[#064e3b] flex flex-col items-center justify-center gap-4 text-white font-cairo"
      >
        <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-amber-400/70 shadow-xl">
          <img
            src={officialAppIcon}
            alt="يلا صلي"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex items-center gap-2 text-amber-200 text-sm font-bold">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>جاري تجهيز حسابك...</span>
        </div>
      </div>
    );
  }

  if ((!appUser && !guestMode) || showAuthPrompt) {
    return (
      <WelcomeAuthScreen
        onAuthenticated={(user) => {
          setAppUser(user);
          setShowAuthPrompt(false);
          hydrateAppStateFromStorage();
          setActiveSection('home');
          setCurrentTab('home');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip text-slate-800 dark:text-slate-100 flex flex-col font-cairo relative">
      {/* GPU-composited Arabesque background layer so scrolling never repaints */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 pointer-events-none bg-islamic-arabesque transform-gpu"
      />
      {/* 2. Top Header Navigation */}
      <TopNav
        theme={settings.theme}
        onToggleTheme={handleToggleTheme}
        onOpenSettings={() => handleNavigateSection('settings')}
        onOpenSearch={() => setIsSearchOpen(true)}
        notificationsEnabled={settings.notificationsEnabled}
        onToggleNotifications={handleToggleNotifications}
        currentUser={appUser}
        onOpenAccount={() => {
          if (appUser) {
            setIsAccountModalOpen(true);
          } else {
            setShowAuthPrompt(true);
          }
        }}
        coinsBalance={coinsBalance}
        onOpenDailyTasks={() => handleNavigateSection('daily_tasks')}
      />

      {/* Toast Notification for City / Prayer Times Sync */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] bg-emerald-600 text-white px-4 py-2.5 rounded-2xl shadow-xl font-bold text-xs sm:text-sm animate-bounce flex items-center justify-center text-center gap-2 border border-emerald-400">
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Live Floating Adhan Playback Banner */}
      {(adhanState.isPlaying || adhanState.isLoading) && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-[calc(100vw-1.5rem)] max-w-md bg-emerald-900/95 backdrop-blur-md text-white px-4 py-3 rounded-2xl shadow-2xl border border-amber-400/50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center shrink-0">
              <Volume2 className="w-5 h-5 animate-pulse" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold font-cairo truncate flex items-center gap-1.5">
                <span className="truncate">
                  {adhanState.isLoading
                    ? `جارٍ تحميل أذان ${adhanState.prayerLabel || ''}...`
                    : `يرفع الآن أذان ${adhanState.prayerLabel || ''}`}
                </span>
                {adhanState.isOffline && (
                  <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/25 border border-emerald-400/50 text-[10px] font-bold text-emerald-200 shrink-0">
                    بدون نت ✓
                  </span>
                )}
              </div>
              {adhanState.muezzinName && (
                <div className="text-[11px] text-amber-200 truncate">
                  بصوت: {adhanState.muezzinName}
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={stopAdhan}
            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 shadow"
          >
            <Square className="w-3.5 h-3.5 fill-current" />
            <span>إيقاف</span>
          </button>
        </div>
      )}

      {/* 3. Main Content Container */}
      <main className="flex-1 max-w-4xl w-full min-w-0 mx-auto px-3 sm:px-4 pt-4 pb-28">
        {/* Home Screen */}
        {activeSection === 'home' && (
          <HomeView
            prayerTimes={prayerTimes}
            currentCity={currentCity}
            wirdTasks={dailyWird.tasks}
            onToggleWirdTask={handleToggleWirdTask}
            onNavigate={handleNavigateSection}
            lastReadSurahName={lastRead.surahName}
            lastReadAyahNumber={lastRead.ayahNumber}
            onOpenAllPrayers={() => handleNavigateSection('prayer')}
            onPlayAdhan={(label) => handlePlayAdhan(label, true)}
            activeAdhanPrayerKey={
              adhanState.isPlaying || adhanState.isLoading ? adhanState.prayerKey : null
            }
            timeFormat={settings.timeFormat}
            onFavoritesChanged={handleDataChanged}
          />
        )}

        {/* Section 1: Prayer Times */}
        {activeSection === 'prayer' && (
          <PrayerTimesView
            prayerTimes={prayerTimes}
            currentCity={currentCity}
            locationMode={settings.locationMode}
            onDetectGpsLocation={handleDetectGpsLocation}
            isDetectingLocation={isDetectingLocation}
            locationFeedback={locationFeedback}
            onSelectCity={handleSelectCity}
            calcMethod={settings.calcMethod}
            onSelectCalcMethod={(methodId) =>
              setSettings((prev) => ({ ...prev, calcMethod: methodId }))
            }
            onNavigateToQibla={() => handleNavigateSection('qibla')}
            prayerMuezzins={settings.prayerMuezzins}
            onUpdatePrayerMuezzin={handleUpdatePrayerMuezzin}
            onApplyMuezzinToAll={handleApplyMuezzinToAll}
            adhanEnabled={settings.adhanEnabled}
            adhanModes={settings.adhanModes}
            onUpdateAdhanMode={handleUpdateAdhanMode}
            onToggleAdhanEnabled={handleToggleAdhanEnabled}
            prePrayerAlerts={settings.prePrayerAlerts}
            onTogglePrePrayerAlert={handleTogglePrePrayerAlert}
            timeFormat={settings.timeFormat}
          />
        )}

        {/* Section 2: Quran */}
        {activeSection === 'quran' && (
          <QuranView
            lastRead={lastRead}
            onSaveLastRead={handleSaveLastRead}
            initialSurahNumber={focusedSurah}
            onPlayAyahAudio={(surahNumber) => {
              setRecitationSurah(surahNumber);
              handleNavigateSection('recitations');
            }}
            onBookmarksChanged={handleDataChanged}
            onConfigureKhatmaReminder={handleConfigureKhatmaReminder}
            openKhatmaSignal={openKhatmaSignal}
          />
        )}

        {/* Section 3: Audio Recitations */}
        {activeSection === 'recitations' && (
          <AudioRecitationsView
            currentReciterId={settings.reciterId}
            initialSurahNumber={recitationSurah}
            onSelectReciter={(id) =>
              setSettings((prev) => ({ ...prev, reciterId: id }))
            }
          />
        )}

        {/* Section 4: Live Radio */}
        {activeSection === 'radio' && <RadioView />}

        {/* Section 5: Azkar */}
        {activeSection === 'azkar' && (
          <AzkarView
            onSaveFavorite={handleSaveFavorite}
            onFavoritesChanged={handleDataChanged}
          />
        )}

        {/* Section 6: Tasbeeh & Store */}
        {activeSection === 'tasbeeh' && (
          <TasbeehView
            appUser={appUser}
            coinsBalance={coinsBalance}
            onCoinsUpdated={setCoinsBalance}
            onOpenDailyTasks={() => handleNavigateSection('daily_tasks')}
          />
        )}

        {/* Section 7: Qibla Compass */}
        {activeSection === 'qibla' && <QiblaView currentCity={currentCity} />}

        {/* Section 8: Fiqh */}
        {activeSection === 'fiqh' && <FiqhEncyclopediaView />}

        {/* Section 9: Prophets Stories */}
        {activeSection === 'prophets' && (
          <ProphetsView
            initialStoryId={focusedProphetId}
            onFavoritesChanged={handleDataChanged}
          />
        )}

        {/* Section 10: Hadith */}
        {activeSection === 'hadith' && (
          <HadithView onFavoritesChanged={handleDataChanged} />
        )}

        {/* Section 11: Religious Quizzes */}
        {activeSection === 'quizzes' && <QuizzesView />}

        {/* Section 12: Quran Memorization Test */}
        {activeSection === 'quran_test' && <QuranTestView />}

        {/* Section 13: Salawat upon Prophet */}
        {activeSection === 'salawat' && (
          <SalawatView onFavoritesChanged={handleDataChanged} />
        )}

        {/* Section 14: Names of Allah */}
        {activeSection === 'asma' && (
          <AsmaAllahView onFavoritesChanged={handleDataChanged} />
        )}

        {/* Section 15: Prophetic Biography */}
        {activeSection === 'sirah' && <SirahView />}

        {/* Section 16: Islamic Calendar & Tools */}
        {activeSection === 'calendar' && (
          <ToolsCalendarView onDataChanged={handleDataChanged} />
        )}

        {/* Section 17: Kids Corner */}
        {activeSection === 'kids' && <KidsView />}

        {/* Section 18: Settings */}
        {activeSection === 'settings' && (
          <SettingsView
            settings={settings}
            activeLocation={currentCity}
            onUpdateSettings={handleUpdateSettings}
            onSelectCity={handleSelectCity}
            onDetectGpsLocation={handleDetectGpsLocation}
            isDetectingLocation={isDetectingLocation}
            locationFeedback={locationFeedback}
            onUpdateAdhanMode={handleUpdateAdhanMode}
            onApplyMuezzinToAll={handleApplyMuezzinToAll}
            onTestAdhan={() => {
              const upcoming = getNextPrayer(
                prayerTimes,
                new Date(),
                currentCity.timezone,
                currentCity.timezoneName
              );
              handlePlayAdhan(upcoming.name === 'sunrise' ? 'dhuhr' : upcoming.name, false);
            }}
            onResetAllData={() => {
              localStorage.clear();
              window.location.reload();
            }}
          />
        )}

        {/* Section 18.7: Daily Tasks & Coins Wallet */}
        {activeSection === 'daily_tasks' && (
          <ErrorBoundary>
            <DailyTasksView
              appUser={appUser}
              onClose={() => handleNavigateSection('home')}
              onCoinsUpdated={setCoinsBalance}
            />
          </ErrorBoundary>
        )}

        {/* Section 18.8: Build Your Jannah (ابني جنتك) */}
        {activeSection === 'build_jannah' && (
          <ErrorBoundary>
            <BuildJannahView onNavigate={handleNavigateSection} />
          </ErrorBoundary>
        )}

        {/* Section 18.9: Voice-Guided Quran Memorizer (مصحفي بيحفظني) */}
        {activeSection === 'memorize_quran' && (
          <ErrorBoundary>
            <MushafMemorizerView />
          </ErrorBoundary>
        )}

        {/* Section 19: Full More Sections Directory */}
        {activeSection === 'more_menu' && (
          <MoreSectionsMenu onSelectSection={handleNavigateSection} />
        )}

        {/* Section 20: Noor Short Islamic Videos & Mahfuzati */}
        {(activeSection === 'noor' || activeSection === 'noor_saved') && (
          <ErrorBoundary>
            <NoorView
              initialSubView={activeSection === 'noor_saved' ? 'saved' : 'feed'}
              initialVideoId={pinnedNoorVideoId}
              onExitNoor={() => {
                setPinnedNoorVideoId(null);
                handleSelectBottomTab('home');
              }}
              onPreviewDeepLink={(videoId, refCode) => {
                if (typeof window !== 'undefined') {
                  window.history.pushState(
                    { deepLinkPreview: videoId },
                    '',
                    buildNoorPreviewPath(videoId, refCode)
                  );
                }
                setDeepLinkLanding({ videoId, refCode });
              }}
              appUser={appUser}
              onAccountUpdated={(updated) => {
                setAppUser(updated);
                hydrateAppStateFromStorage();
              }}
              onSignedOut={handleSignedOut}
            />
          </ErrorBoundary>
        )}

        {/* About App Modal/Section */}
        {activeSection === 'about' && (
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800 shadow-sm space-y-4 pb-28 text-center max-w-lg mx-auto">
            <div className="w-24 h-24 rounded-3xl mx-auto overflow-hidden border-2 border-amber-400/60 shadow-md">
              <img
                src={officialAppIcon}
                alt="يلا صلي"
                className="w-full h-full object-cover"
              />
            </div>
            <h2 className="text-2xl font-bold font-cairo text-emerald-950 dark:text-emerald-100">
              تطبيق «يلا صلي»
            </h2>
            <p className="text-sm font-semibold text-amber-600 dark:text-amber-400">
              «صلاتك نور حياتك» · رفيقك اليومي للقرآن والذكر والطاعة
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed text-right">
              تم تصميم وتطوير تطبيق «يلا صلي» ليكون منصة إسلامية شاملة وموثوقة تجمع بين جمال التصميم الإسلامي العصري وسهولة الاستخدام. يحتوي التطبيق على مواقيت الصلاة الدقيقة، اتجاه القبلة، المصحف الشريف كاملاً، تلاوات مشاهير القراء، إذاعات القرآن الحية، الأذكار والأدعية بحصن المسلم، السبحة الإلكترونية الذكية، الفقه الإسلامي، قصص الأنبياء، الأحاديث النبوية، أسماء الله الحسنى، والسيرة النبوية الشريفة، بالإضافة لقسم مخصص لتعليم الأطفال والبراعم.
            </p>
            <div className="pt-2 text-xs text-emerald-700 dark:text-emerald-400 font-bold">
              نسأل الله العلي القدير أن ينفع بهذا العمل ويجعله خالصاً لوجهه الكريم.
            </div>
          </div>
        )}
      </main>

      {/* 4. Global Search & Favorites Modal */}
      <SearchFavoritesModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onFavoritesChanged={handleDataChanged}
        onSelectResult={(type, id) => {
          if (type === 'quran') {
            setFocusedSurah(Number(id) || 1);
            handleNavigateSection('quran');
          } else if (type === 'azkar') {
            handleNavigateSection('azkar');
          } else if (type === 'hadith') {
            handleNavigateSection('hadith');
          } else if (type === 'asma') {
            handleNavigateSection('asma');
          } else if (type === 'prophets') {
            setFocusedProphetId(String(id));
            handleNavigateSection('prophets');
          } else if (type === 'fiqh') {
            setFocusedFiqhTopicId(String(id));
            handleNavigateSection('fiqh');
          }
        }}
      />

      {/* 4b. User Account Management Modal */}
      {appUser && (
        <AccountModal
          isOpen={isAccountModalOpen}
          onClose={() => setIsAccountModalOpen(false)}
          user={appUser}
          favoritesCount={favoritesCount}
          bookmarksCount={bookmarksCount}
          onUserUpdated={(updated) => setAppUser(updated)}
          onSignedOut={handleSignedOut}
        />
      )}

      {/* 4c. Post-Adhan Dua Reminder Modal */}
      <PostAdhanDuaModal
        isOpen={Boolean(postDuaPrayerName)}
        prayerName={postDuaPrayerName || ''}
        selectedDuaId={settings.postAdhanDua.selectedDuaId}
        onClose={() => setPostDuaPrayerName(null)}
        onOpenSettings={() => handleNavigateSection('settings')}
      />

      {/* 4d. Daily Quran Wird Reminder Modal */}
      <QuranWirdReminderModal
        isOpen={isWirdModalOpen}
        lastRead={lastRead}
        onGoToLastPage={() => {
          setIsWirdModalOpen(false);
          setFocusedSurah(lastRead.surahNumber);
          handleNavigateSection('quran');
        }}
        onClose={() => setIsWirdModalOpen(false)}
      />

      {/* 5. Fixed Bottom Navigation (Hidden automatically inside Noor section) */}
      {!isInNoorSection && (
        <BottomNav
          currentTab={currentTab}
          onSelectTab={handleSelectBottomTab}
        />
      )}
    </div>
  );
}
