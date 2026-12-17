import React, { useMemo, useId } from 'react';
import type { BeadShape, TasbeehSkin } from '../data/tasbeehCatalog';

interface RealisticEgyptianTasbeehProps {
  skin: TasbeehSkin;
  count: number;
  isSliding: boolean;
  slidePulseKey: number;
}

interface PointOnLoop {
  x: number;
  y: number;
  angleDeg: number;
}

const LOOP_CX = 252;
const LOOP_CY = 104;
const LOOP_RX = 166;
const LOOP_RY = 76;
const TOTAL_BEADS = 33;
const SHAHED_MARGIN = 26;
const DIVIDER_GAP = 7;

interface ArcTable {
  totalLength: number;
  samples: Array<{ s: number; x: number; y: number; angleDeg: number }>;
}

function buildEllipseArcTable(): ArcTable {
  const N = 720;
  const raw: Array<{ x: number; y: number; angleDeg: number; s: number }> = [];
  let accum = 0;

  for (let i = 0; i <= N; i++) {
    // Start at t = PI (far-left anchor where Al-Shahed sits) and sweep clockwise
    const t = Math.PI + (i / N) * Math.PI * 2;
    const x = LOOP_CX + LOOP_RX * Math.cos(t);
    const y = LOOP_CY + LOOP_RY * Math.sin(t);
    const dx = -LOOP_RX * Math.sin(t);
    const dy = LOOP_RY * Math.cos(t);
    const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

    if (i > 0) {
      const prev = raw[i - 1];
      accum += Math.hypot(x - prev.x, y - prev.y);
    }
    raw.push({ x, y, angleDeg, s: accum });
  }

  return {
    totalLength: accum,
    samples: raw,
  };
}

const ELLIPSE_TABLE = buildEllipseArcTable();

function sampleAtArc(sTarget: number): PointOnLoop {
  const { totalLength, samples } = ELLIPSE_TABLE;
  const s = ((sTarget % totalLength) + totalLength) % totalLength;

  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].s < s) lo = mid + 1;
    else hi = mid;
  }

  const p1 = samples[Math.max(0, lo - 1)];
  const p2 = samples[lo];
  const span = Math.max(0.0001, p2.s - p1.s);
  const ratio = Math.max(0, Math.min(1, (s - p1.s) / span));

  // Unwrap angle across -180/180 boundary
  let dAngle = p2.angleDeg - p1.angleDeg;
  if (dAngle > 180) dAngle -= 360;
  if (dAngle < -180) dAngle += 360;

  return {
    x: p1.x + (p2.x - p1.x) * ratio,
    y: p1.y + (p2.y - p1.y) * ratio,
    angleDeg: p1.angleDeg + dAngle * ratio,
  };
}

function dividerOffsetBeforeBead(beadIndex: number): number {
  let offset = 0;
  if (beadIndex >= 11) offset += DIVIDER_GAP;
  if (beadIndex >= 22) offset += DIVIDER_GAP;
  return offset;
}

