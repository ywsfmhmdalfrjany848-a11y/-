import React from 'react';

interface SectionHeaderArtProps {
  imageSrc: string;
  badgeText?: string;
  title: string;
  subtitle?: string;
  rightAction?: React.ReactNode;
}

export const SectionHeaderArt: React.FC<SectionHeaderArtProps> = ({
  imageSrc,
  badgeText,
  title,
  subtitle,
  rightAction,
}) => {
  return (
    <div className="rounded-3xl overflow-hidden shadow-xl border border-amber-400/40 relative bg-slate-950 text-white mb-5 group transform-gpu">
      <img
        src={imageSrc}
        alt={title}
        className="w-full h-44 sm:h-52 object-cover opacity-85 group-hover:scale-105 transition-transform duration-700"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-emerald-950 via-emerald-950/45 to-transparent flex flex-col justify-end p-5">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0 flex-1">
            {badgeText && (
              <span className="text-xs text-amber-300 font-bold tracking-wider mb-1 block">
                {badgeText}
              </span>
            )}
            <h2 className="text-2xl font-bold font-cairo text-white drop-shadow-sm">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-emerald-100/90 mt-0.5 line-clamp-2">
                {subtitle}
              </p>
            )}
          </div>
          {rightAction && <div className="shrink-0">{rightAction}</div>}
        </div>
      </div>
    </div>
  );
};
