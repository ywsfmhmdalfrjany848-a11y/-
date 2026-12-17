import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Eye,
  Heart,
  Maximize2,
  Sparkles,
  Sun,
  Trees,
  Users,
  X,
} from 'lucide-react';
import { toArabicDigits } from '../utils/prayerTimes';
import { syncMyReferralRewards } from '../utils/noorDeepLink';
import { playBeadClick, playCompletionChime, triggerCelebrationHaptic } from '../utils/audio';
import {
  createEmptyDailyFlags,
  getJannahLevelInfo,
  getJannahStructures,
  getLocalDateStr,
  grantJannahAzkar,
  grantJannahQuranPage,
  grantJannahTasbeeh100,
  JannahPrayerKey,
  JannahState,
  JannahTreeRecord,
  loadJannahState,
  markJannahPrayer,
  PRAYER_LABELS_AR,
  YALLA_SALLI_JANNAH_EVENT,
} from '../utils/jannahStorage';

interface BuildJannahViewProps {
  onNavigate?: (sectionId: string) => void;
}

const PRAYER_ORDER: { key: JannahPrayerKey; label: string; icon: string }[] = [
  { key: 'fajr', label: 'الفجر', icon: '🌅' },
  { key: 'dhuhr', label: 'الظهر', icon: '☀️' },
  { key: 'asr', label: 'العصر', icon: '🌤️' },
  { key: 'maghrib', label: 'المغرب', icon: '🌇' },
  { key: 'isha', label: 'العشاء', icon: '🌙' },
];

// Deterministic scenic tree coordinates inside SVG viewBox (0..400, 0..240)
const TREE_SLOTS: { x: number; y: number; scale: number }[] = [
  { x: 64, y: 175, scale: 1.0 },
  { x: 118, y: 164, scale: 0.92 },
  { x: 328, y: 176, scale: 1.04 },
  { x: 268, y: 162, scale: 0.9 },
  { x: 178, y: 156, scale: 0.84 },
  { x: 38, y: 196, scale: 1.12 },
  { x: 364, y: 198, scale: 1.1 },
  { x: 94, y: 204, scale: 1.12 },
  { x: 302, y: 204, scale: 1.08 },
  { x: 222, y: 168, scale: 0.88 },
  { x: 146, y: 192, scale: 1.0 },
  { x: 254, y: 194, scale: 1.02 },
  { x: 52, y: 152, scale: 0.78 },
  { x: 344, y: 154, scale: 0.8 },
  { x: 204, y: 212, scale: 1.15 },
];

const JannahTreeSvg: React.FC<{
  x: number;
  y: number;
  scale: number;
  variant: 0 | 1 | 2 | 3;
  isNew?: boolean;
  isSelected?: boolean;
  onClick: () => void;
}> = ({ x, y, scale, variant, isNew, isSelected, onClick }) => {
  const leafPalette = [
    ['#16a34a', '#22c55e', '#4ade80'],
    ['#059669', '#10b981', '#34d399'],
    ['#15803d', '#16a34a', '#86efac'],
    ['#0d9488', '#14b8a6', '#5eead4'],
  ][variant];

  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="cursor-pointer transition-transform duration-300 hover:scale-110"
      role="button"
      tabIndex={0}
      aria-label="اضغط لمعرفة متى زرعت هذه الشجرة"
    >
      {/* Ground shadow */}
      <ellipse cx="0" cy="4" rx="14" ry="4" fill="rgba(6, 78, 59, 0.25)" />
      {/* Selection ring */}
      {isSelected && (
        <circle
          cx="0"
          cy="-22"
          r="24"
          fill="none"
          stroke="#facc15"
          strokeWidth="2.5"
          strokeDasharray="4 3"
        />
      )}
      {/* Trunk */}
      <path d="M-3.5 3 L-2 -18 L2 -18 L3.5 3 Z" fill="#78350f" />
      <path d="M0 -10 L-7 -17 M0 -12 L7 -18" stroke="#78350f" strokeWidth="2" strokeLinecap="round" />

      {/* Lush foliage */}
      <g className={isNew ? 'animate-bounce' : ''}>
        <circle cx="-11" cy="-21" r="11" fill={leafPalette[0]} />
        <circle cx="11" cy="-21" r="11" fill={leafPalette[0]} />
        <circle cx="0" cy="-31" r="14" fill={leafPalette[1]} />
        <circle cx="-5" cy="-26" r="9" fill={leafPalette[2]} opacity="0.65" />
        {/* Tiny golden fruit/blossoms */}
        <circle cx="-6" cy="-28" r="1.8" fill="#fde047" />
        <circle cx="7" cy="-22" r="1.8" fill="#fde047" />
        <circle cx="1" cy="-37" r="1.6" fill="#fef08a" />
      </g>
    </g>
  );
};