function renderSingleBeadShape(
  shape: BeadShape,
  gradId: string,
  rimId: string,
  hlId: string,
  skin: TasbeehSkin
) {
  const stroke = skin.secondaryColor;

  switch (shape) {
    case 'oval':
    case 'barrel':
      return (
        <>
          <ellipse
            cx="0"
            cy="0"
            rx="10.4"
            ry="7.8"
            fill={`url(#${gradId})`}
            stroke={stroke}
            strokeWidth="0.6"
          />
          <ellipse cx="0" cy="0" rx="10.4" ry="7.8" fill={`url(#${rimId})`} opacity="0.45" />
          {shape === 'barrel' && (
            <>
              <line x1="-5" y1="-7.2" x2="-5" y2="7.2" stroke={skin.ringAccent} strokeWidth="0.8" opacity="0.7" />
              <line x1="5" y1="-7.2" x2="5" y2="7.2" stroke={skin.ringAccent} strokeWidth="0.8" opacity="0.7" />
            </>
          )}
          <ellipse cx="-2.8" cy="-3.2" rx="4.2" ry="1.8" fill={`url(#${hlId})`} opacity="0.82" />
        </>
      );

    case 'faceted':
    case 'octagon':
      return (
        <>
          <polygon
            points="-9.5,-3 -4.5,-8.5 4.5,-8.5 9.5,-3 9.5,3 4.5,8.5 -4.5,8.5 -9.5,3"
            fill={`url(#${gradId})`}
            stroke={stroke}
            strokeWidth="0.6"
          />
          <polygon
            points="-5.5,-2 -2.5,-5 2.5,-5 5.5,-2 5.5,2 2.5,5 -2.5,5 -5.5,2"
            fill="none"
            stroke={skin.highlightColor}
            strokeWidth="0.55"
            opacity="0.5"
          />
          <ellipse cx="-2.4" cy="-3.4" rx="3.4" ry="1.7" fill={`url(#${hlId})`} opacity="0.78" />
        </>
      );

    case 'diamond':
    case 'lantern':
      return (
        <>
          <polygon
            points="-10.2,0 -5,-7.6 5,-7.6 10.2,0 5,7.6 -5,7.6"
            fill={`url(#${gradId})`}
            stroke={stroke}
            strokeWidth="0.6"
          />
          <line x1="-8" y1="0" x2="8" y2="0" stroke={skin.ringAccent} strokeWidth="0.55" opacity="0.5" />
          <ellipse cx="-2.4" cy="-3.2" rx="3.5" ry="1.6" fill={`url(#${hlId})`} opacity="0.8" />
        </>
      );

    case 'royal':
      return (
        <>
          <circle cx="0" cy="0" r="9.4" fill={`url(#${gradId})`} stroke={stroke} strokeWidth="0.6" />
          <circle cx="0" cy="0" r="9.4" fill={`url(#${rimId})`} opacity="0.45" />
          <circle
            cx="0"
            cy="0"
            r="6.2"
            fill="none"
            stroke={skin.ringAccent}
            strokeWidth="0.7"
            strokeDasharray="2 1.5"
            opacity="0.8"
          />
          <ellipse cx="-2.8" cy="-3.4" rx="3.4" ry="2.1" transform="rotate(-24 -2.8 -3.4)" fill={`url(#${hlId})`} opacity="0.85" />
        </>
      );

    case 'sphere':
    default:
      return (
        <>
          <circle cx="0" cy="0" r="9.3" fill={`url(#${gradId})`} stroke={stroke} strokeWidth="0.6" />
          <circle cx="0" cy="0" r="9.3" fill={`url(#${rimId})`} opacity="0.48" />
          <ellipse
            cx="-2.8"
            cy="-3.4"
            rx="3.4"
            ry="2"
            transform="rotate(-25 -2.8 -3.4)"
            fill={`url(#${hlId})`}
            opacity="0.88"
          />
        </>
      );
  }
}

