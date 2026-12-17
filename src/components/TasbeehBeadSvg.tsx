import React, { useId } from 'react';
import type { BeadShape, TasbeehSkin } from '../data/tasbeehCatalog';

interface TasbeehBeadSvgProps {
  skin: TasbeehSkin;
  size?: number;
  isImam?: boolean;
  orientation?: 'vertical' | 'horizontal';
  className?: string;
}

function renderBeadGeometry(
  shape: BeadShape,
  gradId: string,
  highlightId: string,
  rimId: string,
  skin: TasbeehSkin,
  isImam: boolean
) {
  const strokeColor = skin.secondaryColor;
  const strokeW = isImam ? 1.4 : 1.0;

  switch (shape) {
    case 'oval':
      return (
        <>
          <ellipse
            cx="32"
            cy="32"
            rx={isImam ? '18' : '16'}
            ry={isImam ? '25' : '23'}
            fill={`url(#${gradId})`}
            stroke={strokeColor}
            strokeWidth={strokeW}
          />
          <ellipse
            cx="32"
            cy="32"
            rx={isImam ? '18' : '16'}
            ry={isImam ? '25' : '23'}
            fill={`url(#${rimId})`}
            opacity="0.55"
          />
          <ellipse
            cx="25"
            cy="21"
            rx="4.8"
            ry="9.5"
            transform="rotate(-14 25 21)"
            fill={`url(#${highlightId})`}
            opacity="0.82"
          />
        </>
      );

    case 'faceted':
      return (
        <>
          <polygon
            points="32,7 50,18 54,32 50,46 32,57 14,46 10,32 14,18"
            fill={`url(#${gradId})`}
            stroke={strokeColor}
            strokeWidth={strokeW}
          />
          <polygon
            points="32,12 45,21 45,43 32,52 19,43 19,21"
            fill="none"
            stroke={skin.highlightColor}
            strokeWidth="0.95"
            opacity="0.65"
          />
          <polygon
            points="32,7 50,18 32,26 14,18"
            fill={`url(#${highlightId})`}
            opacity="0.55"
          />
          <polygon
            points="14,46 32,57 50,46 32,42"
            fill="#000000"
            opacity="0.22"
          />
        </>
      );

    case 'barrel':
      return (
        <>
          <rect
            x="14"
            y="9"
            width="36"
            height="46"
            rx="12"
            fill={`url(#${gradId})`}
            stroke={strokeColor}
            strokeWidth={strokeW}
          />
          <rect
            x="14"
            y="9"
            width="36"
            height="46"
            rx="12"
            fill={`url(#${rimId})`}
            opacity="0.45"
          />
          <line
            x1="15"
            y1="19"
            x2="49"
            y2="19"
            stroke={skin.ringAccent}
            strokeWidth="1.4"
            opacity="0.72"
          />
          <line
            x1="15"
            y1="45"
            x2="49"
            y2="45"
            stroke={skin.ringAccent}
            strokeWidth="1.4"
            opacity="0.72"
          />
          <rect
            x="19"
            y="14"
            width="7.5"
            height="35"
            rx="3.75"
            fill={`url(#${highlightId})`}
            opacity="0.68"
          />
        </>
      );

    case 'octagon':
      return (
        <>
          <polygon
            points="22,9 42,9 55,22 55,42 42,55 22,55 9,42 9,22"
            fill={`url(#${gradId})`}
            stroke={strokeColor}
            strokeWidth={strokeW}
          />
          <polygon
            points="25,16 39,16 48,25 48,39 39,48 25,48 16,39 16,25"
            fill="none"
            stroke={skin.highlightColor}
            strokeWidth="1"
            opacity="0.6"
          />
          <circle cx="24" cy="22" r="7" fill={`url(#${highlightId})`} opacity="0.72" />
        </>
      );

    case 'diamond':
      return (
        <>
          <polygon
            points="32,6 56,32 32,58 8,32"
            fill={`url(#${gradId})`}
            stroke={strokeColor}
            strokeWidth={strokeW}
          />
          <polygon
            points="32,14 48,32 32,50 16,32"
            fill="none"
            stroke={skin.highlightColor}
            strokeWidth="1"
            opacity="0.6"
          />
          <polygon
            points="32,9 45,25 32,32 19,25"
            fill={`url(#${highlightId})`}
            opacity="0.68"
          />
        </>
      );

    case 'lantern':
      return (
        <>
          <path
            d="M23,8 L41,8 L45,17 L53,26 L53,38 L45,47 L41,56 L23,56 L19,47 L11,38 L11,26 L19,17 Z"
            fill={`url(#${gradId})`}
            stroke={strokeColor}
            strokeWidth={strokeW}
          />
          <rect x="20" y="7" width="24" height="4" rx="2" fill={skin.ringAccent} />
          <rect x="20" y="53" width="24" height="4" rx="2" fill={skin.ringAccent} />
          <ellipse cx="25" cy="27" rx="5.5" ry="12" fill={`url(#${highlightId})`} opacity="0.7" />
        </>
      );

    case 'royal':
      return (
        <>
          <circle
            cx="32"
            cy="32"
            r={isImam ? '24' : '22'}
            fill={`url(#${gradId})`}
            stroke={strokeColor}
            strokeWidth={strokeW + 0.3}
          />
          <circle
            cx="32"
            cy="32"
            r={isImam ? '24' : '22'}
            fill={`url(#${rimId})`}
            opacity="0.45"
          />
          <circle
            cx="32"
            cy="32"
            r="16.5"
            fill="none"
            stroke={skin.ringAccent}
            strokeWidth="1.2"
            strokeDasharray="3 2"
            opacity="0.85"
          />
          <polygon
            points="32,18 35,28 45,32 35,36 32,46 29,36 19,32 29,28"
            fill={skin.highlightColor}
            opacity="0.52"
          />
          <ellipse
            cx="23"
            cy="21"
            rx="6"
            ry="4"
            transform="rotate(-25 23 21)"
            fill={`url(#${highlightId})`}
            opacity="0.82"
          />
        </>
      );

    case 'sphere':
    default:
      return (
        <>
          <circle
            cx="32"
            cy="32"
            r={isImam ? '24' : '22'}
            fill={`url(#${gradId})`}
            stroke={strokeColor}
            strokeWidth={strokeW}
          />
          <circle
            cx="32"
            cy="32"
            r={isImam ? '24' : '22'}
            fill={`url(#${rimId})`}
            opacity="0.5"
          />
          <ellipse
            cx="23"
            cy="21"
            rx="6.8"
            ry="4.5"
            transform="rotate(-28 23 21)"
            fill={`url(#${highlightId})`}
            opacity="0.85"
          />
          <circle cx="40" cy="42" r="3" fill={skin.highlightColor} opacity="0.22" />
        </>
      );
  }
}

