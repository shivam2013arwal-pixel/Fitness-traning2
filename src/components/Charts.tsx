import React, { useMemo, useState } from 'react';
import { formatDisplayDate, formatShortAxisDate } from '../utils/analytics';

export interface ChartPoint {
  date: string;
  value: number;
  secondaryLabel?: string;
}

interface InteractiveLineChartProps {
  points: ChartPoint[];
  targetValue?: number;
  unit: string;
  accentColor?: string;
  selectedDate?: string;
  onSelectDate?: (date: string) => void;
  height?: number;
}

export const InteractiveLineChart: React.FC<InteractiveLineChartProps> = ({
  points,
  targetValue = 0,
  unit,
  accentColor = '#FF5A1F',
  selectedDate,
  onSelectDate,
  height = 230,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 680;
  const padLeft = 46;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 32;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const { maxVal, coords, linePath, areaPath, targetY, yTicks } = useMemo(() => {
    const rawMax = Math.max(
      ...points.map((p) => p.value),
      targetValue > 0 ? targetValue * 1.12 : 10,
      1
    );
    const niceMax = rawMax <= 10 ? Math.ceil(rawMax) : Math.ceil(rawMax / 5) * 5;

    const pts = points.map((p, i) => {
      const x =
        points.length <= 1
          ? padLeft + innerW / 2
          : padLeft + (i / (points.length - 1)) * innerW;
      const y = padTop + innerH - Math.min(1, Math.max(0, p.value / niceMax)) * innerH;
      return { ...p, x, y };
    });

    let dLine = '';
    pts.forEach((pt, idx) => {
      if (idx === 0) {
        dLine += `M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      } else {
        const prev = pts[idx - 1];
        const cx = ((prev.x + pt.x) / 2).toFixed(1);
        dLine += ` C ${cx} ${prev.y.toFixed(1)}, ${cx} ${pt.y.toFixed(1)}, ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      }
    });

    const baselineY = padTop + innerH;
    const dArea =
      pts.length > 0
        ? `${dLine} L ${pts[pts.length - 1].x.toFixed(1)} ${baselineY} L ${pts[0].x.toFixed(1)} ${baselineY} Z`
        : '';

    const tgtY =
      targetValue > 0 && targetValue <= niceMax
        ? padTop + innerH - (targetValue / niceMax) * innerH
        : null;

    const ticks = [0, 0.5, 1].map((ratio) => ({
      val: Number((niceMax * ratio).toFixed(niceMax <= 12 ? 1 : 0)),
      y: padTop + innerH - ratio * innerH,
    }));

    return {
      maxVal: niceMax,
      coords: pts,
      linePath: dLine,
      areaPath: dArea,
      targetY: tgtY,
      yTicks: ticks,
    };
  }, [points, targetValue, innerW, innerH]);

  const activePoint =
    hoverIdx !== null && coords[hoverIdx]
      ? coords[hoverIdx]
      : selectedDate
        ? coords.find((c) => c.date === selectedDate) || coords[coords.length - 1]
        : coords[coords.length - 1];

  const formatCompact = (v: number) => {
    if (v >= 10000) return `${(v / 1000).toFixed(1)}k`;
    if (Number.isInteger(v)) return v.toLocaleString();
    return v.toFixed(1);
  };

  const gradientId = useMemo(
    () => `line_grad_${Math.random().toString(36).slice(2, 8)}`,
    []
  );

  return (
    <div className="relative w-full select-none">
      {/* Live telemetry readout header */}
      {activePoint && (
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 px-3.5 py-2 text-xs">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: accentColor }}
            />
            <span className="font-medium text-[var(--text-secondary)]">
              {formatDisplayDate(activePoint.date)}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
              {Number.isInteger(activePoint.value)
                ? activePoint.value.toLocaleString()
                : activePoint.value.toFixed(2)}{' '}
              <span className="text-xs font-normal text-[var(--text-secondary)]">{unit}</span>
            </span>
            {targetValue > 0 && (
              <span
                className={`rounded-md px-2 py-0.5 font-mono-num text-[11px] font-semibold ${
                  activePoint.value >= targetValue
                    ? 'bg-[#22C55E]/15 text-[#22C55E]'
                    : 'bg-[#FF5A1F]/15 text-[#FF5A1F]'
                }`}
              >
                {Math.round((activePoint.value / targetValue) * 100)}% of target
              </span>
            )}
          </div>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.34" />
            <stop offset="85%" stopColor={accentColor} stopOpacity="0.03" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines & Y axis labels */}
        {yTicks.map((t, idx) => (
          <g key={idx}>
            <line
              x1={padLeft}
              y1={t.y}
              x2={width - padRight}
              y2={t.y}
              stroke="var(--border-subtle)"
              strokeDasharray={idx === 0 ? undefined : '4 4'}
              strokeWidth="1"
            />
            <text
              x={padLeft - 8}
              y={t.y + 4}
              textAnchor="end"
              fill="var(--text-muted)"
              fontSize="10.5"
              className="font-mono-num"
            >
              {formatCompact(t.val)}
            </text>
          </g>
        ))}

        {/* Target reference line */}
        {targetY !== null && targetValue <= maxVal && (
          <g>
            <line
              x1={padLeft}
              y1={targetY}
              x2={width - padRight}
              y2={targetY}
              stroke="#FFB020"
              strokeWidth="1.25"
              strokeDasharray="5 4"
            />
            <rect
              x={width - padRight - 66}
              y={targetY - 10}
              width="66"
              height="16"
              rx="4"
              fill="var(--bg-surface)"
              stroke="#FFB020"
              strokeOpacity="0.5"
            />
            <text
              x={width - padRight - 33}
              y={targetY + 1}
              textAnchor="middle"
              fill="#FFB020"
              fontSize="9.5"
              fontWeight="700"
              className="font-mono-num"
            >
              GOAL {formatCompact(targetValue)}
            </text>
          </g>
        )}

        {/* Area & Line */}
        {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke={accentColor}
            strokeWidth="2.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Active vertical crosshair */}
        {activePoint && (
          <line
            x1={activePoint.x}
            y1={padTop}
            x2={activePoint.x}
            y2={padTop + innerH}
            stroke={accentColor}
            strokeOpacity="0.4"
            strokeDasharray="3 3"
            strokeWidth="1.2"
          />
        )}

        {/* Points & invisible wide hit targets */}
        {coords.map((pt, i) => {
          const isSelected = pt.date === selectedDate;
          const isHovered = hoverIdx === i;
          const showLabel =
            coords.length <= 8 ||
            i === 0 ||
            i === coords.length - 1 ||
            i % Math.ceil(coords.length / 6) === 0;

          const sliceW = innerW / Math.max(1, coords.length);

          return (
            <g key={pt.date}>
              {showLabel && (
                <text
                  x={pt.x}
                  y={height - 8}
                  textAnchor="middle"
                  fill={isSelected || isHovered ? 'var(--text-primary)' : 'var(--text-muted)'}
                  fontSize="10.5"
                  fontWeight={isSelected || isHovered ? '600' : '400'}
                  className="font-mono-num"
                >
                  {formatShortAxisDate(pt.date)}
                </text>
              )}

              {(coords.length <= 16 || isHovered || isSelected || pt.value > 0) && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? 6 : isSelected ? 5 : 3.5}
                  fill={isHovered || isSelected ? accentColor : 'var(--bg-surface)'}
                  stroke={accentColor}
                  strokeWidth={isHovered || isSelected ? 2.5 : 2}
                />
              )}

              <rect
                x={pt.x - sliceW / 2}
                y={padTop}
                width={Math.max(16, sliceW)}
                height={innerH + 24}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoverIdx(i)}
                onTouchStart={() => setHoverIdx(i)}
                onClick={() => onSelectDate?.(pt.date)}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
};

interface InteractiveBarChartProps {
  points: ChartPoint[];
  targetValue?: number;
  unit: string;
  selectedDate?: string;
  onSelectDate?: (date: string) => void;
  height?: number;
}

export const InteractiveBarChart: React.FC<InteractiveBarChartProps> = ({
  points,
  targetValue = 0,
  unit,
  selectedDate,
  onSelectDate,
  height = 230,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 680;
  const padLeft = 44;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 32;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const maxVal = useMemo(() => {
    const raw = Math.max(...points.map((p) => p.value), targetValue > 0 ? targetValue * 1.1 : 10, 1);
    return raw <= 10 ? Math.ceil(raw) : Math.ceil(raw / 5) * 5;
  }, [points, targetValue]);

  const activeIdx =
    hoverIdx !== null
      ? hoverIdx
      : selectedDate
        ? Math.max(
            0,
            points.findIndex((p) => p.date === selectedDate)
          )
        : points.length - 1;

  const activePoint = points[activeIdx] || points[points.length - 1];
  const slotW = innerW / Math.max(1, points.length);
  const barW = Math.min(34, Math.max(6, slotW * 0.64));

  return (
    <div className="relative w-full select-none">
      {activePoint && (
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 px-3.5 py-2 text-xs">
          <span className="font-medium text-[var(--text-secondary)]">
            {formatDisplayDate(activePoint.date)}{' '}
            <span className="text-[var(--text-muted)]">(Tap bar to inspect day)</span>
          </span>
          <span className="font-mono-num text-sm font-bold text-[var(--text-primary)]">
            {activePoint.value.toLocaleString()}{' '}
            <span className="text-xs font-normal text-[var(--text-secondary)]">{unit}</span>
          </span>
        </div>
      )}

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-visible"
        onMouseLeave={() => setHoverIdx(null)}
      >
        {[0, 0.5, 1].map((ratio, idx) => {
          const y = padTop + innerH - ratio * innerH;
          const val = Math.round(maxVal * ratio);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="var(--border-subtle)"
                strokeDasharray={idx === 0 ? undefined : '4 4'}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fill="var(--text-muted)"
                fontSize="10.5"
                className="font-mono-num"
              >
                {val >= 10000 ? `${(val / 1000).toFixed(0)}k` : val}
              </text>
            </g>
          );
        })}

        {targetValue > 0 && targetValue <= maxVal && (
          <line
            x1={padLeft}
            y1={padTop + innerH - (targetValue / maxVal) * innerH}
            x2={width - padRight}
            y2={padTop + innerH - (targetValue / maxVal) * innerH}
            stroke="#FFB020"
            strokeDasharray="5 4"
            strokeWidth="1.2"
          />
        )}

        {points.map((pt, i) => {
          const centerX = padLeft + slotW * i + slotW / 2;
          const ratio = Math.min(1, Math.max(0, pt.value / maxVal));
          const bHeight = pt.value > 0 ? Math.max(4, ratio * innerH) : 2;
          const y = padTop + innerH - bHeight;
          const isHovered = hoverIdx === i;
          const isSelected = pt.date === selectedDate;
          const metGoal = targetValue > 0 && pt.value >= targetValue;
          const showLabel =
            points.length <= 8 ||
            i === 0 ||
            i === points.length - 1 ||
            i % Math.ceil(points.length / 6) === 0;

          return (
            <g
              key={pt.date}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(i)}
              onTouchStart={() => setHoverIdx(i)}
              onClick={() => onSelectDate?.(pt.date)}
            >
              <rect
                x={centerX - slotW / 2}
                y={padTop}
                width={slotW}
                height={innerH + 24}
                fill={isHovered ? 'var(--accent-glow)' : 'transparent'}
                rx="6"
              />
              <rect
                x={centerX - barW / 2}
                y={y}
                width={barW}
                height={bHeight}
                rx={Math.min(6, barW / 2)}
                fill={
                  pt.value === 0
                    ? 'var(--border-subtle)'
                    : metGoal
                      ? '#FFB020'
                      : '#FF5A1F'
                }
                opacity={isHovered || isSelected ? 1 : 0.86}
                stroke={isSelected ? 'var(--text-primary)' : 'none'}
                strokeWidth={isSelected ? 1.5 : 0}
              />
              {showLabel && (
                <text
                  x={centerX}
                  y={height - 8}
                  textAnchor="middle"
                  fill={isSelected || isHovered ? 'var(--text-primary)' : 'var(--text-muted)'}
                  fontSize="10.5"
                  fontWeight={isSelected || isHovered ? '600' : '400'}
                  className="font-mono-num"
                >
                  {formatShortAxisDate(pt.date)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  displayValue: string;
  color: string;
}

interface InteractiveDonutChartProps {
  slices: DonutSlice[];
  centerTitle: string;
  centerValue: string;
  centerSubtext?: string;
}

export const InteractiveDonutChart: React.FC<InteractiveDonutChartProps> = ({
  slices,
  centerTitle,
  centerValue,
  centerSubtext,
}) => {
  const [activeId, setActiveId] = useState<string | null>(null);

  const total = slices.reduce((acc, s) => acc + Math.max(0, s.value), 0);
  const size = 196;
  const strokeWidth = 22;
  const radius = (size - strokeWidth - 12) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeFraction = 0;
  const computedArcs = slices.map((slice) => {
    const frac = total > 0 ? Math.max(0, slice.value) / total : 0;
    const dash = frac * circumference;
    const offset = -cumulativeFraction * circumference;
    cumulativeFraction += frac;
    return {
      ...slice,
      frac,
      dash,
      offset,
    };
  });

  const activeSlice = computedArcs.find((a) => a.id === activeId) || null;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative flex shrink-0 items-center justify-center">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--bg-elevated)"
            strokeWidth={strokeWidth}
          />
          {total > 0 ? (
            computedArcs.map((arc) => {
              if (arc.value <= 0) return null;
              const isSelected = activeId === arc.id;
              return (
                <circle
                  key={arc.id}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={arc.color}
                  strokeWidth={isSelected ? strokeWidth + 4 : strokeWidth}
                  strokeDasharray={`${Math.max(0, arc.dash - 2)} ${circumference}`}
                  strokeDashoffset={arc.offset}
                  strokeLinecap="butt"
                  className="cursor-pointer transition-all duration-200"
                  onMouseEnter={() => setActiveId(arc.id)}
                  onMouseLeave={() => setActiveId(null)}
                  onClick={() => setActiveId((prev) => (prev === arc.id ? null : arc.id))}
                />
              );
            })
          ) : (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="var(--border-subtle)"
              strokeWidth={strokeWidth}
              strokeDasharray="6 6"
            />
          )}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
          <span className="text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
            {activeSlice ? activeSlice.label : centerTitle}
          </span>
          <span className="font-mono-num mt-0.5 text-xl font-bold text-[var(--text-primary)]">
            {activeSlice ? activeSlice.displayValue : centerValue}
          </span>
          <span className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
            {activeSlice
              ? `${Math.round(activeSlice.frac * 100)}% share`
              : centerSubtext || (total === 0 ? 'No logs yet' : 'Tap arc to inspect')}
          </span>
        </div>
      </div>

      <div className="grid w-full flex-1 grid-cols-1 gap-2">
        {computedArcs.map((arc) => {
          const pct = total > 0 ? Math.round(arc.frac * 100) : 0;
          const isSelected = activeId === arc.id;
          return (
            <button
              key={arc.id}
              type="button"
              onMouseEnter={() => setActiveId(arc.id)}
              onMouseLeave={() => setActiveId(null)}
              onClick={() => setActiveId((prev) => (prev === arc.id ? null : arc.id))}
              className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                isSelected
                  ? 'border-[#FF5A1F] bg-[#FF5A1F]/10'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: arc.color }}
                />
                <span className="font-medium text-[var(--text-primary)]">{arc.label}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                  {arc.displayValue}
                </span>
                <span className="font-mono-num w-9 text-right text-[11px] text-[var(--text-muted)]">
                  {pct}%
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
