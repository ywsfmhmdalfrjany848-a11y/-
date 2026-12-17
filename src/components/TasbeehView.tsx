import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  RotateCcw,
  Volume2,
  VolumeX,
  Smartphone,
  Sparkles,
  Check,
  ChevronDown,
  Target,
  BarChart3,
  Award,
  ShoppingBag,
  Coins,
  Search,
  Lock,
  CheckCircle2,
  X,
  Hand,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  CartesianGrid,
  Cell,
} from 'recharts';
import { toArabicDigits } from '../utils/prayerTimes';
import {
  playBeadClick,
  triggerHaptic,
  playCompletionChime,
  triggerCelebrationHaptic,
} from '../utils/audio';
import {
  loadTasbeehData,
  saveTasbeehData,
  TasbeehData,
  getTodayDateStr,
} from '../utils/storage';
import {
  BEAD_SHAPE_LABELS,
  BEAD_TIER_LABELS,
  BeadShape,
  BeadTier,
  FREE_STARTER_TASBEEH_ID,
  getTasbeehSkinById,
  TASBEEH_CATALOG,
  TasbeehSkin,
} from '../data/tasbeehCatalog';
import { TasbeehBeadSvg } from './TasbeehBeadSvg';
import { RealisticEgyptianTasbeeh } from './RealisticEgyptianTasbeeh';
import { AppUser, getActiveAuthToken } from '../services/accountService';
import {
  enqueuePendingTaskAction,
  getClientEgyptDateStr,
  loadOfflineTasksSnapshot,
  OFFLINE_BONUS_REWARD_COINS,
  saveOfflineTasksSnapshot,
} from '../utils/offlineDailyTasks';
import { grantJannahTasbeeh100 } from '../utils/jannahStorage';

interface TasbeehViewProps {
  appUser?: AppUser | null;
  coinsBalance?: number;
  onCoinsUpdated?: (newBalance: number) => void;
  onOpenDailyTasks?: () => void;
}

