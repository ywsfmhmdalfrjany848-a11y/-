import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Coins,
  Gift,
  Heart,
  History,
  Loader2,
  RotateCcw,
  Sparkles,
  Trophy,
  Wallet,
  WifiOff,
} from 'lucide-react';
import { auth } from '../services/firebase';
import { AppUser, getActiveAuthToken } from '../services/accountService';
import { toArabicDigits } from '../utils/prayerTimes';
import {
  playBeadClick,
  playCompletionChime,
  triggerCelebrationHaptic,
  triggerHaptic,
} from '../utils/audio';
import {
  enqueuePendingTaskAction,
  getClientEgyptDateStr,
  getClientEgyptTimeFormatted,
  getOfflineDailyTasksForCairoDate,
  loadOfflineTasksSnapshot,
  loadPendingTaskActions,
  OFFLINE_BONUS_REWARD_COINS,
  saveOfflineTasksSnapshot,
  syncPendingTaskActionsWithServer,
} from '../utils/offlineDailyTasks';

export interface DailyTaskItem {
  id: string;
  category: 'quran' | 'dhikr' | 'dua' | 'sunnah';
  title: string;
  description: string;
  reward: number;
  actionType: 'dhikr_counter' | 'reading_prompt';
  targetCount: number;
  promptText: string;
  promptReference?: string;
}

export interface WalletTransaction {
  id: string;
  type: 'earn_task' | 'earn_bonus' | 'spend';
  amount: number;
  title: string;
  timestampMs: number;
  dateStr: string;
}

export interface DayProgress {
  completedTasks: Record<string, boolean>;
  claimedRewards: Record<string, boolean>;
  bonusClaimed: boolean;
}

interface DailyTasksViewProps {
  appUser?: AppUser | null;
  onClose?: () => void;
  onCoinsUpdated?: (balance: number) => void;
}

interface CelebrationState {
  key: number;
  amount: number;
  isBonus: boolean;
}

const SPARKLE_OFFSETS = [
  { tx: '-42px', ty: '-30px' },
  { tx: '40px', ty: '-28px' },
  { tx: '-55px', ty: '8px' },
  { tx: '54px', ty: '10px' },
  { tx: '0px', ty: '-44px' },
  { tx: '-26px', ty: '28px' },
  { tx: '28px', ty: '26px' },
];