const SmallPalaceSvg: React.FC<{ x: number; y: number; index: number }> = ({ x, y, index }) => (
  <g transform={`translate(${x}, ${y}) scale(${index === 0 ? 1 : 0.85})`}>
    <ellipse cx="0" cy="4" rx="30" ry="6" fill="rgba(6,78,59,0.22)" />
    {/* Ivory Base */}
    <rect x="-24" y="-26" width="48" height="28" rx="4" fill="#fffbeb" stroke="#f59e0b" strokeWidth="1.2" />
    {/* Emerald arched door */}
    <path d="M-6 2 L-6 -12 A6 6 0 0 1 6 -12 L6 2 Z" fill="#059669" stroke="#f59e0b" strokeWidth="1" />
    {/* Side windows */}
    <circle cx="-15" cy="-12" r="3" fill="#0ea5e9" opacity="0.7" />
    <circle cx="15" cy="-12" r="3" fill="#0ea5e9" opacity="0.7" />
    {/* Dome */}
    <path d="M-14 -26 Q0 -44 14 -26 Z" fill="#10b981" stroke="#f59e0b" strokeWidth="1.3" />
    <line x1="0" y1="-35" x2="0" y2="-43" stroke="#f59e0b" strokeWidth="1.6" />
    <circle cx="0" cy="-44" r="2.2" fill="#facc15" />
  </g>
);

