import { useState } from "react";
import { Link } from "@/app/Link";
import { StateGlyph } from "@/components/StateGlyph";
import { Hint } from "@/components/ui/tooltip";
import { fetchMilestones, milestonePath, type MilestoneList } from "@/features/milestones/api";
import { fetchStatus, selectedStatusMilestone, type StatusReport } from "@/features/reports/status/statusApi";
import { statusVerdict } from "@/features/reports/status/verdict";
import { DEFINITIONS } from "@/lib/definitions";
import { cn } from "@/lib/utils";
import type { Named, ProjectOverview } from "./api";
import { isReadableStatus } from "./statusGuard";
import { createSlots, useKeyed, type Answer } from "./useKeyed";

const LIMIT = 4;

const keyOf = (project: string, milestone: Named) => JSON.stringify([project, milestone.id]);

function parse(key: string): string[] {
  const parsed: unknown = JSON.parse(key);
  return Array.isArray(parsed) ? parsed.map(String) : ["", ""];
}

async function loadStatus(key: string): Promise<StatusReport> {
  const [project, id] = parse(key);
  const report = await fetchStatus(project, { kind: "milestone", id });
  if (!isReadableStatus(report)) throw new Error("Could not load the status report (unexpected response)");
  return report;
}

/** Keyed by milestone, not only by project: a new milestone must not read a list loaded before it was named (REQ-OVERVIEW-010). */
function loadForecast(key: string): Promise<MilestoneList> {
  return fetchMilestones(parse(key)[0]);
}

function Verdict({ id, report, forecast }: { id: string; report: StatusReport; forecast: Answer<MilestoneList> | undefined }) {
  const milestone = selectedStatusMilestone(report);
  if (milestone === null || milestone.id !== id) return <span className="text-muted-foreground">Status not available</span>;
  const unsplit = report.epics.filter((e) => e.status !== "closed" && e.child_counts.total === 0).length;
  const finish = forecast?.status === "ok" ? (forecast.data.milestones.find((m) => m.id === id)?.finish ?? null) : null;
  const verdict = statusVerdict(report, milestone, finish, unsplit);
  const warn = verdict.tone === "risk" || verdict.tone === "late";
  const note = forecast === undefined ? "Checking forecast" : forecast.status === "error" ? "Forecast not loaded" : null;
  return (
    <>
      <span
        className={cn(
          "inline-flex items-center gap-1.5 font-semibold whitespace-nowrap",
          warn ? "text-state-blocked" : verdict.tone === "good" ? "text-state-done" : "text-muted-foreground",
        )}
      >
        <StateGlyph state={verdict.glyph} size={14} color={warn ? "var(--state-blocked)" : undefined} className="flex-none" />
        {verdict.word}
      </span>
      <span className="min-w-0">{verdict.sentence}</span>
      {note !== null && <span className="text-xs text-muted-foreground">{note}</span>}
    </>
  );
}

function Status({ id, status, forecast }: { id: string; status: Answer<StatusReport> | undefined; forecast: Answer<MilestoneList> | undefined }) {
  if (status === undefined) return <span className="text-muted-foreground">Loading status…</span>;
  if (status.status === "error") return <span className="text-destructive">{status.message}</span>;
  return <Verdict id={id} report={status.data} forecast={forecast} />;
}

/** REQ-OVERVIEW-007: one line per readable project with the verdict of its milestone, first without its forecast. */
export function MilestoneLines({ projects }: { projects: readonly ProjectOverview[] }) {
  const readable = projects.filter((p) => p.error === null);
  const keys = readable.flatMap((p) => (p.milestone === null ? [] : [keyOf(p.name, p.milestone)]));
  const [statusSlots] = useState(() => createSlots(LIMIT));
  const [forecastSlots] = useState(() => createSlots(LIMIT));
  const status = useKeyed(keys, loadStatus, statusSlots);
  const forecast = useKeyed(keys.filter((key) => status.get(key)?.status === "ok"), loadForecast, forecastSlots);
  return (
    <section className="flex min-w-0 flex-col gap-2.5">
      <h2 className="text-xl font-semibold tracking-tight text-foreground">
        <Hint text={DEFINITIONS.overviewMilestones}>
          <span
            tabIndex={0}
            className="cursor-help rounded-sm decoration-border underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Milestones
          </span>
        </Hint>
      </h2>
      {readable.length > 0 && (
        <ul className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-lg border border-border/80 bg-card">
          {readable.map(({ name, milestone }) => {
            const key = milestone === null ? "" : keyOf(name, milestone);
            return (
              <li
                key={name}
                className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1.5 px-3.5 py-2.5 text-sm transition-colors duration-150 hover:bg-muted/50"
              >
                <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">{name}</span>
                {milestone === null ? (
                  <span className="text-muted-foreground">No open milestone</span>
                ) : (
                  <>
                    <Link
                      to={milestonePath(name, milestone.id)}
                      className="min-w-0 rounded-sm font-medium text-foreground transition-colors duration-150 hover:text-identity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      {milestone.title}
                    </Link>
                    <Status id={milestone.id} status={status.get(key)} forecast={forecast.get(key)} />
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
