import { differenceInCalendarDays } from "date-fns";
import { EVENT_COLORS } from "@/lib/colors";
import { dt } from "@/lib/dates";
import type { Goal, Season } from "@/lib/types";

/**
 * Season progress chart (Figma 1:2481): green/orange/red status bands, W1–W12 axis,
 * solid lines up to Today and a dashed projection to the end of the season.
 */
export function Trajectory({ goals, season, now }: { goals: Goal[]; season: Season; now: Date }) {
  const W = 1032;
  const PLOT_H = 180;
  const total = Math.max(1, differenceInCalendarDays(dt(season.endDate), dt(season.startDate)));
  const elapsed = Math.min(total, Math.max(0, differenceInCalendarDays(now, dt(season.startDate))));
  const t = elapsed / total;
  const plotW = W * 0.78; // weeks occupy the left ~78%; the band labels sit inside
  const x = (frac: number) => frac * plotW;
  // pace ratio → y: 1.0+ near top of green band, 0.7 at the adjust boundary, ≤0.4 at the bottom
  const y = (ratio: number) => {
    const r = Math.max(0.2, Math.min(1.15, ratio));
    if (r >= 0.9) return 70 - ((r - 0.9) / 0.25) * 60;
    if (r >= 0.7) return 125 - ((r - 0.7) / 0.2) * 55;
    return 180 - ((r - 0.2) / 0.5) * 55;
  };
  const todayX = x(t);
  return (
    <div className="relative h-[220px] w-full">
      <svg
        viewBox={`0 0 ${W} 220`}
        preserveAspectRatio="none"
        role="img"
        aria-label="Goal progress over the season"
        className="absolute inset-0 h-full w-full overflow-visible"
      >
        <rect
          x={0}
          y={0}
          width={plotW}
          height={70}
          fill="var(--accent-green-tint)"
          opacity={0.55}
        />
        <rect
          x={0}
          y={70}
          width={plotW}
          height={55}
          fill="var(--accent-orange-tint)"
          opacity={0.55}
        />
        <rect
          x={0}
          y={125}
          width={plotW}
          height={55}
          fill="var(--accent-red-tint)"
          opacity={0.55}
        />
        {goals.map((g) => {
          const ratio = t > 0 ? g.metric.current / g.metric.target / t : 1;
          const start = y(0.85);
          const now_ = y(ratio);
          const end = y(Math.min(1.1, ratio + 0.15));
          const c = EVENT_COLORS[g.color].solid;
          return (
            <g key={g.id} fill="none" stroke={c} strokeWidth={2.5} strokeLinecap="round">
              <path
                d={`M0 ${start} C ${todayX * 0.4} ${start}, ${todayX * 0.6} ${now_}, ${todayX} ${now_}`}
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={`M${todayX} ${now_} L ${plotW} ${end}`}
                strokeDasharray="6 5"
                vectorEffect="non-scaling-stroke"
              />
            </g>
          );
        })}
        <rect x={todayX - 0.75} y={0} width={1.5} height={PLOT_H} fill="var(--text-primary)" />
      </svg>
      <span className="pointer-events-none absolute top-[6px] left-[10px] text-[12px] font-medium tracking-[0.06px] text-green">
        On track
      </span>
      <span className="pointer-events-none absolute top-[76px] left-[10px] text-[12px] font-medium tracking-[0.06px] text-orange">
        Adjust
      </span>
      <span className="pointer-events-none absolute top-[131px] left-[10px] text-[12px] font-medium tracking-[0.06px] text-red">
        Off track
      </span>
      <span
        className="absolute top-[-2px] -translate-x-1/2 rounded-full bg-inverse px-2 py-[3px] text-[12px] leading-[1.4] font-medium text-white"
        style={{ left: `${(todayX / W) * 100}%` }}
      >
        Today
      </span>
      <div
        className="absolute top-[192px] left-0 flex justify-between"
        style={{ width: `${(plotW / W) * 100}%` }}
      >
        {Array.from({ length: 12 }, (_, i) => (
          <span
            key={i}
            className="text-[12px] tracking-[0.06px] text-fg-tertiary max-sm:even:invisible"
          >
            W{i + 1}
          </span>
        ))}
      </div>
    </div>
  );
}
