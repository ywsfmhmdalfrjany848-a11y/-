import React from 'react';
import { Home, BookOpen, Sparkles, Clock, Menu, Film } from 'lucide-react';

export type MainTab = 'home' | 'noor' | 'quran' | 'azkar' | 'prayer' | 'more';

interface BottomNavProps {
  currentTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentTab, onSelectTab }) => {
  const tabs: { id: MainTab; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'home', label: 'الرئيسية', icon: Home },
    { id: 'noor', label: 'نور', icon: Film },
    { id: 'quran', label: 'القرآن', icon: BookOpen },
    { id: 'azkar', label: 'الأذكار', icon: Sparkles },
    { id: 'prayer', label: 'الصلاة', icon: Clock },
    { id: 'more', label: 'المزيد', icon: Menu },
  ];

  return (
    <nav className="islamic-bottom-nav transform-gpu">
      <div className="w-full grid grid-cols-6 h-[62px] items-center px-1">
        {tabs.map((tab) => {
          const isActive = currentTab === tab.id;
          const IconComponent = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`min-w-0 flex flex-col items-center justify-center h-full min-h-[44px] px-0.5 transition-all relative ${
                isActive
                  ? 'text-emerald-800 dark:text-emerald-300 font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 font-medium'
              }`}
            >
              <div
                className={`p-1.5 rounded-2xl transition-all ${
                  isActive
                    ? 'bg-gradient-to-b from-emerald-100 to-amber-100/60 dark:from-emerald-950 dark:to-slate-800 border border-amber-400/40 shadow-sm scale-105'
                    : 'hover:bg-slate-100/50 dark:hover:bg-slate-800/50'
                }`}
              >
                <IconComponent
                  className={`w-4 h-4 sm:w-5 sm:h-5 ${
                    isActive
                      ? 'text-emerald-800 dark:text-emerald-300 stroke-[2.4]'
                      : 'stroke-[1.8]'
                  }`}
                />
              </div>
              <span className="text-[10px] mt-0.5 tracking-tight truncate max-w-full whitespace-nowrap">
                {tab.label}
              </span>
              {isActive && (
                <div className="w-1.5 h-1.5 rounded-full bg-amber-500 shadow-sm absolute bottom-1" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
