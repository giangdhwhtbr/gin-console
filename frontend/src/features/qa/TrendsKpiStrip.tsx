import { cn } from "@/lib/utils";
import type { TrendWindow, TrendsSummary } from "./api";
import { formatDuration } from "./duration";

type KpiCard = {
  label: string;
  value: string;
  tone: string;
  description: string;
};

function passRateTone(rate: number | null): string {
  if (rate === null) return "text-muted-foreground";
  if (rate >= 0.9) return "text-state-ready";
  if (rate >= 0.7) return "text-state-blocked";
  return "text-type-bug";
}

/** REQ-QA-018, REQ-QA-022: headline KPI cards summarizing scoped test runs in the trends window. */
export function TrendsKpiStrip({ summary, days }: { summary: TrendsSummary; days: TrendWindow }) {
  const passRateValue = summary.pass_rate !== null ? `${Math.round(summary.pass_rate * 100)}%` : "—";
  const hasFix = summary.fixes > 0 && summary.median_fix_seconds !== null;
  const medianValue = hasFix && summary.median_fix_seconds !== null ? formatDuration(summary.median_fix_seconds) : "No fix yet";

  const cards: readonly KpiCard[] = [
    {
      label: "Pass rate",
      value: passRateValue,
      tone: passRateTone(summary.pass_rate),
      description: `${summary.passed} of ${summary.total_runs} runs passed`,
    },
    {
      label: "Runs executed",
      value: String(summary.total_runs),
      tone: "text-foreground",
      description: `${summary.passed} passed, ${summary.failed} failed in ${days} days`,
    },
    {
      label: "Flaky cases",
      value: String(summary.flaky_count),
      tone: summary.flaky_count === 0 ? "text-state-ready" : "text-state-blocked",
      description: "Flipped pass and fail on the same commit",
    },
    {
      label: "Median time to fix",
      value: medianValue,
      tone: hasFix ? "text-foreground" : "text-muted-foreground",
      description: summary.fixes === 1 ? "Over 1 completed fix" : `Over ${summary.fixes} completed fixes`,
    },
    {
      label: "Still failing",
      value: String(summary.still_failing_count),
      tone: summary.still_failing_count === 0 ? "text-state-ready" : "text-type-bug",
      description: "Open failure streaks not yet passing",
    },
  ];

  return (
    <div role="group" aria-label="Trends summary" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {cards.map((card) => (
        <div key={card.label} className="flex min-w-0 flex-col gap-1 rounded-lg border bg-card p-3.5">
          <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
          <span className={cn("text-2xl font-semibold tabular-nums", card.tone)}>{card.value}</span>
          <span className="text-xs text-muted-foreground">{card.description}</span>
        </div>
      ))}
    </div>
  );
}
