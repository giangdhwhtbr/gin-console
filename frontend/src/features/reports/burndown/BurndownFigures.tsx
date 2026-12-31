import { Hint } from "@/components/ui/tooltip";
import { oneDecimal, plural } from "@/features/milestones/format";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { BurndownMilestone, BurndownSummary } from "./burndownApi";

const WARN = "text-state-blocked";
const formatNum = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));

type BurndownFigure = {
  label: string;
  rule: string;
  value: string;
  sub: string | null;
  warn: boolean;
};

function buildFigures(
  summary: BurndownSummary,
  milestones: readonly BurndownMilestone[],
  projectEnd: string | null,
  today: string,
): BurndownFigure[] {
  const delta = Math.round((summary.scope_points - summary.scope_at_start) * 10) / 10;
  const scopeSub =
    delta > 0 ? `+${formatNum(delta)} since start` : delta < 0 ? `−${formatNum(-delta)} since start` : "unchanged since start";

  const burnedSub =
    summary.scope_points === 0 ? "—" : `${Math.round((summary.burned_points / summary.scope_points) * 100)}% of scope`;

  const openCount = milestones.filter((m) => m.status !== "closed").length;
  const remainingSub = openCount === 0 ? "all milestones closed" : plural(openCount, "open milestone");

  const rateVal = summary.burn_rate === null ? "—" : `${oneDecimal(summary.burn_rate)} pts/day`;
  const rateSub =
    summary.needed_rate !== null && projectEnd !== null
      ? `needs ${oneDecimal(summary.needed_rate)} to end on ${formatDate(projectEnd, today)}`
      : null;
  const rateWarn =
    summary.needed_rate !== null && summary.burn_rate !== null && summary.needed_rate > summary.burn_rate;

  const finishVal = summary.forecast_finish === null ? "—" : formatDate(summary.forecast_finish, today);
  const finishSub =
    summary.forecast_finish === null
      ? "needs burned points"
      : summary.overflow_days > 0
        ? `${plural(summary.overflow_days, "working day")} late`
        : "on track";
  const finishWarn = summary.forecast_finish !== null && summary.overflow_days > 0;

  return [
    {
      label: "Total scope",
      rule: "Total scope: current story points across all dated milestones, compared with scope at project start.",
      value: `${formatNum(summary.scope_points)} pts`,
      sub: scopeSub,
      warn: delta > 0,
    },
    {
      label: "Burned",
      rule: "Burned: story points completed across all dated milestones, proportional to closed tracks.",
      value: `${formatNum(summary.burned_points)} pts`,
      sub: burnedSub,
      warn: false,
    },
    {
      label: "Remaining",
      rule: "Remaining: story points left to burn across all dated milestones.",
      value: `${formatNum(summary.remaining_points)} pts`,
      sub: remainingSub,
      warn: false,
    },
    {
      label: "Burn rate",
      rule: "Burn rate: average story points burned per elapsed working day across dated milestones.",
      value: rateVal,
      sub: rateSub,
      warn: rateWarn,
    },
    {
      label: "Projected finish",
      rule: "Projected finish: working day when remaining points reach zero at the current burn rate.",
      value: finishVal,
      sub: finishSub,
      warn: finishWarn,
    },
  ];
}

/** REQ-REPORTS-048: five burndown KPI figures (5/2/1 responsive columns) with rule tooltips. */
export function BurndownFigures({
  summary,
  milestones,
  projectEnd,
  today,
}: {
  summary: BurndownSummary;
  milestones: readonly BurndownMilestone[];
  projectEnd: string | null;
  today: string;
}) {
  const figures = buildFigures(summary, milestones, projectEnd, today);

  return (
    <div
      role="group"
      aria-label="Key figures"
      className="grid grid-cols-1 divide-y rounded-lg border bg-card sm:grid-cols-2 sm:divide-x lg:grid-cols-5 lg:divide-y-0"
    >
      {figures.map((figure) => (
        <div key={figure.label} className="flex min-w-0 flex-col gap-1 p-3">
          <span className="text-xs text-muted-foreground">{figure.label}</span>
          <Hint text={figure.rule}>
            <span tabIndex={0} className="w-fit rounded text-2xl font-semibold focus-visible:outline-2 focus-visible:outline-ring">
              {figure.value}
            </span>
          </Hint>
          {figure.sub !== null && figure.sub !== "" && (
            <span className={cn("text-xs text-muted-foreground", figure.warn && WARN)}>{figure.sub}</span>
          )}
        </div>
      ))}
    </div>
  );
}
