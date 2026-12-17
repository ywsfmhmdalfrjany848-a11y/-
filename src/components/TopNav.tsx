import React from 'react';
import { Bell, BellOff, ChevronDown, Coins, Moon, Search, Settings, Sun } from 'lucide-react';
import officialAppIcon from '../assets/images/official_app_icon.jpg';
import { AppUser } from '../services/accountService';
import { toArabicDigits } from '../utils/prayerTimes';

interface TopNavProps {
  theme: 'light' | 'dark' | 'system';
  onToggleTheme: () => void;
  onOpenSettings: () => void;
  onOpenSearch: () => void;
  notificationsEnabled: boolean;
  onToggleNotifications: () => void;
  currentUser: AppUser | null;
  onOpenAccount: () => void;
  coinsBalance?: number;
  onOpenDailyTasks?: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  theme,
  onToggleTheme,
  onOpenSettings,
  onOpenSearch,
  notificationsEnabled,
  onToggleNotifications,
  currentUser,
  onOpenAccount,
  coinsBalance = 0,
  onOpenDailyTasks,
}) => {
  const initialLetter = (currentUser?.name || 'ي').trim().charAt(0).toUpperCase();

  return (
    <header className="islamic-top-nav transform-gpu">
      <div className="max-w-6xl mx-auto px-3 sm:px-4 h-16 flex items-center justify-between gap-2 sm:gap-4 relative">
        {/* Subtle decorative arch motif in center of header */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-5 bg-gradient-to-b from-amber-500/20 to-transparent rounded-full blur-sm pointer-events-none" />
        {/* Right side (RTL): User Account Trigger (replaced static greeting per user request) */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <div className="w-9 h-9 rounded-xl overflow-hidden shrink-0 border border-amber-400/40 shadow-sm hidden sm:block">
            <img
              src={officialAppIcon}
              alt="يلا صلي"
              className="w-full h-full object-cover"
            />
          </div>

          <button
            type="button"
            onClick={onOpenAccount}
            title="إدارة الحساب"
            className="flex items-center gap-2.5 min-w-0 max-w-full px-2 py-1.5 -mr-1 rounded-2xl hover:bg-white/10 border border-transparent hover:border-amber-400/35 transition-all text-right group cursor-pointer"
          >
            {currentUser?.photoUrl ? (
              <img
                src={currentUser.photoUrl}
                alt={currentUser.name}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover border-2 border-amber-400/80 shrink-0 shadow-sm"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-white/15 border border-amber-400/70 flex items-center justify-center text-amber-300 font-extrabold text-sm sm:text-base shrink-0 shadow-sm">
                {initialLetter}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 min-w-0">
                <span className="text-xs sm:text-sm font-extrabold text-white truncate">
                  {currentUser ? currentUser.name : 'حسابي'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-200/80 shrink-0 group-hover:translate-y-0.5 transition-transform" />
              </div>
              <p
                dir="ltr"
                className="text-[10px] sm:text-xs font-semibold text-amber-200/95 truncate text-right"
              >
                {currentUser ? `@${currentUser.username}` : 'تسجيل الدخول'}
              </p>
            </div>
          </button>
        </div>

        {/* Left side (RTL): Action Buttons */}
        <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
          {/* Compact Coins Balance & Daily Tasks Trigger */}
          {onOpenDailyTasks && (
            <button
              type="button"
              onClick={onOpenDailyTasks}
              title="رصيد العملات والمهام اليومية"
              className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-xl flex items-center gap-1 bg-amber-300/15 border border-amber-300/45 text-amber-200 hover:bg-amber-300/25 active:scale-95 transition-all text-xs font-extrabold tabular-nums shrink-0 cursor-pointer shadow-sm"
            >
              <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300 shrink-0" />
              <span>{toArabicDigits(coinsBalance)}</span>
            </button>
          )}

          {/* Search Trigger */}
          <button
            onClick={onOpenSearch}
            title="البحث الشامل في التطبيق"
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-slate-100/90 hover:text-amber-200 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Search className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
          </button>

          {/* Notifications Toggle */}
          <button
            onClick={onToggleNotifications}
            title={notificationsEnabled ? 'التنبيهات مفعّلة' : 'التنبيهات متوقفة'}
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-slate-100/90 hover:text-amber-200 hover:bg-white/10 transition-colors relative cursor-pointer"
          >
            {notificationsEnabled ? (
              <>
                <Bell className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-amber-300" />
                <span className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 w-2 h-2 rounded-full bg-amber-300" />
              </>
            ) : (
              <BellOff className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-slate-300/60" />
            )}
          </button>

          {/* Dark / Light Theme Toggle */}
          <button
            onClick={onToggleTheme}
            title="تبديل المظهر الليلي / النهاري"
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-slate-100/90 hover:text-amber-200 hover:bg-white/10 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-amber-300" />
            ) : (
              <Moon className="w-[18px] h-[18px] sm:w-5 sm:h-5 text-amber-200" />
            )}
          </button>

          {/* Settings Modal Button */}
          <button
            onClick={onOpenSettings}
            title="الإعدادات"
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-slate-100/90 hover:text-amber-200 hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Settings className="w-[18px] h-[18px] sm:w-5 sm:h-5" />
          </button>
        </div>
      </div>
    </header>
  );
};