export const RealisticEgyptianTasbeeh: React.FC<RealisticEgyptianTasbeehProps> = ({
  skin,
  count,
  isSliding,
  slidePulseKey,
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `egy_bead_${uid}`;
  const rimId = `egy_rim_${uid}`;
  const hlId = `egy_hl_${uid}`;
  const shahedGradId = `egy_shahed_${uid}`;
  const shadowFilterId = `egy_shadow_${uid}`;

  const countedInRound = count % TOTAL_BEADS;
  const justMovedIdx = count > 0 ? (count - 1) % TOTAL_BEADS : -1;

  const { beadPositions, dividerPositions } = useMemo(() => {
    const L = ELLIPSE_TABLE.totalLength;
    const totalDividerSpace = DIVIDER_GAP * 2;
    const fingerPullGap = 56;
    const usableArc = L - SHAHED_MARGIN * 2 - fingerPullGap - totalDividerSpace;
    const beadStep = usableArc / TOTAL_BEADS;

    const beads: Array<{
      index: number;
      point: PointOnLoop;
      isCounted: boolean;
      isJustMoved: boolean;
    }> = [];

    for (let i = 0; i < TOTAL_BEADS; i++) {
      const isCounted = i < countedInRound;
      const divOffset = dividerOffsetBeforeBead(i);
      let s: number;

      if (isCounted) {
        s = SHAHED_MARGIN + 11 + i * beadStep + divOffset;
      } else {
        const remainingFromEnd = TOTAL_BEADS - 1 - i;
        const divAfter = totalDividerSpace - divOffset;
        s = L - SHAHED_MARGIN - 11 - remainingFromEnd * beadStep - divAfter;
      }

      beads.push({
        index: i,
        point: sampleAtArc(s),
        isCounted,
        isJustMoved: i === justMovedIdx,
      });
    }

    // Two metallic divider discs (between 11th/12th and 22nd/23rd beads)
    const dividers = [11, 22].map((afterIndex) => {
      const prevBead = beads[afterIndex - 1];
      const nextBead = beads[afterIndex];
      const sameSide = prevBead.isCounted === nextBead.isCounted;
      let sDiv: number;

      if (prevBead.isCounted) {
        sDiv =
          SHAHED_MARGIN +
          11 +
          (afterIndex - 0.5) * beadStep +
          dividerOffsetBeforeBead(afterIndex - 1) +
          (sameSide ? DIVIDER_GAP * 0.5 : 0);
      } else {
        const remainingFromEnd = TOTAL_BEADS - 1 - afterIndex;
        const divAfter = totalDividerSpace - dividerOffsetBeforeBead(afterIndex);
        sDiv =
          L -
          SHAHED_MARGIN -
          11 -
          (remainingFromEnd + 0.5) * beadStep -
          divAfter -
          DIVIDER_GAP * 0.5;
      }

      return sampleAtArc(sDiv);
    });

    return { beadPositions: beads, dividerPositions: dividers };
  }, [countedInRound, justMovedIdx]);

  // Al-Shahed anchor on the far-left of the loop (x = 86, y = 104)
  const shahedX = LOOP_CX - LOOP_RX; // 86
  const shahedY = LOOP_CY; // 104

  return (
    <div dir="ltr" className="w-full relative select-none">
      <svg
        viewBox="0 0 440 218"
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="سبحة مصرية حقيقية بثلاث وثلاثين حبة"
      >
        <defs>
          <radialGradient id={gradId} cx="32%" cy="28%" r="74%">
            <stop offset="0%" stopColor={skin.highlightColor} />
            <stop offset="38%" stopColor={skin.primaryColor} />
            <stop offset="86%" stopColor={skin.secondaryColor} />
            <stop offset="100%" stopColor="#070a0f" stopOpacity="0.94" />
          </radialGradient>

          <radialGradient id={rimId} cx="78%" cy="80%" r="48%">
            <stop offset="0%" stopColor={skin.highlightColor} stopOpacity="0.45" />
            <stop offset="65%" stopColor={skin.primaryColor} stopOpacity="0" />
          </radialGradient>

          <radialGradient id={hlId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
            <stop offset="65%" stopColor="#ffffff" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={shahedGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={skin.highlightColor} />
            <stop offset="38%" stopColor={skin.primaryColor} />
            <stop offset="88%" stopColor={skin.secondaryColor} />
            <stop offset="100%" stopColor="#070a0f" />
          </linearGradient>

          <filter id={shadowFilterId} x="-25%" y="-25%" width="150%" height="165%">
            <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#000000" floodOpacity="0.34" />
          </filter>
        </defs>

        {/* Soft felt / cloth resting shadow beneath the entire closed loop */}
        <ellipse
          cx={LOOP_CX}
          cy={LOOP_CY + 9}
          rx={LOOP_RX + 4}
          ry={LOOP_RY + 2}
          fill="none"
          stroke="#000000"
          strokeOpacity="0.16"
          strokeWidth="12"
        />

        {/* Continuous Closed Braided Silk Cord (الخيط الحرير المبروم) */}
        <ellipse
          cx={LOOP_CX}
          cy={LOOP_CY}
          rx={LOOP_RX}
          ry={LOOP_RY}
          fill="none"
          stroke={skin.cordColor}
          strokeWidth="3.6"
        />
        <ellipse
          cx={LOOP_CX}
          cy={LOOP_CY}
          rx={LOOP_RX}
          ry={LOOP_RY}
          fill="none"
          stroke={skin.ringAccent}
          strokeWidth="1.2"
          strokeDasharray="3.5 3.5"
          strokeOpacity="0.72"
        />

        {/* Two Authentic Egyptian Metallic Divider Discs (الفواصل كل ١١ حبة) */}
        {dividerPositions.map((divPt, idx) => (
          <g
            key={`div_${idx}`}
            transform={`translate(${divPt.x.toFixed(2)}, ${divPt.y.toFixed(2)}) rotate(${divPt.angleDeg.toFixed(1)})`}
            filter={`url(#${shadowFilterId})`}
          >
            <rect
              x="-2.2"
              y="-8.5"
              width="4.4"
              height="17"
              rx="2"
              fill={skin.ringAccent}
              stroke={skin.secondaryColor}
              strokeWidth="0.6"
            />
            <line x1="0" y1="-7" x2="0" y2="7" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="0.8" />
          </g>
        ))}

        {/* All 33 Real Beads Strung Around the Loop */}
        <g filter={`url(#${shadowFilterId})`}>
          {beadPositions.map(({ index, point, isJustMoved }) => {
            const scale = isJustMoved && isSliding ? 1.24 : 1;
            return (
              <g
                key={`bead_${index}_${isJustMoved ? slidePulseKey : 's'}`}
                style={{
                  transition: 'transform 210ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                transform={`translate(${point.x.toFixed(2)}, ${point.y.toFixed(2)}) rotate(${point.angleDeg.toFixed(1)}) scale(${scale})`}
              >
                {/* Metallic thread-hole collars on both ends of the bead */}
                {skin.tier !== 'classic' && (
                  <>
                    <rect
                      x="-10.8"
                      y="-2.4"
                      width="2"
                      height="4.8"
                      rx="0.8"
                      fill={skin.ringAccent}
                    />
                    <rect
                      x="8.8"
                      y="-2.4"
                      width="2"
                      height="4.8"
                      rx="0.8"
                      fill={skin.ringAccent}
                    />
                  </>
                )}

                {renderSingleBeadShape(skin.shape, gradId, rimId, hlId, skin)}

                {/* Wood grain / Crystal vein texture */}
                {skin.finish === 'wood' && (
                  <path
                    d="M-6,-3 Q0,-1 6,-3 M-6,3 Q0,5 6,2"
                    fill="none"
                    stroke="#000000"
                    strokeOpacity="0.25"
                    strokeWidth="0.7"
                  />
                )}
                {skin.finish === 'crystal' && (
                  <path
                    d="M-5,-2 Q-1,-4 2,1 T6,-2"
                    fill="none"
                    stroke="#ffffff"
                    strokeOpacity="0.35"
                    strokeWidth="0.7"
                  />
                )}
                {skin.shimmer && (
                  <circle cx="3.8" cy="-3.5" r="1.1" fill="#ffffff" opacity="0.9" />
                )}

                {/* Soft ripple ring on the active pulled bead */}
                {isJustMoved && isSliding && (
                  <circle
                    cx="0"
                    cy="0"
                    r="13.5"
                    fill="none"
                    stroke={skin.ringAccent}
                    strokeWidth="1.4"
                    strokeOpacity="0.8"
                  />
                )}
              </g>
            );
          })}
        </g>

        {/* Authentic Egyptian Al-Shahed / Al-Mi'dhanah (الشاهد / المئذنة) + Silken Tassel (الشرابة) */}
        <g filter={`url(#${shadowFilterId})`}>
          {/* Connecting braided loop cord entering Al-Shahed */}
          <path
            d={`M ${shahedX + 3} ${shahedY - 11} Q ${shahedX - 8} ${shahedY - 5} ${shahedX - 10} ${shahedY} Q ${shahedX - 8} ${shahedY + 5} ${shahedX + 3} ${shahedY + 11}`}
            fill="none"
            stroke={skin.cordColor}
            strokeWidth="3.5"
            strokeLinecap="round"
          />

          {/* Decorative metallic collar connecting loop into Al-Shahed */}
          <rect
            x={shahedX - 15}
            y={shahedY - 7}
            width="6"
            height="14"
            rx="2.5"
            fill={skin.ringAccent}
            stroke={skin.secondaryColor}
            strokeWidth="0.6"
          />

          {/* Turned Egyptian Minaret Finial (المئذنة / الشاهد) lying horizontally on the left */}
          <path
            d={`
              M ${shahedX - 15} ${shahedY - 8.5}
              C ${shahedX - 24} ${shahedY - 12}, ${shahedX - 35} ${shahedY - 10}, ${shahedX - 44} ${shahedY - 5.5}
              L ${shahedX - 54} ${shahedY - 4}
              C ${shahedX - 58} ${shahedY - 2.5}, ${shahedX - 58} ${shahedY + 2.5}, ${shahedX - 54} ${shahedY + 4}
              L ${shahedX - 44} ${shahedY + 5.5}
              C ${shahedX - 35} ${shahedY + 10}, ${shahedX - 24} ${shahedY + 12}, ${shahedX - 15} ${shahedY + 8.5}
              Z
            `}
            fill={`url(#${shahedGradId})`}
            stroke={skin.secondaryColor}
            strokeWidth="0.8"
          />
          {/* Turned metallic rings on Al-Shahed */}
          <rect x={shahedX - 45} y={shahedY - 6} width="2.5" height="12" rx="1" fill={skin.ringAccent} />
          <rect x={shahedX - 29} y={shahedY - 10.5} width="2.2" height="21" rx="1" fill={skin.ringAccent} opacity="0.85" />
          {/* Specular shine on Al-Shahed */}
          <ellipse
            cx={shahedX - 31}
            cy={shahedY - 4.5}
            rx="12"
            ry="2.2"
            fill={`url(#${hlId})`}
            opacity="0.72"
          />

          {/* Hanging Egyptian Silk Tassel (الشرابة / الكركوشة المصرية) draping naturally down from tip of Al-Shahed */}
          <g
            style={{
              transformOrigin: `${shahedX - 57}px ${shahedY}px`,
              transform: isSliding ? 'rotate(-8deg)' : 'rotate(0deg)',
              transition: 'transform 220ms ease-out',
            }}
          >
            {/* Hanging cord neck */}
            <path
              d={`M ${shahedX - 57} ${shahedY} Q ${shahedX - 66} ${shahedY + 8} ${shahedX - 66} ${shahedY + 20}`}
              fill="none"
              stroke={skin.cordColor}
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            {/* Brass / Silver Tassel Cap (الطرپوش) */}
            <path
              d={`M ${shahedX - 71} ${shahedY + 20} L ${shahedX - 61} ${shahedY + 20} L ${shahedX - 58} ${shahedY + 30} L ${shahedX - 74} ${shahedY + 30} Z`}
              fill={skin.ringAccent}
              stroke={skin.secondaryColor}
              strokeWidth="0.7"
            />
            {/* Wrapped Silk Knot Ring */}
            <rect
              x={shahedX - 74.5}
              y={shahedY + 30}
              width="17"
              height="4.5"
              rx="1.8"
              fill={skin.cordColor}
              stroke={skin.ringAccent}
              strokeWidth="0.7"
            />
            {/* Rich Multi-Strand Silk Tassel Threads */}
            {[
              { dx: -6.5, h: 42, w: 2.1, col: skin.tasselColor },
              { dx: -4, h: 48, w: 2.3, col: skin.cordColor },
              { dx: -1.5, h: 52, w: 2.5, col: skin.tasselColor },
              { dx: 1.2, h: 52, w: 2.5, col: skin.cordColor },
              { dx: 3.8, h: 48, w: 2.3, col: skin.tasselColor },
              { dx: 6.2, h: 42, w: 2.1, col: skin.cordColor },
            ].map((strand, sIdx) => (
              <line
                key={`tassel_${sIdx}`}
                x1={shahedX - 66 + strand.dx}
                y1={shahedY + 34}
                x2={shahedX - 66 + strand.dx * 1.25}
                y2={shahedY + 34 + strand.h}
                stroke={strand.col}
                strokeWidth={strand.w}
                strokeLinecap="round"
              />
            ))}
          </g>
        </g>
      </svg>
    </div>
  );
};
