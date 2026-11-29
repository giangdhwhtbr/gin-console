import { Bar, BarChart, CartesianGrid, ReferenceLine, Tooltip, XAxis, YAxis } from "recharts";
import { formatDate } from "@/lib/dates";
import { ChartBox } from "../ChartBox";
import type { BurnupDay } from "./statusApi";

export type DailyPoints = {
  day: string;
  done: number;
  scope: number;
};

const tick = { fill: "var(--color-muted-foreground)", fontSize: 12 };
const formatNum = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const round = (n: number): number => Math.round(n * 10) / 10;

/** Points finished and scope change on each working day after the first, from consecutive burn-up entries. */
export function dailyPoints(burnup: readonly BurnupDay[]): DailyPoints[] {
  return burnup.slice(1).map((entry, i) => ({
    day: entry.day,
    done: round(entry.done_points - burnup[i].done_points),
    scope: round(entry.scope_points - burnup[i].scope_points),
  }));
}

function DailyTooltip({
  active,
  payload,
  today,
}: {
  active?: boolean;
  payload?: readonly { payload?: DailyPoints }[];
  today: string;
}) {
  const point = active === true ? payload?.[0]?.payload : undefined;
  if (point === undefined) return null;
  const sign = point.scope > 0 ? "+" : "";
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-sm">
      <div className="font-semibold">{formatDate(point.day, today)}</div>
      <div>Done {formatNum(point.done)} points</div>
      <div>
        Scope {sign}
        {formatNum(point.scope)} points
      </div>
    </div>
  );
}

/** Points finished each working day against points added to or removed from scope that day. */
export function DailyPointsChart({ burnup, today }: { burnup: readonly BurnupDay[]; today: string }) {
  const rows = dailyPoints(burnup);
  const done = round(rows.reduce((sum, r) => sum + r.done, 0));
  const scope = round(rows.reduce((sum, r) => sum + r.scope, 0));
  const label = `Daily points: ${formatNum(done)} points done and scope changed by ${formatNum(scope)} points over ${rows.length} working days`;

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4">
      <div>
        <h3 className="font-semibold">Daily points</h3>
        <p className="text-xs text-muted-foreground">Points finished each working day, and points added to or removed from scope.</p>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Shows from the second working day</p>
      ) : (
        <>
          <div role="img" aria-label={label} className="min-w-0">
            <ChartBox height={180}>
              <BarChart data={rows} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" tick={tick} tickFormatter={(d: string) => formatDate(d, today)} tickMargin={8} />
                <YAxis allowDecimals={false} tick={tick} tickMargin={8} />
                <Tooltip
                  cursor={{ fill: "var(--color-muted)" }}
                  content={(props) => <DailyTooltip active={props.active} payload={props.payload} today={today} />}
                />
                <ReferenceLine y={0} stroke="var(--color-muted-foreground)" />
                <Bar dataKey="done" name="Done" fill="var(--state-done)" isAnimationActive={false} />
                <Bar dataKey="scope" name="Scope change" fill="var(--state-blocked)" isAnimationActive={false} />
              </BarChart>
            </ChartBox>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <i aria-hidden className="inline-block size-2.5 rounded-sm bg-state-done" />
              Done
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i aria-hidden className="inline-block size-2.5 rounded-sm bg-state-blocked" />
              Scope change
            </span>
          </div>
        </>
      )}
    </section>
  );
}