const GoldenPalaceSvg: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x}, ${y})`}>
    <ellipse cx="0" cy="5" rx="46" ry="8" fill="rgba(217,119,6,0.28)" />
    {/* Radiant aura */}
    <circle cx="0" cy="-32" r="46" fill="url(#goldGlowGrad)" opacity="0.4" />
    {/* Side Towers */}
    <rect x="-38" y="-36" width="12" height="38" rx="2" fill="#fef3c7" stroke="#d97706" strokeWidth="1.3" />
    <rect x="26" y="-36" width="12" height="38" rx="2" fill="#fef3c7" stroke="#d97706" strokeWidth="1.3" />
    <path d="M-39 -36 Q-32 -50 -25 -36 Z" fill="#f59e0b" />
    <path d="M25 -36 Q32 -50 39 -36 Z" fill="#f59e0b" />
    {/* Main Golden Hall */}
    <rect x="-27" y="-32" width="54" height="34" rx="4" fill="#fde68a" stroke="#b45309" strokeWidth="1.5" />
    {/* Grand Arch Door */}
    <path d="M-8 2 L-8 -16 A8 8 0 0 1 8 -16 L8 2 Z" fill="#047857" stroke="#fbbf24" strokeWidth="1.5" />
    {/* Center Grand Gold Dome */}
    <path d="M-19 -32 Q0 -58 19 -32 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="1.5" />
    <line x1="0" y1="-45" x2="0" y2="-56" stroke="#b45309" strokeWidth="2" />
    <circle cx="0" cy="-58" r="3" fill="#fef08a" stroke="#d97706" strokeWidth="1" />
  </g>
);

export const BuildJannahView: React.FC<BuildJannahViewProps> = ({ onNavigate }) => {
  const [state, setState] = useState<JannahState>(loadJannahState);
  const [selectedTree, setSelectedTree] = useState<JannahTreeRecord | null>(null);
  const [showFullGarden, setShowFullGarden] = useState<boolean>(false);
  const [showDailyLogs, setShowDailyLogs] = useState<boolean>(false);
  const [recentBurstId, setRecentBurstId] = useState<string | null>(null);
  const [bannerNotice, setBannerNotice] = useState<{
    type: 'success' | 'encourage';
    text: string;
  } | null>(null);

  useEffect(() => {
    const sync = () => {
      setState(loadJannahState());
    };
    window.addEventListener(YALLA_SALLI_JANNAH_EVENT, sync);

    void syncMyReferralRewards().then((res) => {
      setState(loadJannahState());
      if (res.newlyAwardedCount > 0) {
        const msg = `دعيت صاحبك! ما شاء الله +${toArabicDigits(res.newlyAwardedHasanat)} حسنة في جنتك 🌿`;
        setBannerNotice({ type: 'success', text: msg });
        setTimeout(() => {
          setBannerNotice((prev) => (prev?.text === msg ? null : prev));
        }, 4200);
      }
    });

    return () => window.removeEventListener(YALLA_SALLI_JANNAH_EVENT, sync);
  }, []);

  const todayStr = getLocalDateStr();
  const todayFlags = state.dailyByDate[todayStr] || createEmptyDailyFlags(todayStr);
  const levelInfo = useMemo(() => getJannahLevelInfo(state.hasanat), [state.hasanat]);
  const structures = useMemo(() => getJannahStructures(state.hasanat), [state.hasanat]);

  const todayLogs = useMemo(
    () => state.logs.filter((l) => l.dateStr === todayStr),
    [state.logs, todayStr]
  );
  const todayHasanatTotal = useMemo(
    () => todayLogs.reduce((acc, item) => acc + item.hasanat, 0),
    [todayLogs]
  );

  const visibleTrees = useMemo(() => {
    // Show up to 15 scenic trees in the meadow, mapping each record cleanly
    return state.trees.slice(-TREE_SLOTS.length);
  }, [state.trees]);

  const showToast = (type: 'success' | 'encourage', text: string) => {
    setBannerNotice({ type, text });
    setTimeout(() => {
      setBannerNotice((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  };

  const handlePrayerAction = (prayerKey: JannahPrayerKey, status: 'prayed' | 'missed') => {
    const res = markJannahPrayer(prayerKey, status);
    setState(res.state);
    if (status === 'prayed' && res.awarded) {
      playCompletionChime();
      triggerCelebrationHaptic();
      const newestTree = res.state.trees[res.state.trees.length - 1];
      if (newestTree) {
        setRecentBurstId(newestTree.id);
        setTimeout(() => setRecentBurstId(null), 1800);
      }
      showToast('success', 'ما شاء الله! زرعت شجرة في الجنة 🌳✨');
    } else if (status === 'missed') {
      playBeadClick();
      showToast('encourage', 'لسه قدامك فرصة تعوضها، متزعلش 💚');
    } else {
      showToast('success', res.message);
    }
  };

  const renderLandscape = (tall: boolean) => (
    <div
      onClick={() => setSelectedTree(null)}
      className={`relative w-full overflow-hidden rounded-3xl border-2 border-amber-300/70 shadow-lg select-none ${
        tall ? 'h-[360px] sm:h-[430px]' : 'h-[260px] sm:h-[310px]'
      }`}
    >
      <svg
        viewBox="0 0 400 240"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
      >
        <defs>
          <linearGradient id="jannahSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#bae6fd" />
            <stop offset="55%" stopColor="#e0f2fe" />
            <stop offset="100%" stopColor="#fef9c3" />
          </linearGradient>
          <linearGradient id="jannahHillBack" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#86efac" />
            <stop offset="100%" stopColor="#4ade80" />
          </linearGradient>
          <linearGradient id="jannahHillFront" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4ade80" />
            <stop offset="100%" stopColor="#16a34a" />
          </linearGradient>
          <linearGradient id="riverGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="50%" stopColor="#7dd3fc" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
          <radialGradient id="goldGlowGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="100%" stopColor="rgba(253,224,71,0)" />
          </radialGradient>
        </defs>

        {/* Beautiful Sky */}
        <rect width="400" height="240" fill="url(#jannahSky)" />

        {/* Radiant Sun */}
        <circle cx="335" cy="46" r="32" fill="url(#goldGlowGrad)" opacity="0.85" />
        <circle cx="335" cy="46" r="15" fill="#fde047" />

        {/* Soft Clouds */}
        <g fill="#ffffff" opacity="0.82">
          <ellipse cx="75" cy="42" rx="24" ry="9" />
          <ellipse cx="90" cy="39" rx="16" ry="8" />
          <ellipse cx="205" cy="30" rx="20" ry="7" />
          <ellipse cx="218" cy="27" rx="14" ry="6" />
        </g>

        {/* Gentle Birds */}
        <g stroke="#0369a1" strokeWidth="1.4" fill="none" strokeLinecap="round" opacity="0.65">
          <path d="M130 56 Q134 51 138 56 Q142 51 146 56" />
          <path d="M154 45 Q157 41 160 45 Q163 41 166 45" />
        </g>

        {/* Distant Green Hills */}
        <path d="M0 150 Q100 118 210 142 T400 132 L400 240 L0 240 Z" fill="url(#jannahHillBack)" />

        {/* Foreground Lush Green Meadow */}
        <path d="M0 165 Q120 142 230 168 T400 156 L400 240 L0 240 Z" fill="url(#jannahHillFront)" />

        {/* Rivers (appear every 500 Hasanat) */}
        {structures.riversCount >= 1 && (
          <g>
            <path
              d="M192 150 Q168 178 210 202 T190 242 L226 242 Q242 204 202 180 Q218 164 210 148 Z"
              fill="url(#riverGrad)"
              opacity="0.92"
            />
            <path
              d="M202 156 Q188 176 212 198"
              stroke="#e0f2fe"
              strokeWidth="2"
              strokeDasharray="6 6"
              fill="none"
              opacity="0.85"
            />
          </g>
        )}
        {structures.riversCount >= 2 && (
          <path
            d="M350 156 Q315 182 280 205 L298 214 Q332 190 365 162 Z"
            fill="url(#riverGrad)"
            opacity="0.75"
          />
        )}

        {/* Small Palaces (appear every 1000 Hasanat) */}
        {structures.smallPalacesCount >= 1 && (
          <SmallPalaceSvg x={108} y={136} index={0} />
        )}
        {structures.smallPalacesCount >= 2 && (
          <SmallPalaceSvg x={294} y={136} index={1} />
        )}

        {/* Grand Golden Palace (appears at 5000+ Hasanat) */}
        {structures.goldenPalacesCount >= 1 && <GoldenPalaceSvg x={200} y={128} />}

        {/* Seed state when 0 trees planted yet */}
        {visibleTrees.length === 0 && (
          <g transform="translate(200, 188)">
            <ellipse cx="0" cy="4" rx="16" ry="5" fill="rgba(6,78,59,0.22)" />
            <path d="M-2 2 L-1 -10 L1 -10 L2 2 Z" fill="#15803d" />
            <ellipse cx="-6" cy="-11" rx="6" ry="3.5" transform="rotate(-25 -6 -11)" fill="#4ade80" />
            <ellipse cx="6" cy="-11" rx="6" ry="3.5" transform="rotate(25 6 -11)" fill="#22c55e" />
          </g>
        )}

        {/* Planted Trees (1 per 100 Hasanat, clickable!) */}
        {visibleTrees.map((tree, idx) => {
          const slot = TREE_SLOTS[idx % TREE_SLOTS.length];
          return (
            <JannahTreeSvg
              key={tree.id}
              x={slot.x}
              y={slot.y}
              scale={slot.scale}
              variant={tree.variant}
              isNew={recentBurstId === tree.id}
              isSelected={selectedTree?.id === tree.id}
              onClick={() => {
                playBeadClick();
                setSelectedTree(tree);
              }}
            />
          );
        })}

        {/* Decorative Meadow Flowers */}
        <g>
          <circle cx="76" cy="218" r="2.2" fill="#fef08a" />
          <circle cx="148" cy="224" r="2.2" fill="#ffffff" />
          <circle cx="268" cy="222" r="2.2" fill="#fde047" />
          <circle cx="332" cy="215" r="2.2" fill="#ffffff" />
        </g>
      </svg>

      {/* Selected Tree Popover Card */}
      {selectedTree && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:max-w-sm bg-white/95 backdrop-blur-md border-2 border-emerald-400 rounded-2xl p-3 shadow-xl flex items-start justify-between gap-2 animate-fadeIn"
        >
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 text-lg">
              🌳
            </div>
            <div>
              <p className="text-xs sm:text-sm font-extrabold text-emerald-950 leading-snug">
                الشجرة دي زرعتها لما {selectedTree.deedPhrase} {selectedTree.dateLabel}
              </p>
              <p className="text-[11px] text-amber-700 font-bold mt-0.5">
                عند وصولك لـ {toArabicDigits(selectedTree.hasanatAtPlant)} حسنة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedTree(null)}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Subtle hint overlay */}
      {!selectedTree && (
        <div className="absolute top-2.5 right-2.5 bg-white/85 backdrop-blur-xs text-emerald-900 text-[10px] sm:text-[11px] font-bold px-2.5 py-1 rounded-xl border border-emerald-200 shadow-xs">
          {state.trees.length > 0
            ? 'اضغط على أي شجرة لتعرف متى زرعتها 🌱'
            : 'أول ١٠٠ حسنة تزرع أول شجرة في جنتك 🌱'}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5 pb-28">
      {/* Live Toast Feedback */}
      {bannerNotice && (
        <div
          className={`fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] px-4 py-2.5 rounded-2xl shadow-xl font-extrabold text-xs sm:text-sm text-center border animate-bounce ${
            bannerNotice.type === 'success'
              ? 'bg-emerald-600 text-white border-amber-300'
              : 'bg-amber-50 text-emerald-900 border-amber-300'
          }`}
        >
          {bannerNotice.text}
        </div>
      )}

      {/* Top Header: جنتك + الحسنات + المستوى */}
      <section className="rounded-3xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700 text-white p-5 shadow-xl border-2 border-amber-300/60 relative overflow-hidden">
        <div className="relative z-10 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-2xl">🌿</span>
              <h2 className="text-2xl sm:text-3xl font-extrabold font-cairo text-white">
                جنتك
              </h2>
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl font-black text-amber-200 tabular-nums">
                {toArabicDigits(state.hasanat)}
              </span>
              <span className="text-sm font-bold text-emerald-100">حسنة</span>
            </div>
          </div>

          <div className="bg-white/15 backdrop-blur-md border border-amber-200/50 rounded-2xl px-4 py-2.5 text-center min-w-[140px]">
            <div className="text-[11px] text-amber-200 font-bold">المستوى الحالي</div>
            <div className="text-sm sm:text-base font-extrabold text-white mt-0.5">
              {levelInfo.label}
            </div>
            <div className="mt-1.5 h-1.5 w-full bg-black/20 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-300 rounded-full transition-all duration-500"
                style={{ width: `${levelInfo.progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Built Structures Counter Bar */}
        <div className="relative z-10 grid grid-cols-4 gap-2 mt-4 pt-3 border-t border-white/20 text-center">
          <div className="bg-white/15 rounded-xl p-2">
            <div className="text-lg">🌳</div>
            <div className="text-xs font-extrabold tabular-nums">
              {toArabicDigits(structures.treesCount)}
            </div>
            <div className="text-[10px] text-emerald-100">شجرة</div>
          </div>
          <div className="bg-white/15 rounded-xl p-2">
            <div className="text-lg">🏞️</div>
            <div className="text-xs font-extrabold tabular-nums">
              {toArabicDigits(structures.riversCount)}
            </div>
            <div className="text-[10px] text-emerald-100">نهر صغير</div>
          </div>
          <div className="bg-white/15 rounded-xl p-2">
            <div className="text-lg">🕌</div>
            <div className="text-xs font-extrabold tabular-nums">
              {toArabicDigits(structures.smallPalacesCount)}
            </div>
            <div className="text-[10px] text-emerald-100">قصر صغير</div>
          </div>
          <div className="bg-white/15 rounded-xl p-2">
            <div className="text-lg">👑</div>
            <div className="text-xs font-extrabold tabular-nums">
              {toArabicDigits(structures.goldenPalacesCount)}
            </div>
            <div className="text-[10px] text-amber-200">قصر ذهب</div>
          </div>
        </div>

        {(state.friendInvitesCount || 0) > 0 && (
          <div className="relative z-10 mt-3 px-3 py-2 rounded-2xl bg-amber-300/20 border border-amber-200/50 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 font-extrabold text-amber-100">
              <Users className="w-4 h-4 text-amber-200" />
              <span>دعيت صاحبك ({toArabicDigits(state.friendInvitesCount || 0)})</span>
            </div>
            <span className="font-black text-amber-200 tabular-nums">
              +{toArabicDigits((state.friendInvitesCount || 0) * 200)} حسنة
            </span>
          </div>
        )}
      </section>

      {/* Center Paradise Landscape */}
      <section className="space-y-3">
        {renderLandscape(false)}

        {/* Primary Action Buttons: شوف جنتك & انجازاتي اليوم */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setShowFullGarden(true)}
            className="py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-extrabold text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
          >
            <Maximize2 className="w-4 h-4" />
            <span>شوف جنتك</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDailyLogs(true)}
            className="py-3.5 px-4 rounded-2xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-extrabold text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
          >
            <CalendarCheck className="w-4 h-4" />
            <span>انجازاتي اليوم</span>
          </button>
        </div>
      </section>

      {/* Today's 5 Prayers Quick Check-In */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border-2 border-emerald-200/80 dark:border-emerald-800/40 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center text-lg">
              🕌
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-emerald-950 dark:text-emerald-100">
                صلواتك النهاردة (كل صلاة = ١٠٠ حسنة وشجرة 🌳)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                اضغط «صليت» عند أداء الصلاة في وقتها لبناء جنتك
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          {PRAYER_ORDER.map((p) => {
            const status = todayFlags.prayers[p.key] || 'pending';
            return (
              <div
                key={p.key}
                className={`p-3 rounded-2xl border flex items-center justify-between gap-2 transition-colors ${
                  status === 'prayed'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800'
                    : status === 'missed'
                    ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/40'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200/70 dark:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-xl">{p.icon}</span>
                  <div>
                    <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100">
                      صلاة {p.label}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {status === 'prayed'
                        ? 'ما شاء الله! +١٠٠ حسنة وشجرة في جنتك'
                        : status === 'missed'
                        ? 'لسه قدامك فرصة تعوضها، متزعلش'
                        : '١٠٠ حسنة عند الصلاة في وقتها'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePrayerAction(p.key, 'prayed')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1 ${
                      status === 'prayed'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>صليت</span>
                  </button>

                  {status !== 'prayed' && (
                    <button
                      type="button"
                      onClick={() => handlePrayerAction(p.key, 'missed')}
                      className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-400"
                    >
                      فاتتني
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Other Hasanat Sources (Quick Deeds + Direct Links) */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-emerald-100 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-emerald-950 dark:text-emerald-100 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>طاعات بتكبر جنتك كل يوم</span>
          </h3>
          <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
            بدون نت · مجاني ١٠٠٪
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/40 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-emerald-950 dark:text-emerald-100">
                📖 قراءة صفحة قرآن
              </div>
              <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-bold">
                +٥٠ حسنة عن كل صفحة
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (onNavigate) onNavigate('quran');
                else {
                  const res = grantJannahQuranPage(Math.floor(Math.random() * 604) + 1);
                  setState(res.state);
                  showToast('success', res.message);
                }
              }}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold shrink-0"
            >
              افتح المصحف
            </button>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/40 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                🌅 أذكار الصباح والمساء
              </div>
              <div className="text-[11px] text-amber-700 dark:text-amber-300 font-bold">
                +٣٠ حسنة لكل منهما
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (onNavigate) onNavigate('azkar');
                else {
                  const res = grantJannahAzkar('morning');
                  setState(res.state);
                  showToast('success', res.message);
                }
              }}
              className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold shrink-0"
            >
              الأذكار
            </button>
          </div>

          <div className="p-3.5 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-800/40 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                📿 استغفار ١٠٠ مرة بالسبحة
              </div>
              <div className="text-[11px] text-teal-700 dark:text-teal-300 font-bold">
                +٢٠ حسنة لكل ١٠٠ تسبيحة
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (onNavigate) onNavigate('tasbeeh');
                else {
                  const res = grantJannahTasbeeh100();
                  setState(res.state);
                  showToast('success', res.message);
                }
              }}
              className="px-3 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-extrabold shrink-0"
            >
              السبحة
            </button>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/40 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-emerald-950 dark:text-emerald-100">
                🌟 حفظ آية في «مصحفي بيحفظني»
              </div>
              <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-bold">
                +٥٠ حسنة عن كل آية
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.('memorize_quran')}
              className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-extrabold shrink-0"
            >
              سمّع الآن
            </button>
          </div>

          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-50 to-emerald-50 dark:from-amber-950/30 dark:to-emerald-950/30 border border-amber-300/80 dark:border-amber-700/40 flex items-center justify-between gap-2 sm:col-span-2">
            <div>
              <div className="text-xs font-extrabold text-slate-900 dark:text-amber-100 flex items-center gap-1.5">
                <span>🤝 مشاركة فيديو من «نور» ودعوة الأصدقاء</span>
                {(state.friendInvitesCount || 0) > 0 && (
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-extrabold">
                    دعيت صاحبك ({toArabicDigits(state.friendInvitesCount || 0)})
                  </span>
                )}
              </div>
              <div className="text-[11px] text-amber-800 dark:text-amber-300 font-bold mt-0.5">
                +٢٠٠ حسنة عن كل صديق ينزل التطبيق من رابطك في «نور»
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate?.('noor')}
              className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 text-xs font-black shrink-0"
            >
              شارك من نور
            </button>
          </div>
        </div>

        {/* Building Milestones Legend */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-center">
          <div className="p-2 rounded-xl bg-emerald-50/70 dark:bg-slate-800 font-bold text-emerald-900 dark:text-emerald-200">
            🌳 ١٠٠ حسنة = شجرة
          </div>
          <div className="p-2 rounded-xl bg-sky-50/70 dark:bg-slate-800 font-bold text-sky-900 dark:text-sky-200">
            🏞️ ٥٠٠ حسنة = نهر
          </div>
          <div className="p-2 rounded-xl bg-amber-50/70 dark:bg-slate-800 font-bold text-amber-900 dark:text-amber-200">
            🕌 ١٠٠٠ حسنة = قصر
          </div>
          <div className="p-2 rounded-xl bg-yellow-50 dark:bg-slate-800 font-bold text-amber-800 dark:text-yellow-300">
            👑 ٥٠٠٠ حسنة = قصر ذهب
          </div>
        </div>
      </section>

      {/* Fullscreen «شوف جنتك» Modal */}
      {showFullGarden && (
        <div
          className="fixed inset-0 z-50 bg-emerald-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
          onClick={() => setShowFullGarden(false)}
        >
          <div
            className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border-2 border-amber-400 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trees className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base sm:text-lg font-extrabold text-emerald-950 dark:text-emerald-100">
                  جنتك التفاعلية · {toArabicDigits(state.hasanat)} حسنة
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowFullGarden(false)}
                className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {renderLandscape(true)}

            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 px-1">
              <span>{levelInfo.label}</span>
              <span>
                {toArabicDigits(structures.treesCount)} شجرة ·{' '}
                {toArabicDigits(structures.riversCount)} نهر ·{' '}
                {toArabicDigits(structures.smallPalacesCount)} قصر
              </span>
            </div>
          </div>
        </div>
      )}

      {/* «انجازاتي اليوم» Modal */}
      {showDailyLogs && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowDailyLogs(false)}
        >
          <div
            className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl border-2 border-emerald-400/60 shadow-2xl max-h-[82vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" />
                <div>
                  <h3 className="text-base font-extrabold text-emerald-950 dark:text-emerald-100">
                    إنجازاتي اليوم
                  </h3>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-bold">
                    مجموع اليوم: +{toArabicDigits(todayHasanatTotal)} حسنة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDailyLogs(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-4 sm:p-5 space-y-2.5">
              {todayLogs.length === 0 ? (
                <div className="text-center py-8 space-y-2">
                  <div className="text-3xl">🌱</div>
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                    ابدأ أول طاعة دلوقتي وازرع شجرتك النهاردة!
                  </p>
                  <p className="text-xs text-slate-500">
                    سجل صلاتك أو اقرأ صفحة قرآن أو سبّح لتجمع حسنات اليوم
                  </p>
                </div>
              ) : (
                todayLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-slate-800/80 border border-emerald-200/70 dark:border-slate-700 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                        {log.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {log.dateLabel} · {log.timeLabel}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-xl text-xs font-extrabold shrink-0 ${
                        log.hasanat > 0
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {log.hasanat > 0 ? `+${toArabicDigits(log.hasanat)} حسنة` : 'تشجيع 💚'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