export const TasbeehView: React.FC<TasbeehViewProps> = ({
  appUser,
  coinsBalance: externalCoinsBalance = 0,
  onCoinsUpdated,
  onOpenDailyTasks,
}) => {
  const [data, setData] = useState<TasbeehData>(loadTasbeehData);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [vibrateEnabled, setVibrateEnabled] = useState<boolean>(true);
  const [showDhikrMenu, setShowDhikrMenu] = useState<boolean>(false);
  const [showGoalModal, setShowGoalModal] = useState<boolean>(false);
  const [showStoreModal, setShowStoreModal] = useState<boolean>(false);
  const [customGoalInput, setCustomGoalInput] = useState<string>(
    data.dailyGoal.toString()
  );
  const [goalCelebrated, setGoalCelebrated] = useState<boolean>(false);

  // String-of-beads slide animation tick
  const [slidePulseKey, setSlidePulseKey] = useState<number>(0);
  const [isBeadSliding, setIsBeadSliding] = useState<boolean>(false);
  const slideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Store state
  const [storeSearch, setStoreSearch] = useState<string>('');
  const [storeFilterMode, setStoreFilterMode] = useState<'all' | 'owned'>('all');
  const [storeTierFilter, setStoreTierFilter] = useState<'all' | BeadTier>('all');
  const [storeShapeFilter, setStoreShapeFilter] = useState<'all' | BeadShape>('all');
  const [localCoins, setLocalCoins] = useState<number>(externalCoinsBalance);
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [storeNotice, setStoreNotice] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setLocalCoins(externalCoinsBalance);
  }, [externalCoinsBalance]);

  // Sync owned & equipped tasbeeh from server/offline snapshot on mount
  useEffect(() => {
    const uid = appUser?.uid || 'guest';
    const snap = loadOfflineTasksSnapshot(uid);
    if (snap) {
      if (typeof snap.coinsBalance === 'number') {
        setLocalCoins(snap.coinsBalance);
      }
      if (Array.isArray(snap.ownedTasbeehIds) && snap.ownedTasbeehIds.length > 0) {
        setData((prev) => ({
          ...prev,
          ownedTasbeehIds: Array.from(
            new Set([
              FREE_STARTER_TASBEEH_ID,
              ...(prev.ownedTasbeehIds || []),
              ...snap.ownedTasbeehIds!,
            ])
          ),
          equippedTasbeehId: snap.equippedTasbeehId || prev.equippedTasbeehId || FREE_STARTER_TASBEEH_ID,
        }));
      }
    }
  }, [appUser?.uid]);

  const dhikrOptions = [
    { title: 'سبحان الله', virtue: 'تغرس لك نخلة في الجنة' },
    { title: 'الحمد لله', virtue: 'تملأ الميزان بالخيرات' },
    { title: 'لا إله إلا الله', virtue: 'أفضل ما قاله النبيون، مفتاح الجنة' },
    { title: 'الله أكبر', virtue: 'أحب الكلام إلى الله تعالى' },
    { title: 'أستغفر الله وأتوب إليه', virtue: 'ممحاة للذنوب ومجلبة للرزق' },
    { title: 'لا حول ولا قوة إلا بالله', virtue: 'كنز من كنوز الجنة تحت العرش' },
    { title: 'اللهم صلّ وسلم على نبينا محمد', virtue: 'صلى الله بها عليك عشراً وحط عنك خطايا' },
    { title: 'سبحان الله وبحمده سبحان الله العظيم', virtue: 'حبيبتان إلى الرحمن ثقيلتان في الميزان' },
  ];

  const currentDhikr = dhikrOptions[data.currentDhikrIndex] || dhikrOptions[0];
  const equippedSkin = useMemo(
    () => getTasbeehSkinById(data.equippedTasbeehId),
    [data.equippedTasbeehId]
  );

  const ownedIdsSet = useMemo(
    () =>
      new Set<string>([
        FREE_STARTER_TASBEEH_ID,
        ...(data.ownedTasbeehIds || []),
      ]),
    [data.ownedTasbeehIds]
  );

  // Save changes to localStorage whenever data changes
  useEffect(() => {
    saveTasbeehData(data);
  }, [data]);

  const getHapticDuration = useCallback((): number => {
    switch (data.hapticStrength) {
      case 'subtle':
        return 18;
      case 'strong':
        return 45;
      case 'medium':
      default:
        return 28;
    }
  }, [data.hapticStrength]);

  const handleTap = useCallback(() => {
    if (soundEnabled) {
      playBeadClick();
    }
    if (vibrateEnabled) {
      triggerHaptic(getHapticDuration());
    }

    // Trigger bead slide animation along the cord
    if (slideTimerRef.current) clearTimeout(slideTimerRef.current);
    setSlidePulseKey((k) => k + 1);
    setIsBeadSliding(true);
    slideTimerRef.current = setTimeout(() => {
      setIsBeadSliding(false);
    }, 240);

    setData((prev) => {
      const nextCount = prev.count + 1;
      const nextTotalToday = prev.totalToday + 1;
      const todayStr = getTodayDateStr();

      if (nextCount === prev.target) {
        if (soundEnabled) playCompletionChime();
        if (vibrateEnabled) triggerHaptic([30, 30, 45]);
      }

      if (nextTotalToday === prev.dailyGoal && !goalCelebrated) {
        setGoalCelebrated(true);
        if (soundEnabled) playCompletionChime();
        if (vibrateEnabled) triggerCelebrationHaptic();
      }

      const updatedHistory = [...prev.history];
      const todayIndex = updatedHistory.findIndex((h) => h.date === todayStr);

      if (todayIndex >= 0) {
        updatedHistory[todayIndex] = {
          ...updatedHistory[todayIndex],
          count: nextTotalToday,
          goal: prev.dailyGoal,
        };
      } else {
        updatedHistory.push({
          date: todayStr,
          dayName: 'اليوم',
          count: nextTotalToday,
          goal: prev.dailyGoal,
        });
      }

      if (nextTotalToday > 0 && nextTotalToday % 100 === 0) {
        const res = grantJannahTasbeeh100();
        if (res.awarded) {
          setStoreNotice({ ok: true, text: res.message });
          setTimeout(() => {
            setStoreNotice((curr) => (curr?.text === res.message ? null : curr));
          }, 3400);
        }
      }

      return {
        ...prev,
        count: nextCount,
        totalToday: nextTotalToday,
        history: updatedHistory,
      };
    });
  }, [soundEnabled, vibrateEnabled, getHapticDuration, goalCelebrated]);

  // Tap ANYWHERE on the screen to slide the bead & count +1 (except interactive UI controls/modals)
  useEffect(() => {
    const handleScreenClick = (event: MouseEvent) => {
      if (showGoalModal || showStoreModal || showDhikrMenu) return;

      const target = event.target as HTMLElement | null;
      if (!target) return;

      // Ignore interactive controls (buttons, inputs, links, dropdowns, modals)
      if (
        target.closest(
          'button, a, input, select, textarea, [role="dialog"], [data-no-tasbeeh-tap="true"]'
        )
      ) {
        return;
      }

      handleTap();
    };

    document.addEventListener('click', handleScreenClick);
    return () => {
      document.removeEventListener('click', handleScreenClick);
    };
  }, [handleTap, showGoalModal, showStoreModal, showDhikrMenu]);

  useEffect(() => {
    return () => {
      if (slideTimerRef.current) clearTimeout(slideTimerRef.current);
    };
  }, []);

  const handleReset = () => {
    setData((prev) => ({ ...prev, count: 0 }));
  };

  const handleSelectDhikr = (idx: number) => {
    setData((prev) => ({ ...prev, currentDhikrIndex: idx, count: 0 }));
    setShowDhikrMenu(false);
  };

  const handleSetTarget = (target: number) => {
    setData((prev) => ({ ...prev, target, count: 0 }));
  };

  const handleSaveDailyGoal = (newGoal: number) => {
    if (newGoal <= 0) return;
    setData((prev) => {
      const todayStr = getTodayDateStr();
      const updatedHistory = prev.history.map((h) =>
        h.date === todayStr ? { ...h, goal: newGoal } : h
      );
      return {
        ...prev,
        dailyGoal: newGoal,
        history: updatedHistory,
      };
    });
    setShowGoalModal(false);
  };

  const handleHapticStrengthChange = (strength: 'subtle' | 'medium' | 'strong') => {
    setData((prev) => ({ ...prev, hapticStrength: strength }));
    const ms = strength === 'subtle' ? 18 : strength === 'strong' ? 45 : 28;
    triggerHaptic(ms);
  };

  const showNotice = (ok: boolean, text: string) => {
    setStoreNotice({ ok, text });
    setTimeout(() => {
      setStoreNotice((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  };

  const handleEquipSkin = async (skin: TasbeehSkin) => {
    if (!ownedIdsSet.has(skin.id) && skin.price > 0) return;

    setData((prev) => ({ ...prev, equippedTasbeehId: skin.id }));
    const uid = appUser?.uid || 'guest';
    const prevSnap = loadOfflineTasksSnapshot(uid);
    if (prevSnap) {
      saveOfflineTasksSnapshot(uid, {
        ...prevSnap,
        equippedTasbeehId: skin.id,
        updatedAt: Date.now(),
      });
    }
    showNotice(true, `تم تفعيل ${skin.name} على الحبل ✓`);

    if (!appUser?.uid) return;
    try {
      const token = await getActiveAuthToken();
      if (!token) return;
      const res = await fetch('/api/wallet/tasbeeh/equip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ itemId: skin.id }),
      });
      if (!res.ok) {
        enqueuePendingTaskAction(uid, {
          type: 'tasbeeh_equip',
          dateStr: getClientEgyptDateStr(),
          taskId: skin.id,
          itemId: skin.id,
        });
      }
    } catch {
      enqueuePendingTaskAction(uid, {
        type: 'tasbeeh_equip',
        dateStr: getClientEgyptDateStr(),
        taskId: skin.id,
        itemId: skin.id,
      });
    }
  };

  const handleBuySkin = async (skin: TasbeehSkin) => {
    if (buyingId) return;
    if (ownedIdsSet.has(skin.id) || skin.price === 0) {
      void handleEquipSkin(skin);
      return;
    }

    if (localCoins < skin.price) {
      showNotice(
        false,
        `رصيدك (${toArabicDigits(localCoins)}) لا يكفي — أكمل المهام اليومية لجمع ${toArabicDigits(
          skin.price - localCoins
        )} عملة`
      );
      return;
    }

    setBuyingId(skin.id);
    const uid = appUser?.uid || 'guest';
    const todayCairo = getClientEgyptDateStr();

    try {
      if (appUser?.uid && (typeof navigator === 'undefined' || navigator.onLine)) {
        const token = await getActiveAuthToken();
        if (token) {
          const res = await fetch('/api/wallet/tasbeeh/buy', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ itemId: skin.id }),
          });
          const json = (await res.json().catch(() => ({}))) as {
            success?: boolean;
            error?: string;
            coinsBalance?: number;
            totalEarnings?: number;
            transactions?: NonNullable<ReturnType<typeof loadOfflineTasksSnapshot>>['transactions'];
            ownedTasbeehIds?: string[];
            equippedTasbeehId?: string;
          };

          if (!res.ok) {
            showNotice(false, json.error || 'تعذر إتمام الشراء حالياً');
            return;
          }

          const updatedBalance =
            typeof json.coinsBalance === 'number'
              ? json.coinsBalance
              : Math.max(0, localCoins - skin.price);
          const updatedOwned = Array.isArray(json.ownedTasbeehIds)
            ? json.ownedTasbeehIds
            : Array.from(new Set([...Array.from(ownedIdsSet), skin.id]));

          setLocalCoins(updatedBalance);
          onCoinsUpdated?.(updatedBalance);
          setData((prev) => ({
            ...prev,
            ownedTasbeehIds: updatedOwned,
            equippedTasbeehId: skin.id,
          }));

          const prevSnap = loadOfflineTasksSnapshot(uid);
          saveOfflineTasksSnapshot(uid, {
            coinsBalance: updatedBalance,
            totalEarnings: json.totalEarnings ?? prevSnap?.totalEarnings ?? updatedBalance,
            transactions: json.transactions ?? prevSnap?.transactions ?? [],
            progressByDate: prevSnap?.progressByDate ?? {},
            tasksByDate: prevSnap?.tasksByDate ?? {},
            bonusReward: prevSnap?.bonusReward ?? OFFLINE_BONUS_REWARD_COINS,
            ownedTasbeehIds: updatedOwned,
            equippedTasbeehId: skin.id,
            updatedAt: Date.now(),
          });

          if (soundEnabled) playCompletionChime();
          if (vibrateEnabled) triggerCelebrationHaptic();
          showNotice(true, `مبارك! تم شراء وتفعيل ${skin.name} ✓`);
          return;
        }
      }

      // Offline / local immediate purchase + sync queue when back online
      const nextBalance = Math.max(0, localCoins - skin.price);
      const nextOwned = Array.from(new Set([...Array.from(ownedIdsSet), skin.id]));
      const prevSnap = loadOfflineTasksSnapshot(uid);
      const spendTx = {
        id: `tx_local_${Date.now()}`,
        type: 'spend' as const,
        amount: skin.price,
        title: `شراء ${skin.name} من متجر السبحة 📿`,
        timestampMs: Date.now(),
        dateStr: todayCairo,
      };
      saveOfflineTasksSnapshot(uid, {
        coinsBalance: nextBalance,
        totalEarnings: prevSnap?.totalEarnings ?? nextBalance,
        transactions: [spendTx, ...(prevSnap?.transactions ?? [])],
        progressByDate: prevSnap?.progressByDate ?? {},
        tasksByDate: prevSnap?.tasksByDate ?? {},
        bonusReward: prevSnap?.bonusReward ?? OFFLINE_BONUS_REWARD_COINS,
        ownedTasbeehIds: nextOwned,
        equippedTasbeehId: skin.id,
        updatedAt: Date.now(),
      });

      if (appUser?.uid) {
        enqueuePendingTaskAction(uid, {
          type: 'tasbeeh_buy',
          dateStr: todayCairo,
          taskId: skin.id,
          itemId: skin.id,
        });
      }

      setLocalCoins(nextBalance);
      onCoinsUpdated?.(nextBalance);
      setData((prev) => ({
        ...prev,
        ownedTasbeehIds: nextOwned,
        equippedTasbeehId: skin.id,
      }));
      if (soundEnabled) playCompletionChime();
      showNotice(true, `تم شراء وتفعيل ${skin.name} ✓`);
    } catch {
      showNotice(false, 'حدث خطأ أثناء الشراء، يرجى المحاولة مرة أخرى');
    } finally {
      setBuyingId(null);
    }
  };

  // Filtered Store items
  const filteredStoreItems = useMemo(() => {
    const q = storeSearch.trim().toLowerCase();
    return TASBEEH_CATALOG.filter((item) => {
      if (storeFilterMode === 'owned' && !ownedIdsSet.has(item.id) && item.price > 0) {
        return false;
      }
      if (storeTierFilter !== 'all' && item.tier !== storeTierFilter) {
        return false;
      }
      if (storeShapeFilter !== 'all' && item.shape !== storeShapeFilter) {
        return false;
      }
      if (q) {
        return (
          item.name.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.shapeLabel.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [storeSearch, storeFilterMode, storeTierFilter, storeShapeFilter, ownedIdsSet]);

  const dailyProgressPercent = Math.min(
    100,
    Math.round((data.totalToday / data.dailyGoal) * 100)
  );

  const roundProgressPercent = Math.min(
    100,
    Math.round(((data.count % data.target || (data.count > 0 ? data.target : 0)) / data.target) * 100)
  );

  const last7Days = data.history.slice(-7);
  const chartData = last7Days.map((d) => ({
    name: d.dayName,
    date: d.date,
    count: d.count,
    goal: d.goal,
    isGoalMet: d.count >= d.goal,
  }));

  const totalWeeklyCount = last7Days.reduce((acc, curr) => acc + curr.count, 0);
  const averageDailyCount = Math.round(totalWeeklyCount / Math.max(1, last7Days.length));
  const daysCompletedGoal = last7Days.filter((d) => d.count >= d.goal).length;

  return (
    <div className="space-y-5 pb-28 max-w-lg mx-auto">
      {/* Store / feedback Toast */}
      {storeNotice && !showStoreModal && (
        <div
          className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] px-4 py-2 rounded-full shadow-xl text-xs font-bold text-white ${
            storeNotice.ok ? 'bg-emerald-700' : 'bg-rose-600'
          }`}
        >
          {storeNotice.text}
        </div>
      )}

      {/* 1. Top Header Card with Store Button + Daily Goal Tracker */}
      <div className="rounded-3xl bg-gradient-to-br from-emerald-800 via-teal-800 to-slate-900 text-white p-5 shadow-xl relative overflow-hidden">
        <div className="absolute inset-0 bg-islamic-pattern opacity-15 pointer-events-none" />
        <div className="relative z-10 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="min-w-0">
              <span className="text-xs text-amber-300 font-semibold flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>السبحة التفاعلية بالخرز</span>
              </span>
              <h2 className="text-xl font-bold font-cairo">
                التسبيح والاستغفار
              </h2>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* prominent المتجر button at the top of Tasbeeh */}
              <button
                type="button"
                onClick={() => setShowStoreModal(true)}
                className="px-3.5 py-2 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-extrabold text-xs shadow-lg flex items-center gap-1.5 transition-all active:scale-95"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>المتجر</span>
                <span className="bg-slate-950/15 px-1.5 py-0.5 rounded-lg text-[10px] font-mono tabular-nums">
                  {toArabicDigits(TASBEEH_CATALOG.length - 1)}
                </span>
              </button>

              {/* Daily Goal Badge & Editor Trigger */}
              <button
                type="button"
                onClick={() => {
                  setCustomGoalInput(data.dailyGoal.toString());
                  setShowGoalModal(true);
                }}
                title="تعديل الهدف اليومي"
                className="text-right bg-emerald-950/60 hover:bg-emerald-950/80 px-3 py-1.5 rounded-2xl border border-emerald-600/40 transition-all flex items-center gap-1.5 group"
              >
                <div>
                  <span className="text-[10px] text-emerald-200 block">الهدف</span>
                  <span className="text-xs font-bold text-amber-300 tabular-nums">
                    {toArabicDigits(data.dailyGoal)}
                  </span>
                </div>
                <Target className="w-4 h-4 text-amber-300 group-hover:scale-110 transition-transform" />
              </button>
            </div>
          </div>

          {/* Daily Goal Progress Bar */}
          <div className="bg-emerald-950/50 p-3 rounded-2xl border border-emerald-700/40 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-emerald-100 flex items-center gap-1.5 font-medium">
                <span>إنجاز اليوم:</span>
                <strong className="text-amber-300 text-sm font-bold tabular-nums">
                  {toArabicDigits(data.totalToday)}
                </strong>
                <span className="text-emerald-300">من {toArabicDigits(data.dailyGoal)}</span>
              </span>
              <span className="text-amber-300 font-bold font-mono tabular-nums">
                {dailyProgressPercent}%
              </span>
            </div>

            <div className="w-full bg-emerald-900/60 rounded-full h-2 overflow-hidden p-0.5">
              <div
                className="h-full bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500 rounded-full transition-all duration-300"
                style={{ width: `${dailyProgressPercent}%` }}
              />
            </div>

            {data.totalToday >= data.dailyGoal && (
              <p className="text-[11px] text-amber-300 font-bold flex items-center justify-center gap-1.5 pt-0.5">
                <Award className="w-3.5 h-3.5" />
                <span>مبارك! حققت هدفك اليومي من التسبيح 🌟</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 2. Round Target Selector Tabs (33, 100, 1000) */}
      <div className="flex items-center justify-center gap-2">
        <span className="text-xs text-slate-500 font-medium ml-1">دورة العداد:</span>
        {[33, 100, 1000].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => handleSetTarget(t)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              data.target === t
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-100 dark:border-slate-800'
            }`}
          >
            {toArabicDigits(t)}
          </button>
        ))}
      </div>

      {/* 3. Dhikr Selector Trigger */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setShowDhikrMenu(!showDhikrMenu)}
          className="w-full p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-slate-800 shadow-sm flex items-center justify-between text-right"
        >
          <div className="min-w-0">
            <span className="text-[11px] text-slate-400 block">الذكر المختار حالياً:</span>
            <h3 className="text-base font-bold text-emerald-900 dark:text-emerald-100 font-cairo truncate">
              «{currentDhikr.title}»
            </h3>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 block truncate">
              {currentDhikr.virtue}
            </span>
          </div>
          <ChevronDown className="w-5 h-5 text-emerald-600 shrink-0" />
        </button>

        {showDhikrMenu && (
          <div className="absolute top-full left-0 right-0 z-30 mt-2 bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-2 divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
            {dhikrOptions.map((opt, idx) => (
              <button
                key={opt.title}
                type="button"
                onClick={() => handleSelectDhikr(idx)}
                className="w-full py-2.5 px-3 flex items-center justify-between text-right rounded-xl hover:bg-emerald-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                <div>
                  <span className="block">{opt.title}</span>
                  <span className="text-[10px] text-slate-400 font-normal">{opt.virtue}</span>
                </div>
                {idx === data.currentDhikrIndex && (
                  <Check className="w-4 h-4 text-emerald-600" />
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 4. Interactive Real 33-Bead Egyptian Tasbeeh Loop (سبحة مصرية حقيقية بالعرض - Tap Anywhere!) */}
      <div
        className="rounded-3xl bg-gradient-to-b from-stone-50 via-amber-50/45 to-emerald-50/55 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/35 border-2 border-emerald-500/20 dark:border-slate-800 shadow-lg px-3 py-4 sm:px-5 sm:py-5 relative overflow-hidden select-none cursor-pointer"
        style={{ boxShadow: `0 18px 42px -14px ${equippedSkin.glowColor}` }}
      >
        <div className="absolute inset-0 bg-islamic-pattern opacity-10 pointer-events-none" />

        {/* Equipped skin badge + coins reminder */}
        <div className="relative z-10 flex items-center justify-between gap-2 flex-wrap mb-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 bg-white/85 dark:bg-emerald-950/60 px-2.5 py-1 rounded-xl border border-emerald-200/70 dark:border-emerald-800/50">
            <span
              className="w-2.5 h-2.5 rounded-full inline-block shadow-xs"
              style={{ backgroundColor: equippedSkin.primaryColor }}
            />
            <span className="truncate max-w-[185px]">{equippedSkin.name}</span>
          </div>

          <button
            type="button"
            onClick={() => setShowStoreModal(true)}
            className="text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 px-2.5 py-1 rounded-xl border border-amber-300/60 dark:border-amber-700/40 flex items-center gap-1"
          >
            <Coins className="w-3.5 h-3.5 text-amber-500" />
            <span className="tabular-nums">{toArabicDigits(localCoins)} عملة</span>
          </button>
        </div>

        {/* Full-Width Horizontal Egyptian 33-Bead Loop with Center Counter Readout */}
        <div className="relative z-10 rounded-2xl bg-gradient-to-b from-stone-200/45 via-amber-100/35 to-stone-200/55 dark:from-black/30 dark:via-slate-950/55 dark:to-black/45 border border-amber-900/10 dark:border-white/5 px-1.5 py-3 sm:px-3 sm:py-4">
          {/* Center Live Counter & Dhikr floating cleanly inside the loop */}
          <div className="relative">
            <RealisticEgyptianTasbeeh
              skin={equippedSkin}
              count={data.count}
              isSliding={isBeadSliding}
              slidePulseKey={slidePulseKey}
            />

            {/* Crisp Readout Centered Inside the Loop */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pl-14 sm:pl-20 pb-1 text-center">
              <span
                className={`text-4xl sm:text-5xl font-extrabold font-mono tabular-nums text-emerald-950 dark:text-amber-300 leading-none transition-transform duration-150 ${
                  isBeadSliding ? 'scale-110' : 'scale-100'
                }`}
              >
                {toArabicDigits(data.count)}
              </span>
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mt-1">
                {toArabicDigits(data.count % 33 || (data.count > 0 ? 33 : 0))} / ٣٣ · دورة {toArabicDigits(data.target)}
              </span>
            </div>
          </div>

          {/* Bottom Helper Line + Progress */}
          <div className="mt-1 px-3 flex flex-col items-center gap-1.5 text-center">
            <div className="w-full max-w-[260px] h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${roundProgressPercent}%`,
                  backgroundColor: equippedSkin.primaryColor,
                }}
              />
            </div>

            <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
              <Hand className="w-3.5 h-3.5 animate-pulse" />
              <span>اضغط في أي مكان بالشاشة لسحب الخرزة في السبحة</span>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Feedback Controls: Haptic & Audio */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-rose-50 hover:text-rose-600 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>تصفير الدورة</span>
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              soundEnabled
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>صوت الخرز</span>
          </button>

          <button
            type="button"
            onClick={() => setVibrateEnabled(!vibrateEnabled)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              vibrateEnabled
                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>الاهتزاز اللمسي</span>
          </button>
        </div>

        {vibrateEnabled && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-500 font-medium">قوة الاهتزاز عند كل ضغطة:</span>
            <div className="flex items-center gap-1">
              {(['subtle', 'medium', 'strong'] as const).map((strength) => {
                const labels = { subtle: 'خفيف', medium: 'متوسط', strong: 'قوي' };
                const isActive = data.hapticStrength === strength;
                return (
                  <button
                    key={strength}
                    type="button"
                    onClick={() => handleHapticStrengthChange(strength)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                      isActive
                        ? 'bg-amber-500 text-white shadow-sm'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {labels[strength]}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 6. Recharts Daily Tasbeeh History Chart */}
      <div
        data-no-tasbeeh-tap="true"
        className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              سجل التسبيح اليومي ومقارنة الهدف
            </h3>
          </div>
          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
            آخر ٧ أيام
          </span>
        </div>

        <div className="h-52 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 20, right: 10, left: -20, bottom: 5 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="rgba(148, 163, 184, 0.2)"
              />
              <XAxis
                dataKey="name"
                tick={{ fill: '#64748b', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#64748b', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const item = payload[0].payload;
                    const percent = Math.round((item.count / item.goal) * 100);
                    return (
                      <div className="bg-slate-900 text-white p-3 rounded-2xl shadow-xl text-right text-xs space-y-1 border border-slate-800">
                        <span className="font-bold text-amber-300 block">
                          {item.name} ({item.date})
                        </span>
                        <div className="text-slate-200">
                          المُنجز:{' '}
                          <strong className="text-white font-mono">
                            {toArabicDigits(item.count)}
                          </strong>{' '}
                          تسبيحة
                        </div>
                        <div className="text-slate-400 text-[11px]">
                          الهدف: {toArabicDigits(item.goal)} ({toArabicDigits(percent)}%)
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <ReferenceLine
                y={data.dailyGoal}
                stroke="#f59e0b"
                strokeDasharray="4 4"
                label={{
                  value: `الهدف (${toArabicDigits(data.dailyGoal)})`,
                  fill: '#d97706',
                  fontSize: 10,
                  position: 'insideTopLeft',
                }}
              />
              <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={38}>
                {chartData.map((entry, index) => {
                  const isToday = index === chartData.length - 1;
                  let fillColor = '#526896';
                  if (entry.isGoalMet) {
                    fillColor = '#10b981';
                  } else if (isToday) {
                    fillColor = '#f59e0b';
                  }
                  return <Cell key={`cell-${index}`} fill={fillColor} />;
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 px-1 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
              <span>مكتمل الهدف</span>
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
              <span>اليوم الحالي</span>
            </span>
          </div>
          <span className="text-amber-600 dark:text-amber-400 font-semibold">
            الأيام المكتملة: {toArabicDigits(daysCompletedGoal)} من ٧
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <span className="text-[10px] text-slate-400 block">إجمالي تسبيحات الأسبوع</span>
            <span className="text-sm font-bold text-slate-800 dark:text-slate-100 tabular-nums">
              {toArabicDigits(totalWeeklyCount)}
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
            <span className="text-[10px] text-slate-400 block">المعدل اليومي</span>
            <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {toArabicDigits(averageDailyCount)} تسبيحة/يوم
            </span>
          </div>
        </div>
      </div>

      {/* 7. Modal: Tasbeeh Store (المتجر: >100 سبحة بأشكال وألوان مختلفة بعملات التطبيق 500..7000) */}
      {showStoreModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
        >
          <div className="w-full max-w-2xl h-[90vh] bg-slate-50 dark:bg-slate-950 rounded-3xl shadow-2xl border border-amber-400/40 flex flex-col overflow-hidden text-right">
            {/* Store Header */}
            <div className="bg-gradient-to-l from-emerald-900 via-teal-900 to-slate-900 text-white p-4 sm:p-5 shrink-0 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shadow-lg">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-extrabold font-cairo">
                      متجر السبح المبارك
                    </h3>
                    <p className="text-[11px] text-emerald-200">
                      أكثر من {toArabicDigits(TASBEEH_CATALOG.length - 1)} سبحة بألوان وخامات وأشكال متنوعة بعملات المهام اليومية
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowStoreModal(false)}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
                  aria-label="إغلاق المتجر"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Balance & Quick link to earn coins */}
              <div className="flex items-center justify-between gap-2 flex-wrap bg-black/25 px-3.5 py-2 rounded-2xl border border-amber-400/30">
                <div className="flex items-center gap-2">
                  <Coins className="w-4 h-4 text-amber-300" />
                  <span className="text-xs text-emerald-100">رصيد عملاتك:</span>
                  <span className="text-base font-extrabold text-amber-300 font-mono tabular-nums">
                    {toArabicDigits(localCoins)} عملة
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-emerald-200">
                    المملوك: {toArabicDigits(ownedIdsSet.size)} / {toArabicDigits(TASBEEH_CATALOG.length)}
                  </span>
                  {onOpenDailyTasks && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowStoreModal(false);
                        onOpenDailyTasks();
                      }}
                      className="px-2.5 py-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold"
                    >
                      + جمع عملات
                    </button>
                  )}
                </div>
              </div>

              {storeNotice && (
                <div
                  className={`px-3 py-2 rounded-xl text-xs font-bold text-center ${
                    storeNotice.ok
                      ? 'bg-emerald-500/25 border border-emerald-300/50 text-emerald-100'
                      : 'bg-rose-500/30 border border-rose-300/50 text-rose-100'
                  }`}
                >
                  {storeNotice.text}
                </div>
              )}
            </div>

            {/* Store Search & Filters */}
            <div className="p-3 sm:p-4 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={storeSearch}
                    onChange={(e) => setStoreSearch(e.target.value)}
                    placeholder="ابحث بالاسم، الحجر، اللون أو الشكل..."
                    className="w-full pr-9 pl-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setStoreFilterMode('all')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                      storeFilterMode === 'all'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    الكل ({toArabicDigits(TASBEEH_CATALOG.length)})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStoreFilterMode('owned')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                      storeFilterMode === 'owned'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    مملوكة ({toArabicDigits(ownedIdsSet.size)})
                  </button>
                </div>
              </div>

              {/* Tier Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                <button
                  type="button"
                  onClick={() => setStoreTierFilter('all')}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap ${
                    storeTierFilter === 'all'
                      ? 'bg-amber-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  جميع الفئات
                </button>
                {(Object.keys(BEAD_TIER_LABELS) as BeadTier[]).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setStoreTierFilter(tier)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap ${
                      storeTierFilter === tier
                        ? 'bg-amber-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {BEAD_TIER_LABELS[tier]}
                  </button>
                ))}
              </div>

              {/* Shape Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                <button
                  type="button"
                  onClick={() => setStoreShapeFilter('all')}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap ${
                    storeShapeFilter === 'all'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  كل الأشكال
                </button>
                {(Object.keys(BEAD_SHAPE_LABELS) as BeadShape[]).map((sh) => (
                  <button
                    key={sh}
                    type="button"
                    onClick={() => setStoreShapeFilter(sh)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap ${
                      storeShapeFilter === sh
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {BEAD_SHAPE_LABELS[sh]}
                  </button>
                ))}
              </div>
            </div>

            {/* Store Items Grid */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-4">
              {filteredStoreItems.length === 0 ? (
                <div className="text-center py-12 text-xs text-slate-500">
                  لا توجد سبح مطابقة للبحث أو التصفية الحالية.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredStoreItems.map((skin) => {
                    const isOwned = ownedIdsSet.has(skin.id) || skin.price === 0;
                    const isEquipped = equippedSkin.id === skin.id;
                    const canAfford = localCoins >= skin.price;
                    const isProcessing = buyingId === skin.id;

                    return (
                      <div
                        key={skin.id}
                        className={`rounded-2xl p-3.5 bg-white dark:bg-slate-900 border transition-all flex items-center gap-3 shadow-xs ${
                          isEquipped
                            ? 'border-emerald-500 ring-2 ring-emerald-500/30'
                            : 'border-slate-200/80 dark:border-slate-800'
                        }`}
                      >
                        {/* Mini Horizontal Beaded Strand Preview */}
                        <div
                          dir="ltr"
                          className="w-24 h-16 rounded-2xl flex items-center justify-center relative shrink-0 border border-slate-100 dark:border-slate-800 px-1.5"
                          style={{
                            background: `radial-gradient(circle at center, ${skin.glowColor}, transparent 75%)`,
                          }}
                        >
                          <div
                            className="absolute left-2 right-2 top-1/2 -translate-y-1/2 h-[2.5px] rounded-full"
                            style={{ backgroundColor: skin.cordColor }}
                          />
                          <div className="relative z-10 flex items-center -space-x-1">
                            <span
                              className="w-1 h-3 rounded-full mr-0.5"
                              style={{ backgroundColor: skin.ringAccent }}
                            />
                            <TasbeehBeadSvg skin={skin} orientation="horizontal" size={24} />
                            <TasbeehBeadSvg skin={skin} orientation="horizontal" size={30} isImam />
                            <TasbeehBeadSvg skin={skin} orientation="horizontal" size={24} />
                            <span
                              className="w-1 h-3 rounded-full ml-0.5"
                              style={{ backgroundColor: skin.ringAccent }}
                            />
                          </div>
                        </div>

                        {/* Item Details & Action */}
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-start justify-between gap-1">
                            <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100 leading-snug">
                              {skin.name}
                            </h4>
                          </div>

                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                            {skin.subtitle}
                          </p>

                          <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                            {skin.price === 0 ? (
                              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                مجانية
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-600 dark:text-amber-400 tabular-nums">
                                <Coins className="w-3.5 h-3.5" />
                                <span>{toArabicDigits(skin.price)}</span>
                              </span>
                            )}

                            {isEquipped ? (
                              <span className="px-3 py-1.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>مُفعّلة</span>
                              </span>
                            ) : isOwned ? (
                              <button
                                type="button"
                                onClick={() => void handleEquipSkin(skin)}
                                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors"
                              >
                                استخدام
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isProcessing || !canAfford}
                                onClick={() => void handleBuySkin(skin)}
                                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 transition-all ${
                                  canAfford
                                    ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-sm'
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                                }`}
                              >
                                {!canAfford && <Lock className="w-3 h-3" />}
                                <span>
                                  {isProcessing
                                    ? 'جارٍ الشراء...'
                                    : canAfford
                                    ? 'شراء وتفعيل'
                                    : `ينقصك ${toArabicDigits(skin.price - localCoins)}`}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 8. Modal: Set Daily Goal */}
      {showGoalModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn"
        >
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-100 dark:border-slate-800 space-y-4 text-right">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="w-5 h-5 text-amber-500" />
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-cairo">
                  تحديد الهدف اليومي للتسبيح
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGoalModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold p-1"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              اختر عدد التسبيحات التي ترغب في الالتزام بها كل يوم، أو حدد رقماً مخصصاً يناسب وردك:
            </p>

            <div className="grid grid-cols-3 gap-2">
              {[100, 300, 500, 1000, 2000, 3000].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => handleSaveDailyGoal(num)}
                  className={`py-2 rounded-xl text-xs font-bold transition-all border ${
                    data.dailyGoal === num
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                  }`}
                >
                  {toArabicDigits(num)}
                </button>
              ))}
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                أو اكتب رقماً مخصصاً:
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="10"
                  max="100000"
                  value={customGoalInput}
                  onChange={(e) => setCustomGoalInput(e.target.value)}
                  placeholder="مثال: 750"
                  className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    const parsed = parseInt(customGoalInput, 10);
                    if (!isNaN(parsed) && parsed > 0) {
                      handleSaveDailyGoal(parsed);
                    }
                  }}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors shrink-0"
                >
                  حفظ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