export const TasbeehBeadSvg: React.FC<TasbeehBeadSvgProps> = ({
  skin,
  size = 48,
  isImam = false,
  orientation = 'vertical',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `bead_grad_${uid}`;
  const highlightId = `bead_hl_${uid}`;
  const rimId = `bead_rim_${uid}`;
  const shadowId = `bead_sh_${uid}`;

  const isHorizontal = orientation === 'horizontal';
  const rotateGroup = isHorizontal ? 'rotate(90 32 32)' : undefined;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradId} cx="32%" cy="28%" r="74%">
          <stop offset="0%" stopColor={skin.highlightColor} />
          <stop offset="36%" stopColor={skin.primaryColor} />
          <stop offset="85%" stopColor={skin.secondaryColor} />
          <stop offset="100%" stopColor="#090d14" stopOpacity="0.92" />
        </radialGradient>
        <radialGradient id={rimId} cx="76%" cy="80%" r="48%">
          <stop offset="0%" stopColor={skin.highlightColor} stopOpacity="0.45" />
          <stop offset="65%" stopColor={skin.primaryColor} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={highlightId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
          <stop offset="65%" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <filter id={shadowId} x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="3.2" stdDeviation="2.4" floodColor="#000000" floodOpacity="0.32" />
        </filter>
      </defs>

      <g filter={`url(#${shadowId})`}>
        {/* Subtle metallic cord-hole collars along horizontal axis so bead looks threaded */}
        {isHorizontal && (
          <>
            <rect
              x="5"
              y="28.5"
              width="5"
              height="7"
              rx="1.8"
              fill={skin.ringAccent}
              stroke={skin.secondaryColor}
              strokeWidth="0.6"
            />
            <rect
              x="54"
              y="28.5"
              width="5"
              height="7"
              rx="1.8"
              fill={skin.ringAccent}
              stroke={skin.secondaryColor}
              strokeWidth="0.6"
            />
          </>
        )}

        <g transform={rotateGroup}>
          {renderBeadGeometry(skin.shape, gradId, highlightId, rimId, skin, isImam)}

          {skin.finish === 'wood' && (
            <path
              d="M17,22 Q32,27 47,20 M15,35 Q32,40 49,33 M19,44 Q32,48 45,42"
              fill="none"
              stroke="#000000"
              strokeOpacity="0.26"
              strokeWidth="1.15"
            />
          )}

          {skin.finish === 'crystal' && (
            <path
              d="M18,28 Q29,21 36,33 T48,25"
              fill="none"
              stroke="#ffffff"
              strokeOpacity="0.35"
              strokeWidth="1.1"
            />
          )}

          {skin.shimmer && (
            <circle cx="41" cy="20" r="2.2" fill="#ffffff" opacity="0.9" />
          )}
        </g>
      </g>
    </svg>
  );
};
