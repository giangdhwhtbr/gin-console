import { useCallback } from "react";
import { browserZone, fetchTrends, TREND_WINDOWS, useFetched, type CaseMilestone, type Trends } from "./api";
import { FlakyList } from "./FlakyList";
import { NO_MILESTONE, type CaseFilters } from "./filters";
import { PassRateChart } from "./PassRateChart";
import { QaError } from "./QaError";
import { RunVolumeChart } from "./RunVolumeChart";
import { TimeToFix } from "./TimeToFix";
import { TrendsKpiStrip } from "./TrendsKpiStrip";
import { cn } from "@/lib/utils";

const SELECT = "min-w-0 max-w-full rounded border bg-background px-2 py-1 text-sm text-foreground";

const hasRuns = (data: Trends) =>
  data.summary.total_runs > 0 || data.pass_rate.some((row) => row.points.some((point) => point.passed + point.failed > 0));

/** REQ-QA-018, REQ-QA-019, REQ-QA-022: the trends of the project over a window of days, filtered by capability and milestone. */
export function TrendsTab({ project, filters, onChange }: { project: string; filters: CaseFilters; onChange: (next: CaseFilters) => void }) {
  const { days, capability } = filters;
  const activeMilestone = filters.milestone === NO_MILESTONE ? null : filters.milestone;
  const { state, retry } = useFetched(
    useCallback(() => fetchTrends(project, days, browserZone(), capability, activeMilestone), [project, days, capability, activeMilestone]),
  );
  const names = state.status === "ok" ? state.data.pass_rate.map((row) => row.name) : [];
  const capabilities = capability !== null && !names.includes(capability) ? [...names, capability] : names;
  const rawMilestones: readonly CaseMilestone[] = state.status === "ok" ? state.data.milestones : [];
  const milestones: readonly CaseMilestone[] =
    activeMilestone !== null && !rawMilestones.some((m) => m.id === activeMilestone)
      ? [...rawMilestones, { id: activeMilestone, title: activeMilestone }]
      : rawMilestones;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <div role="group" aria-label="Window" className="flex gap-1">
          {TREND_WINDOWS.map((window) => (
            <button
              key={window}
              type="button"
              aria-pressed={days === window}
              onClick={() => onChange({ ...filters, days: window })}
              className={cn("min-h-9 rounded border px-3", days === window ? "border-identity bg-muted font-medium" : "text-muted-foreground")}
            >
              {`${window} days`}
            </button>
          ))}
        </div>
        <label className="flex min-w-0 max-w-full items-center gap-1">
          Capability
          <select className={SELECT} value={capability ?? ""} onChange={(e) => onChange({ ...filters, capability: e.target.value || null })}>
            <option value="">All</option>
            {capabilities.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 max-w-full items-center gap-1">
          Milestone
          <select className={SELECT} value={activeMilestone ?? ""} onChange={(e) => onChange({ ...filters, milestone: e.target.value || null })}>
            <option value="">All</option>
            {milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      {state.status === "loading" && <p className="text-muted-foreground">Loading trends…</p>}
      {state.status === "error" && <QaError failure={state.failure} onRetry={retry} />}
      {state.status === "ok" && (
        <>
          {state.data.problems.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {state.data.problems.length === 1
                ? "1 line of the run history could not be read"
                : `${state.data.problems.length} lines of the run history could not be read`}
            </p>
          )}
          {state.data.trace_unavailable && (
            <p role="status" className="rounded-md border border-border bg-muted/40 px-3 py-2 text-13 text-muted-foreground">
              Milestone links are currently unavailable.
            </p>
          )}
          {hasRuns(state.data) ? (
            <>
              <TrendsKpiStrip summary={state.data.summary} days={days} />
              <PassRateChart rows={state.data.pass_rate} days={state.data.days} />
              <RunVolumeChart volume={state.data.volume} />
              <FlakyList project={project} rows={state.data.flaky} />
              <TimeToFix project={project} data={{ ...state.data.time_to_fix, still_failing: state.data.still_failing }} />
            </>
          ) : (
            <p>{`No test runs in the last ${days} days. gin-qa records them when a case result, an e2e run or a tests run is written.`}</p>
          )}
        </>
      )}
    </div>
  );
}