export const DailyTasksView: React.FC<DailyTasksViewProps> = ({
  appUser,
  onClose,
  onCoinsUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<'tasks' | 'wallet'>('tasks');
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [dateStr, setDateStr] = useState<string>('');
  const [cairoTime, setCairoTime] = useState<string>('');
  const [tasks, setTasks] = useState<DailyTaskItem[]>([]);
  const [progress, setProgress] = useState<DayProgress>({
    completedTasks: {},
    claimedRewards: {},
    bonusClaimed: false,
  });

  const [coinsBalance, setCoinsBalance] = useState<number>(0);
  const [displayBalance, setDisplayBalance] = useState<number>(0);
  const [totalEarnings, setTotalEarnings] = useState<number>(0);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [bonusReward, setBonusReward] = useState<number>(50);

  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [tapCounts, setTapCounts] = useState<Record<string, number>>({});
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<CelebrationState | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);

  const activeUid = appUser?.uid || 'guest';

  const toastTimerRef = useRef<number | null>(null);
  const celebrationTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 3400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (celebrationTimerRef.current) window.clearTimeout(celebrationTimerRef.current);
    };
  }, []);

  // Smooth count-up animation for coin balance
  useEffect(() => {
    if (displayBalance === coinsBalance) return;
    const diff = coinsBalance - displayBalance;
    if (Math.abs(diff) <= 1) {
      setDisplayBalance(coinsBalance);
      return;
    }
    const step = diff > 0 ? Math.max(1, Math.ceil(diff / 8)) : Math.min(-1, Math.floor(diff / 8));
    const timer = window.setTimeout(() => {
      setDisplayBalance((prev) => prev + step);
    }, 28);
    return () => window.clearTimeout(timer);
  }, [coinsBalance, displayBalance]);

  const getToken = useCallback(async (): Promise<string | null> => {
    return (await getActiveAuthToken()) || (await auth.currentUser?.getIdToken()) || null;
  }, []);

  const refreshOfflineView = useCallback(async () => {
    const todayCairo = getClientEgyptDateStr();
    const cairoNow = getClientEgyptTimeFormatted();
    const snapshot = loadOfflineTasksSnapshot(activeUid);
    const todaysTasks =
      snapshot?.tasksByDate?.[todayCairo]?.length
        ? snapshot.tasksByDate[todayCairo]
        : await getOfflineDailyTasksForCairoDate(todayCairo);
    const dayProg: DayProgress = snapshot?.progressByDate?.[todayCairo] || {
      completedTasks: {},
      claimedRewards: {},
      bonusClaimed: false,
    };

    const offlineBalance = snapshot?.coinsBalance ?? 0;
    const offlineEarnings = snapshot?.totalEarnings ?? offlineBalance;
    const offlineTxs = snapshot?.transactions ?? [];
    const offlineBonus = snapshot?.bonusReward ?? OFFLINE_BONUS_REWARD_COINS;

    setDateStr(todayCairo);
    setCairoTime(cairoNow);
    setTasks(todaysTasks);
    setProgress(dayProg);
    setCoinsBalance(offlineBalance);
    setDisplayBalance(offlineBalance);
    onCoinsUpdated?.(offlineBalance);
    setTotalEarnings(offlineEarnings);
    setTransactions(offlineTxs);
    setBonusReward(offlineBonus);
    setPendingSyncCount(loadPendingTaskActions(activeUid).length);

    saveOfflineTasksSnapshot(activeUid, {
      coinsBalance: offlineBalance,
      totalEarnings: offlineEarnings,
      transactions: offlineTxs,
      progressByDate: {
        ...(snapshot?.progressByDate || {}),
        [todayCairo]: dayProg,
      },
      tasksByDate: {
        ...(snapshot?.tasksByDate || {}),
        [todayCairo]: todaysTasks,
      },
      bonusReward: offlineBonus,
      updatedAt: Date.now(),
    });
  }, [activeUid, onCoinsUpdated]);

  const fetchTasksStatus = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const snapshotBefore = loadOfflineTasksSnapshot(activeUid);

    try {
      const token = await getToken();
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOfflineMode(true);
        await refreshOfflineView();
        return;
      }

      if (token) {
        await syncPendingTaskActionsWithServer(activeUid, token);
      }

      const res = await fetch('/api/tasks/status', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        if (res.status === 401 && !token) {
          throw new Error('يرجى تسجيل الدخول لحفظ التقدم والمكافآت');
        }
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'تعذر تحميل بيانات المهام اليومية');
      }
      const data = (await res.json()) as {
        dateStr: string;
        cairoTime?: string;
        tasks: DailyTaskItem[];
        progress: DayProgress;
        coinsBalance: number;
        totalEarnings: number;
        transactions: WalletTransaction[];
        bonusReward: number;
      };

      const nextProg = data.progress || { completedTasks: {}, claimedRewards: {}, bonusClaimed: false };
      setIsOfflineMode(false);
      setDateStr(data.dateStr);
      setCairoTime(data.cairoTime || '');
      setTasks(data.tasks || []);
      setProgress(nextProg);
      setCoinsBalance(data.coinsBalance || 0);
      setDisplayBalance(data.coinsBalance || 0);
      onCoinsUpdated?.(data.coinsBalance || 0);
      setTotalEarnings(data.totalEarnings || 0);
      setTransactions(data.transactions || []);
      setBonusReward(data.bonusReward || 50);
      setPendingSyncCount(loadPendingTaskActions(activeUid).length);

      saveOfflineTasksSnapshot(activeUid, {
        coinsBalance: data.coinsBalance || 0,
        totalEarnings: data.totalEarnings || 0,
        transactions: data.transactions || [],
        progressByDate: {
          ...(snapshotBefore?.progressByDate || {}),
          [data.dateStr]: nextProg,
        },
        tasksByDate: {
          ...(snapshotBefore?.tasksByDate || {}),
          [data.dateStr]: data.tasks || [],
        },
        bonusReward: data.bonusReward || 50,
        updatedAt: Date.now(),
      });
    } catch (err) {
      // Fall back cleanly to full offline Daily Tasks mode if network fails or server is unreachable
      if (err instanceof TypeError || (typeof navigator !== 'undefined' && !navigator.onLine)) {
        setIsOfflineMode(true);
        await refreshOfflineView();
      } else {
        // Even on transient 5xx, allow offline mode if user has local snapshot or offline generator
        setIsOfflineMode(true);
        await refreshOfflineView();
      }
    } finally {
      setLoading(false);
    }
  }, [activeUid, getToken, onCoinsUpdated, refreshOfflineView]);

  useEffect(() => {
    void fetchTasksStatus();
  }, [fetchTasksStatus]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOfflineMode(false);
      void fetchTasksStatus();
    };
    const handleOffline = () => {
      setIsOfflineMode(true);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [fetchTasksStatus]);

  const applyOfflineComplete = useCallback(
    (task: DailyTaskItem, countValue: number) => {
      const todayCairo = dateStr || getClientEgyptDateStr();
      const snapshot = loadOfflineTasksSnapshot(activeUid);
      const nextProgress: DayProgress = {
        ...progress,
        completedTasks: { ...progress.completedTasks, [task.id]: true },
      };

      setProgress(nextProgress);
      enqueuePendingTaskAction(activeUid, {
        type: 'complete',
        dateStr: todayCairo,
        taskId: task.id,
        count: countValue,
      });
      setPendingSyncCount(loadPendingTaskActions(activeUid).length);

      saveOfflineTasksSnapshot(activeUid, {
        coinsBalance,
        totalEarnings,
        transactions,
        progressByDate: {
          ...(snapshot?.progressByDate || {}),
          [todayCairo]: nextProgress,
        },
        tasksByDate: {
          ...(snapshot?.tasksByDate || {}),
          [todayCairo]: tasks,
        },
        bonusReward,
        updatedAt: Date.now(),
      });

      setIsOfflineMode(true);
      setExpandedTaskId(null);
      playCompletionChime();
      triggerCelebrationHaptic();
      showToast('أحسنت! تم حفظ إتمام المهمة بدون إنترنت، يمكنك استلام المكافأة الآن');
    },
    [activeUid, bonusReward, coinsBalance, dateStr, progress, showToast, tasks, totalEarnings, transactions]
  );

  const handleCompleteTask = useCallback(
    async (task: DailyTaskItem, countValue: number) => {
      setCompletingId(task.id);
      try {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          applyOfflineComplete(task, countValue);
          return;
        }
        const token = await getToken();
        const res = await fetch('/api/tasks/complete', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ taskId: task.id, count: countValue }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          error?: string;
          progress?: DayProgress;
        };
        if (!res.ok || !json.success) {
          if (res.status >= 500) {
            applyOfflineComplete(task, countValue);
            return;
          }
          throw new Error(json.error || 'تعذر تسجيل إتمام المهمة');
        }
        const nextProgress = json.progress || {
          ...progress,
          completedTasks: { ...progress.completedTasks, [task.id]: true },
        };
        setProgress(nextProgress);

        const todayCairo = dateStr || getClientEgyptDateStr();
        const snapshot = loadOfflineTasksSnapshot(activeUid);
        saveOfflineTasksSnapshot(activeUid, {
          coinsBalance,
          totalEarnings,
          transactions,
          progressByDate: {
            ...(snapshot?.progressByDate || {}),
            [todayCairo]: nextProgress,
          },
          tasksByDate: {
            ...(snapshot?.tasksByDate || {}),
            [todayCairo]: tasks,
          },
          bonusReward,
          updatedAt: Date.now(),
        });

        setExpandedTaskId(null);
        playCompletionChime();
        triggerCelebrationHaptic();
        showToast('أحسنت! أتممت المهمة بنجاح، يمكنك الآن استلام المكافأة');
      } catch (err) {
        if (err instanceof TypeError || (typeof navigator !== 'undefined' && !navigator.onLine)) {
          applyOfflineComplete(task, countValue);
        } else {
          showToast(err instanceof Error ? err.message : 'تعذر إتمام المهمة');
        }
      } finally {
        setCompletingId(null);
      }
    },
    [
      activeUid,
      applyOfflineComplete,
      bonusReward,
      coinsBalance,
      dateStr,
      getToken,
      progress,
      showToast,
      tasks,
      totalEarnings,
      transactions,
    ]
  );

  const handleTapCounterTask = (task: DailyTaskItem) => {
    if (completingId === task.id || progress.completedTasks[task.id]) return;
    playBeadClick();
    triggerHaptic(18);
    const current = tapCounts[task.id] || 0;
    const next = current + 1;
    setTapCounts((prev) => ({ ...prev, [task.id]: next }));
    if (next >= task.targetCount) {
      void handleCompleteTask(task, next);
    }
  };

  const applyOfflineClaim = (taskId: string) => {
    const todayCairo = dateStr || getClientEgyptDateStr();
    let gained = 0;
    let rewardTitle = '';

    if (taskId === 'bonus') {
      if (progress.bonusClaimed) {
        showToast('تم استلام مكافأة إتمام جميع المهام مسبقاً اليوم');
        return;
      }
      const allDone = tasks.length > 0 && tasks.every((t) => Boolean(progress.completedTasks[t.id]));
      if (!allDone) {
        showToast('يجب إتمام جميع المهام اليومية أولاً للحصول على المكافأة الكبرى');
        return;
      }
      gained = bonusReward;
      rewardTitle = 'مكافأة إتمام جميع المهام اليومية 🏆';
    } else {
      const foundTask = tasks.find((t) => t.id === taskId);
      if (!foundTask) return;
      if (!progress.completedTasks[taskId]) {
        showToast('يجب إتمام المهمة أولاً قبل استلام المكافأة');
        return;
      }
      if (progress.claimedRewards[taskId]) {
        showToast('تم استلام مكافأة هذه المهمة مسبقاً اليوم');
        return;
      }
      gained = foundTask.reward;
      rewardTitle = foundTask.title;
    }

    const nextProgress: DayProgress =
      taskId === 'bonus'
        ? { ...progress, bonusClaimed: true }
        : {
            ...progress,
            claimedRewards: { ...progress.claimedRewards, [taskId]: true },
          };

    const nextBalance = coinsBalance + gained;
    const nextEarnings = totalEarnings + gained;
    const nextTx: WalletTransaction = {
      id: `tx_offline_${Date.now()}`,
      type: taskId === 'bonus' ? 'earn_bonus' : 'earn_task',
      amount: gained,
      title: rewardTitle,
      timestampMs: Date.now(),
      dateStr: todayCairo,
    };
    const nextTransactions = [nextTx, ...transactions].slice(0, 200);

    setProgress(nextProgress);
    setCoinsBalance(nextBalance);
    onCoinsUpdated?.(nextBalance);
    setTotalEarnings(nextEarnings);
    setTransactions(nextTransactions);
    setIsOfflineMode(true);

    enqueuePendingTaskAction(activeUid, {
      type: 'claim',
      dateStr: todayCairo,
      taskId,
    });
    setPendingSyncCount(loadPendingTaskActions(activeUid).length);

    const snapshot = loadOfflineTasksSnapshot(activeUid);
    saveOfflineTasksSnapshot(activeUid, {
      coinsBalance: nextBalance,
      totalEarnings: nextEarnings,
      transactions: nextTransactions,
      progressByDate: {
        ...(snapshot?.progressByDate || {}),
        [todayCairo]: nextProgress,
      },
      tasksByDate: {
        ...(snapshot?.tasksByDate || {}),
        [todayCairo]: tasks,
      },
      bonusReward,
      updatedAt: Date.now(),
    });

    playCompletionChime();
    triggerCelebrationHaptic();
    setCelebration({
      key: Date.now(),
      amount: gained,
      isBonus: taskId === 'bonus',
    });
    if (celebrationTimerRef.current) window.clearTimeout(celebrationTimerRef.current);
    celebrationTimerRef.current = window.setTimeout(() => {
      setCelebration(null);
    }, 1800);

    showToast(`أُضيفت ${toArabicDigits(gained)} عملة لمحفظتك المحلية (ستُزامن تلقائياً عند الاتصال) ✓`);
  };

  const handleClaimReward = async (taskId: string) => {
    setClaimingId(taskId);
    try {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        applyOfflineClaim(taskId);
        return;
      }
      const token = await getToken();
      const res = await fetch('/api/tasks/claim', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ taskId }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        rewardAmount?: number;
        coinsBalance?: number;
        totalEarnings?: number;
        progress?: DayProgress;
        transactions?: WalletTransaction[];
      };
      if (!res.ok || !json.success) {
        if (res.status >= 500) {
          applyOfflineClaim(taskId);
          return;
        }
        throw new Error(json.error || 'تعذر استلام المكافأة');
      }

      const gained = json.rewardAmount || 0;
      const nextBalance = json.coinsBalance ?? coinsBalance;
      const nextEarnings = json.totalEarnings ?? totalEarnings;
      const nextProgress = json.progress || progress;
      const nextTransactions = json.transactions || transactions;

      setCoinsBalance(nextBalance);
      onCoinsUpdated?.(nextBalance);
      setTotalEarnings(nextEarnings);
      setProgress(nextProgress);
      setTransactions(nextTransactions);

      const todayCairo = dateStr || getClientEgyptDateStr();
      const snapshot = loadOfflineTasksSnapshot(activeUid);
      saveOfflineTasksSnapshot(activeUid, {
        coinsBalance: nextBalance,
        totalEarnings: nextEarnings,
        transactions: nextTransactions,
        progressByDate: {
          ...(snapshot?.progressByDate || {}),
          [todayCairo]: nextProgress,
        },
        tasksByDate: {
          ...(snapshot?.tasksByDate || {}),
          [todayCairo]: tasks,
        },
        bonusReward,
        updatedAt: Date.now(),
      });

      playCompletionChime();
      triggerCelebrationHaptic();

      setCelebration({
        key: Date.now(),
        amount: gained,
        isBonus: taskId === 'bonus',
      });
      if (celebrationTimerRef.current) window.clearTimeout(celebrationTimerRef.current);
      celebrationTimerRef.current = window.setTimeout(() => {
        setCelebration(null);
      }, 1800);

      showToast(
        taskId === 'bonus'
          ? `مبارك الإنجاز الكلي! أُضيفت ${toArabicDigits(gained)} عملة إلى محفظتك`
          : `تمت إضافة ${toArabicDigits(gained)} عملة إلى محفظتك بنجاح`
      );
    } catch (err) {
      if (err instanceof TypeError || (typeof navigator !== 'undefined' && !navigator.onLine)) {
        applyOfflineClaim(taskId);
      } else {
        showToast(err instanceof Error ? err.message : 'تعذر استلام المكافأة حالياً');
      }
    } finally {
      setClaimingId(null);
    }
  };

  const completedTasksCount = useMemo(
    () => tasks.filter((t) => Boolean(progress.completedTasks[t.id])).length,
    [tasks, progress.completedTasks]
  );
  const allTasksCompleted = tasks.length > 0 && completedTasksCount === tasks.length;
  const remainingForBonus = Math.max(0, tasks.length - completedTasksCount);
  const completionPct = tasks.length > 0 ? Math.round((completedTasksCount / tasks.length) * 100) : 0;

  const renderCategoryIcon = (category: DailyTaskItem['category']) => {
    switch (category) {
      case 'quran':
        return <BookOpen className="w-5 h-5" />;
      case 'dhikr':
        return <RotateCcw className="w-5 h-5" />;
      case 'dua':
        return <Heart className="w-5 h-5" />;
      default:
        return <Award className="w-5 h-5" />;
    }
  };

  return (
    <div className="space-y-5 pb-28 pt-1 max-w-3xl mx-auto">
      {/* Crisp Reward Toast */}
      {toastMsg && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] bg-emerald-950 text-amber-200 font-bold text-xs sm:text-sm px-5 py-3 rounded-2xl shadow-2xl text-center border border-amber-400/50 animate-task-enter"
        >
          {toastMsg}
        </div>
      )}

      {/* Top Navigation Row */}
      <div className="flex items-center justify-between gap-2 px-1">
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold hover:border-amber-400/60 active:scale-95 transition-transform duration-150 shadow-sm cursor-pointer"
          >
            <ArrowRight className="w-4 h-4 text-emerald-700 dark:text-amber-400" />
            <span>الرئيسية</span>
          </button>
        ) : (
          <div />
        )}

        <div className="inline-flex items-center rounded-xl bg-slate-200/70 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'tasks'
                ? 'bg-emerald-800 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Gift className="w-3.5 h-3.5" />
            <span>المهام اليومية</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('wallet')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'wallet'
                ? 'bg-emerald-800 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>المحفظة</span>
          </button>
        </div>
      </div>

      {/* Top Islamic Identity Hero & Live Coin Balance */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-900 via-teal-950 to-slate-950 text-white shadow-2xl p-5 sm:p-7 border border-amber-400/35">
        <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
        <div className="absolute -top-16 -left-16 w-56 h-56 rounded-full bg-[radial-gradient(circle,rgba(251,191,36,0.22),transparent_70%)] pointer-events-none" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="text-center sm:text-right min-w-0">
            <p className="text-xs font-semibold text-amber-300 tracking-wide mb-1.5 tabular-nums">
              توقيت القاهرة {dateStr ? `· ${toArabicDigits(dateStr)}` : ''}
              {cairoTime ? ` · ${cairoTime}` : ''}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-cairo text-white">
              المهام اليومية ومحفظة العملات
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/90 mt-1.5 max-w-md mx-auto sm:mx-0">
              {appUser?.name ? `مرحباً ${appUser.name} · ` : ''}
              أتمم المهام المتجددة يومياً، اجمع العملات واحصل على مكافأة الإنجاز الكلي
            </p>
          </div>

          {/* Wallet Balance Anchor with Celebration Sparkles */}
          <div className="relative flex flex-col items-center sm:items-end shrink-0">
            {celebration && (
              <div key={celebration.key} className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
                {SPARKLE_OFFSETS.map((offset, idx) => (
                  <span
                    key={idx}
                    style={
                      {
                        '--tx': offset.tx,
                        '--ty': offset.ty,
                      } as React.CSSProperties
                    }
                    className="absolute w-2.5 h-2.5 rounded-full bg-amber-300 shadow-sm animate-coin-sparkle"
                  />
                ))}
                <span className="animate-coin-float -top-6 relative text-sm sm:text-base font-extrabold text-amber-300 drop-shadow-md tabular-nums">
                  +{toArabicDigits(celebration.amount)} عملة
                </span>
              </div>
            )}

            <div className="bg-black/35 backdrop-blur-md border border-amber-400/45 rounded-2xl px-5 py-3.5 text-center min-w-[175px] shadow-xl">
              <span className="text-[11px] text-emerald-200 block">رصيد العملات الحالي</span>
              <div className="flex items-center justify-center gap-2 text-3xl font-extrabold text-amber-300 mt-0.5 tabular-nums">
                <Coins className="w-6 h-6 text-amber-400 shrink-0" />
                <span>{toArabicDigits(displayBalance)}</span>
              </div>
              <div className="text-[11px] text-emerald-200/85 mt-1 tabular-nums">
                إجمالي الأرباح · {toArabicDigits(totalEarnings)} عملة
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Offline Mode Indicator Banner (when working without internet) */}
      {(isOfflineMode || pendingSyncCount > 0) && (
        <div className="rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/50 border border-emerald-300/70 dark:border-emerald-700/50 px-4 py-2.5 flex items-center justify-between gap-2 flex-wrap text-xs font-bold text-emerald-900 dark:text-emerald-200">
          <div className="flex items-center gap-2 min-w-0">
            <WifiOff className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>
              {isOfflineMode
                ? 'القسم يعمل الآن بدون إنترنت — مهامك وعملاتك محفوظة وستُزامن تلقائياً عند عودة الاتصال'
                : `يوجد ${toArabicDigits(pendingSyncCount)} عمليات بانتظار المزامنة مع الخادم`}
            </span>
          </div>
          {!isOfflineMode && pendingSyncCount > 0 && (
            <button
              type="button"
              onClick={() => void fetchTasksStatus()}
              className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-bold shrink-0"
            >
              مزامنة الآن
            </button>
          )}
        </div>
      )}

      {/* Main Content */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-600 dark:text-slate-300">
          <Loader2 className="w-9 h-9 animate-spin text-amber-500" />
          <p className="text-xs font-bold">جاري مزامنة مهام اليوم ومحفظتك...</p>
        </div>
      ) : errorMsg ? (
        <div className="islamic-card p-6 text-center space-y-3">
          <p className="text-sm font-bold text-rose-600 dark:text-rose-400">{errorMsg}</p>
          <button
            type="button"
            onClick={() => void fetchTasksStatus()}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : activeTab === 'tasks' ? (
        <>
          {/* Daily Completion Percentage Progress Bar */}
          <section className="islamic-card p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  شريط التقدم اليومي
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 tabular-nums">
                  المهام المكتملة اليوم: {toArabicDigits(completedTasksCount)} من {toArabicDigits(tasks.length)} مهام
                </p>
              </div>
              <div className="text-left shrink-0">
                <span className="text-xl sm:text-2xl font-extrabold text-emerald-700 dark:text-amber-400 tabular-nums">
                  {toArabicDigits(completionPct)}٪
                </span>
              </div>
            </div>

            <div
              role="progressbar"
              aria-valuenow={completionPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="نسبة المهام المكتملة لليوم"
              className="w-full h-3.5 rounded-full bg-slate-200/90 dark:bg-slate-800 overflow-hidden p-0.5"
            >
              <div
                className="h-full rounded-full bg-gradient-to-l from-amber-400 via-amber-500 to-emerald-600 transition-all duration-500 ease-out"
                style={{ width: `${completionPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span>
                {completionPct === 100
                  ? 'ما شاء الله! أتممت جميع مهامك اليومية بنجاح'
                  : completionPct >= 50
                  ? 'إنجاز رائع، واصل لإكمال باقي المهام والحصول على المكافأة الكبرى'
                  : 'ابدأ بإتمام مهامك اليومية لرفع نسبة الإنجاز وجمع العملات'}
              </span>
              <span className="tabular-nums shrink-0 mr-2">
                {toArabicDigits(remainingForBonus)} متبقية
              </span>
            </div>
          </section>

          {/* Grand Bonus Card 🏆 */}
          <section className="rounded-3xl bg-gradient-to-l from-amber-500 via-amber-400 to-yellow-500 text-emerald-950 p-5 sm:p-6 shadow-lg relative overflow-hidden border border-amber-300 transition-all duration-200 ease-out hover:-translate-y-1 hover:shadow-xl">
            <div className="absolute inset-0 bg-islamic-pattern opacity-10 pointer-events-none" />
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 text-right">
                <div className="w-12 h-12 rounded-2xl bg-emerald-950/12 border border-emerald-950/20 text-emerald-950 flex items-center justify-center shrink-0">
                  <Trophy className="w-6 h-6 text-emerald-950" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold font-cairo text-emerald-950">
                    مكافأة إتمام جميع مهام اليوم 🏆 · +{toArabicDigits(bonusReward)} عملة
                  </h2>
                  <p className="text-xs text-emerald-950/85 mt-0.5 tabular-nums">
                    {progress.bonusClaimed
                      ? 'تم تحقيق الإنجاز الكامل واستلام المكافأة الكبرى اليوم'
                      : allTasksCompleted
                      ? 'أكملت جميع المهام! استلم مكافأتك الإضافية الآن'
                      : `أكمل ${toArabicDigits(remainingForBonus)} مهام متبقية لفتح المكافأة الإضافية`}
                  </p>
                </div>
              </div>

              <div className="shrink-0">
                {progress.bonusClaimed ? (
                  <div className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-950 text-amber-300 text-xs font-extrabold shadow-sm">
                    <CheckCircle2 className="w-4 h-4 text-amber-400" />
                    <span>تم استلام المكافأة الكبرى</span>
                  </div>
                ) : allTasksCompleted ? (
                  <button
                    type="button"
                    disabled={claimingId === 'bonus'}
                    onClick={() => void handleClaimReward('bonus')}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-950 hover:bg-emerald-900 active:scale-95 text-amber-300 font-extrabold text-xs flex items-center gap-2 shadow-lg transition-transform duration-150 cursor-pointer"
                  >
                    {claimingId === 'bonus' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>جاري الإضافة...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-amber-300" />
                        <span>استلام المكافأة الكبرى</span>
                      </>
                    )}
                  </button>
                ) : (
                  <div className="text-xs font-extrabold text-emerald-950/90 tabular-nums">
                    {toArabicDigits(completedTasksCount)} / {toArabicDigits(tasks.length)} مكتملة
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Daily Rotating Tasks List */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 px-1">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                مهام اليوم المتجددة
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                تتجدد تلقائياً ١٢:٠٠ ص بتوقيت مصر
              </span>
            </div>

            {tasks.map((task) => {
              const isCompleted = Boolean(progress.completedTasks[task.id]);
              const isClaimed = Boolean(progress.claimedRewards[task.id]);
              const isExpanded = expandedTaskId === task.id;
              const currentTaps = tapCounts[task.id] || 0;

              return (
                <div
                  key={task.id}
                  className={`islamic-card p-4 sm:p-5 transform-gpu transition-all duration-200 ease-out hover:-translate-y-1.5 hover:shadow-xl hover:shadow-amber-500/10 dark:hover:shadow-black/50 hover:border-amber-400/60 dark:hover:border-amber-400/50 focus-within:-translate-y-1 group ${
                    isClaimed
                      ? 'bg-emerald-50/45 dark:bg-emerald-950/25 border-emerald-500/30'
                      : ''
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 transition-transform duration-200 group-hover:scale-105 ${
                          isClaimed
                            ? 'bg-emerald-700 text-white'
                            : isCompleted
                            ? 'bg-amber-500 text-emerald-950'
                            : 'bg-slate-100 dark:bg-slate-800 text-emerald-800 dark:text-amber-300 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {isClaimed ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : (
                          renderCategoryIcon(task.category)
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                            {task.title}
                          </h3>
                          <span className="text-xs font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                            · +{toArabicDigits(task.reward)} عملة
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                          {task.description}
                        </p>
                      </div>
                    </div>

                    {/* Action / Claim Button */}
                    <div className="shrink-0 flex items-center justify-end">
                      {isClaimed ? (
                        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 px-2 py-2">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>تم استلام المكافأة</span>
                        </div>
                      ) : isCompleted ? (
                        <button
                          type="button"
                          disabled={claimingId === task.id}
                          onClick={() => void handleClaimReward(task.id)}
                          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 text-emerald-950 font-extrabold text-xs flex items-center gap-2 shadow-md transition-transform duration-150 cursor-pointer"
                        >
                          {claimingId === task.id ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>جاري الإضافة...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-4 h-4" />
                              <span>استلام المكافأة</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedTaskId((prev) => (prev === task.id ? null : task.id))
                          }
                          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-transform duration-150 cursor-pointer"
                        >
                          <span>{isExpanded ? 'إخفاء' : 'أداء المهمة'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Interactive Task Execution Workspace */}
                  {isExpanded && !isCompleted && (
                    <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4 animate-task-enter">
                      <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-amber-500/20 text-center space-y-2">
                        <p className="font-quran text-lg sm:text-xl leading-loose text-emerald-950 dark:text-emerald-100">
                          {task.promptText}
                        </p>
                        {task.promptReference && (
                          <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                            {task.promptReference}
                          </p>
                        )}
                      </div>

                      {task.actionType === 'dhikr_counter' ? (
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                          <div className="w-full sm:flex-1 space-y-1.5">
                            <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 tabular-nums">
                              <span>التقدم الحالي</span>
                              <span>
                                {toArabicDigits(currentTaps)} / {toArabicDigits(task.targetCount)}
                              </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <div
                                className="h-full bg-amber-500 rounded-full transition-all duration-150"
                                style={{
                                  width: `${Math.min(100, Math.round((currentTaps / task.targetCount) * 100))}%`,
                                }}
                              />
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={completingId === task.id}
                            onClick={() => handleTapCounterTask(task)}
                            className="w-full sm:w-auto min-h-[48px] px-7 py-3 rounded-xl bg-emerald-700 hover:bg-emerald-600 active:scale-95 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition-transform duration-100 cursor-pointer select-none"
                          >
                            {completingId === task.id ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>جاري الحفظ...</span>
                              </>
                            ) : (
                              <span>
                                احتساب ({toArabicDigits(currentTaps + 1)} / {toArabicDigits(task.targetCount)})
                              </span>
                            )}
                          </button>
                        </div>
                      ) : (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={completingId === task.id}
                            onClick={() => void handleCompleteTask(task, 1)}
                            className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 active:scale-95 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-md transition-transform duration-150 cursor-pointer"
                          >
                            {completingId === task.id ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                <span>جاري تسجيل الإتمام...</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-4 h-4" />
                                <span>أتممت المهمة بخشوع</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </>
      ) : (
        /* Dedicated Coins Wallet & Transactions View */
        <section className="space-y-4 animate-task-enter">
          {/* Wallet Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="islamic-card p-5 text-center space-y-1">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                الرصيد الحالي
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                {toArabicDigits(coinsBalance)}
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">عملة متاحة</span>
            </div>

            <div className="islamic-card p-5 text-center space-y-1">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                إجمالي الأرباح
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                {toArabicDigits(totalEarnings)}
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                منذ إنشاء المحفظة
              </span>
            </div>

            <div className="islamic-card p-5 text-center space-y-1">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                إنجاز اليوم
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                {toArabicDigits(completedTasksCount)} / {toArabicDigits(tasks.length)}
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                مهام منجزة اليوم
              </span>
            </div>
          </div>

          {/* Transaction History */}
          <div className="islamic-card p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-amber-500" />
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  سجل المعاملات
                </h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {toArabicDigits(transactions.length)} عملية
              </span>
            </div>

            {transactions.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <Coins className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  لا توجد معاملات مسجلة بعد — أتمم مهمتك الأولى لبدء جمع العملات
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {transactions.map((tx) => (
                  <div key={tx.id} className="py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          tx.type === 'earn_bonus'
                            ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                            : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {tx.type === 'earn_bonus' ? (
                          <Trophy className="w-4 h-4" />
                        ) : (
                          <Coins className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                          {tx.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {toArabicDigits(tx.dateStr)} ·{' '}
                          {new Date(tx.timestampMs).toLocaleTimeString('ar-EG', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </div>

                    <span className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                      +{toArabicDigits(tx.amount)} عملة
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
