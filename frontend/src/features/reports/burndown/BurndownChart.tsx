import { CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { addWorkdays, utcOf } from "@/features/milestones/format";
import { formatDate } from "@/lib/dates";
import { ChartBox } from "../ChartBox";
import type { BurndownReport } from "./burndownApi";

export type BurndownChartPoint = {
  day: string;
  remaining: number | null;
  burned: number | null;
  scope: number | null;
  ideal: number | null;
  forecast: number | null;
};

const tick = { fill: "var(--color-muted-foreground)", fontSize: 12 };
const formatNum = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const round1 = (n: number): number => Math.round(n * 10) / 10;

function workingDaysRange(start: string, end: string): string[] {
  const days: string[] = [];
  const cursor = utcOf(start);
  const stop = utcOf(end).getTime();
  while (cursor.getTime() <= stop) {
    if (cursor.getUTCDay() % 6 !== 0) days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

/** Builds working-day chart rows for Remaining, Ideal pace, and Forecast, plus overflow wash bounds. */
export function buildBurndownSeries(report: BurndownReport): {
  rows: BurndownChartPoint[];
  afterEnd: string | null;
  lastDay: string;
  forecastStart: string | null;
} {
  if (report.project_start === null || report.project_end === null || report.series.length === 0) {
    return { rows: [], afterEnd: null, lastDay: report.today, forecastStart: null };
  }

  const projectStart = report.project_start;
  const projectEnd = report.project_end;
  const lastSeriesDay = report.series[report.series.length - 1].day;
  const forecastFinish = report.summary.forecast_finish;
  const showForecast = forecastFinish !== null && report.summary.remaining_points > 0;

  const candidates = [projectEnd, report.today, lastSeriesDay, ...(forecastFinish !== null ? [forecastFinish] : [])];
  const lastDay = candidates.reduce((a, b) => (a >= b ? a : b));

  const afterEnd = forecastFinish !== null && forecastFinish > projectEnd ? addWorkdays(projectEnd, 1) : null;

  const daySet = new Set(workingDaysRange(projectStart, lastDay));
  const markers = [
    projectStart,
    projectEnd,
    report.today,
    lastSeriesDay,
    ...(forecastFinish !== null ? [forecastFinish] : []),
    ...(afterEnd !== null ? [afterEnd] : []),
    ...report.milestones.map((m) => m.end),
  ];
  for (const marker of markers) {
    if (marker >= projectStart && marker <= lastDay) daySet.add(marker);
  }
  const days = [...daySet].sort();
  const byDay = new Map(report.series.map((entry) => [entry.day, entry]));

  const forecastStart = showForecast
    ? report.today >= projectStart && report.today <= lastDay
      ? report.today
      : lastSeriesDay
    : null;

  const idealStartIdx = days.indexOf(projectStart);
  const idealEndIdx = days.indexOf(projectEnd);
  const forecastStartIdx = forecastStart !== null ? days.indexOf(forecastStart) : -1;
  const forecastEndIdx = showForecast ? days.indexOf(forecastFinish) : -1;

  const rows: BurndownChartPoint[] = days.map((day, i) => {
    const entry = byDay.get(day);

    let ideal: number | null = null;
    if (idealStartIdx >= 0 && idealEndIdx >= idealStartIdx && i >= idealStartIdx && i <= idealEndIdx) {
      if (idealEndIdx === idealStartIdx) {
        ideal = 0;
      } else {
        const progress = (i - idealStartIdx) / (idealEndIdx - idealStartIdx);
        ideal = round1(report.summary.scope_points * (1 - progress));
      }
    }

    let forecast: number | null = null;
    if (forecastStartIdx >= 0 && forecastEndIdx >= forecastStartIdx && i >= forecastStartIdx && i <= forecastEndIdx) {
      if (forecastEndIdx === forecastStartIdx) {
        forecast = 0;
      } else {
        const progress = (i - forecastStartIdx) / (forecastEndIdx - forecastStartIdx);
        forecast = round1(report.summary.remaining_points * (1 - progress));
      }
    }

    return {
      day,
      remaining: entry?.remaining_points ?? null,
      burned: entry?.burned_points ?? null,
      scope: entry?.scope_points ?? null,
      ideal,
      forecast,
    };
  });

  return { rows, afterEnd, lastDay, forecastStart };
}

export function BurndownTooltip({
  active,
  payload,
  today,
}: {
  active?: boolean;
  payload?: readonly { payload?: BurndownChartPoint }[];
  today: string;
}) {
  if (!active || payload === undefined || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (
    point === undefined ||
    (point.remaining === null &&
      point.burned === null &&
      point.scope === null &&
      point.ideal === null &&
      point.forecast === null)
  ) {
    return null;
  }

  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-sm">
      <div className="font-semibold">{formatDate(point.day, today)}</div>
      {point.remaining !== null && <div>Remaining {formatNum(point.remaining)} pts</div>}
      {point.burned !== null && <div>Burned {formatNum(point.burned)} pts</div>}
      {point.scope !== null && <div>Total scope {formatNum(point.scope)} pts</div>}
      {point.forecast !== null && <div>Forecast {formatNum(point.forecast)} pts</div>}
      {point.ideal !== null && <div>Ideal remaining {formatNum(point.ideal)} pts</div>}
    </div>
  );
}

/** REQ-REPORTS-049: overall project burndown line chart with ideal pace, forecast, milestone markers, and overflow wash. */
export function BurndownChart({ report, selected }: { report: BurndownReport; selected: string | null }) {
  const { summary, today, milestones } = report;
  const { rows, afterEnd, forecastStart } = buildBurndownSeries(report);
  const forecastFinish = summary.forecast_finish;
  const hasToday = rows.some((r) => r.day === today);
  const label = `Overall burndown: ${formatNum(summary.burned_points)} of ${formatNum(summary.scope_points)} points burned; ${formatNum(summary.remaining_points)} points remaining`;

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4">
      <div>
        <h3 className="font-semibold">Overall burndown</h3>
        <p className="text-xs text-muted-foreground">
          Remaining points across all dated milestones, with ideal pace and burn-rate forecast.
        </p>
      </div>
      <div role="img" aria-label={label} className="min-w-0">
        <ChartBox height={280}>
          <ComposedChart data={rows} margin={{ top: 20, right: 16, left: 0, bottom: 4 }}>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
            <XAxis dataKey="day" tick={tick} tickFormatter={(d: string) => formatDate(d, today)} tickMargin={8} />
            <YAxis domain={[0, "auto"]} allowDecimals={false} tick={tick} tickMargin={8} />
            <Tooltip content={(props) => <BurndownTooltip active={props.active} payload={props.payload} today={today} />} />
            {afterEnd !== null && forecastFinish !== null && afterEnd <= forecastFinish && (
              <ReferenceArea x1={afterEnd} x2={forecastFinish} fill="var(--state-blocked)" fillOpacity={0.12} />
            )}
            {milestones.map((m) => {
              const isSelected = m.id === selected;
              return (
                <ReferenceLine
                  key={m.id}
                  x={m.end}
                  stroke={isSelected ? "var(--color-identity)" : "var(--color-muted-foreground)"}
                  strokeDasharray={isSelected ? undefined : "3 3"}
                  strokeWidth={isSelected ? 1.5 : 1}
                  label={{
                    value: m.title,
                    position: "insideTopRight",
                    fill: isSelected ? "var(--color-identity)" : "var(--color-muted-foreground)",
                    fontSize: 12,
                  }}
                />
              );
            })}
            {hasToday && (
              <ReferenceLine
                x={today}
                stroke="var(--color-identity)"
                strokeWidth={1.5}
                label={{ value: "Today", position: "top", fill: "var(--color-identity)", fontSize: 12 }}
              />
            )}
            <Line
              type="monotone"
              dataKey="remaining"
              name="Remaining"
              stroke="var(--state-progress)"
              strokeWidth={2.5}
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
            <Line
              type="linear"
              dataKey="ideal"
              name="Ideal pace"
              stroke="var(--color-muted-foreground)"
              strokeDasharray="5 4"
              strokeWidth={1.5}
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
            {forecastStart !== null && (
              <Line
                type="linear"
                dataKey="forecast"
                name="Forecast"
                stroke="var(--state-done)"
                strokeDasharray="2 4"
                strokeWidth={2.5}
                dot={false}
                connectNulls
                isAnimationActive={false}
              />
            )}
          </ComposedChart>
        </ChartBox>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <i aria-hidden className="inline-block w-4 border-t-[3px] border-state-progress" />
          Remaining
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i aria-hidden className="inline-block w-4 border-t-2 border-dashed border-muted-foreground" />
          Ideal pace
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i aria-hidden className="inline-block w-4 border-t-[3px] border-dotted border-state-done" />
          Forecast
        </span>
      </div>
    </section>
  );
}
