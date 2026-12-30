import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { ChartBox } from "../reports/ChartBox";
import { tick } from "../reports/velocity/VelocityCharts";
import type { PassRatePoint, PassRateRow } from "./api";

/** REQ-QA-018: format a capability's daily pass-rate tooltip entry as `<capability>: <pct>% (<passed>/<total>)` or `no runs`. */
export function formatPassRateTooltip(
  capability: string,
  point: Pick<PassRatePoint, "passed" | "failed" | "rate"> | null | undefined,
): string {
  if (point == null || point.rate === null) return `${capability}: no runs`;
  const total = point.passed + point.failed;
  return `${capability}: ${Math.round(point.rate * 100)}% (${point.passed}/${total})`;
}

export function PassRateTooltip({
  active,
  label,
  rows,
  colors,
}: {
  active?: boolean;
  label?: string | number;
  rows: readonly PassRateRow[];
  colors: ReadonlyMap<string, string>;
}) {
  if (!active || typeof label !== "string") return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-sm">
      <div className="mb-1 font-semibold">{label}</div>
      <ul className="flex flex-col gap-0.5">
        {rows.map((row) => {
          const point = row.points.find((pt) => pt.date === label);
          return (
            <li key={row.name} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block size-2 shrink-0 rounded-full"
                style={{ backgroundColor: colors.get(row.name) }}
              />
              <span>{formatPassRateTooltip(row.name, point)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** REQ-QA-018: the pass rate per day, one line per capability; a day without a run is a gap, not zero. */
export function PassRateChart({ rows, days }: { rows: readonly PassRateRow[]; days: readonly string[] }) {
  const names = rows.map((row) => row.name).sort();
  const colors = new Map(rows.map((row) => [row.name, `var(--series-${(names.indexOf(row.name) % 8) + 1})`]));
  const data = days.map((date, at) => ({
    date,
    ...Object.fromEntries(
      rows.flatMap((row, i) => {
        const pt = row.points[at];
        return [
          [`s${i}`, pt?.rate == null ? null : Math.round(pt.rate * 100)],
          [`${row.name}__passed`, pt?.passed ?? 0],
          [`${row.name}__failed`, pt?.failed ?? 0],
        ];
      }),
    ),
  }));

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-base font-semibold">Pass rate by capability</h2>
        <p className="text-13 text-muted-foreground">
          Share of passing runs per day for each capability. Gaps mark days with no runs.
        </p>
      </div>
      <ul aria-label="Pass rate legend" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {rows.map((row) => (
          <li key={row.name} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-0.5 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: colors.get(row.name) }}
            />
            <span className="text-foreground">{row.name}</span>
          </li>
        ))}
      </ul>
      <div role="img" aria-label={`Pass rate per day by capability, ${days[0] ?? ""} to ${days[days.length - 1] ?? ""}`} className="min-w-0">
        <ChartBox height={240}>
          <LineChart data={data}>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" />
            <XAxis dataKey="date" tick={tick} tickMargin={8} />
            <YAxis domain={[0, 100]} unit="%" tick={tick} tickMargin={8} />
            <Tooltip content={(props) => <PassRateTooltip active={props.active} label={props.label} rows={rows} colors={colors} />} />
            {rows.map((row, i) => (
              <Line
                key={row.name}
                dataKey={`s${i}`}
                name={row.name}
                stroke={colors.get(row.name)}
                connectNulls={false}
                dot={{ r: 3 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ChartBox>
      </div>
    </section>
  );
}

