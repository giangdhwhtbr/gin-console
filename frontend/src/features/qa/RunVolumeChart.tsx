import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { ChartBox } from "../reports/ChartBox";
import { tick } from "../reports/velocity/VelocityCharts";
import type { VolumePoint } from "./api";

function RunVolumeTooltip({
  active,
  label,
  byDate,
}: {
  active?: boolean;
  label?: string | number;
  byDate: ReadonlyMap<string, VolumePoint>;
}) {
  if (!active || typeof label !== "string") return null;
  const point = byDate.get(label);
  if (point === undefined) return null;
  const total = point.passed + point.failed;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-sm">
      <div className="mb-1 font-semibold">{label}</div>
      <div>{`Passed: ${point.passed}`}</div>
      <div>{`Failed: ${point.failed}`}</div>
      <div className="text-muted-foreground">{`Total: ${total}`}</div>
    </div>
  );
}

/** REQ-QA-018, REQ-QA-022: daily stacked passed/failed run volume bar chart. */
export function RunVolumeChart({ volume }: { volume: readonly VolumePoint[] }) {
  const totalPassed = volume.reduce((sum, pt) => sum + pt.passed, 0);
  const totalFailed = volume.reduce((sum, pt) => sum + pt.failed, 0);
  const firstDate = volume[0]?.date ?? "";
  const lastDate = volume[volume.length - 1]?.date ?? "";
  const byDate = new Map(volume.map((pt) => [pt.date, pt]));
  const ariaLabel =
    volume.length > 0
      ? `Daily run volume, ${firstDate} to ${lastDate}: ${totalPassed} passed, ${totalFailed} failed`
      : "Daily run volume";

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-base font-semibold">Daily run volume</h2>
        <p className="text-13 text-muted-foreground">
          Daily passed and failed test executions so pass-rate swings can be weighed against run volume.
        </p>
      </div>
      <ul aria-label="Run volume legend" className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block size-2.5 shrink-0 rounded-sm bg-state-ready" />
          <span className="text-foreground">Passed</span>
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block size-2.5 shrink-0 rounded-sm bg-type-bug" />
          <span className="text-foreground">Failed</span>
        </li>
      </ul>
      <div role="img" aria-label={ariaLabel} className="min-w-0">
        <ChartBox height={200}>
          <BarChart data={[...volume]}>
            <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" tick={tick} tickMargin={8} />
            <YAxis allowDecimals={false} tick={tick} tickMargin={8} />
            <Tooltip
              cursor={{ fill: "var(--color-muted)" }}
              content={(props) => <RunVolumeTooltip active={props.active} label={props.label} byDate={byDate} />}
            />
            <Bar dataKey="passed" name="Passed" stackId="runs" fill="var(--state-ready)" isAnimationActive={false} />
            <Bar dataKey="failed" name="Failed" stackId="runs" fill="var(--type-bug)" isAnimationActive={false} />
          </BarChart>
        </ChartBox>
      </div>
    </section>
  );
}
