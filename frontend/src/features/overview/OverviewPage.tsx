import { useEffect } from "react";
import { rememberOrigin } from "@/app/origin";
import { useLocation, useRestoreOnBack } from "@/app/route";
import { usePageTitle } from "@/app/usePageTitle";
import { PriorityPill } from "@/components/PriorityPill";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { AssigneeName } from "@/features/beads/AssigneeName";
import { StaleNote } from "@/features/beads/StaleNote";
import { useLoad } from "@/features/milestones/useLoad";
import { countHint } from "@/lib/definitions";
import { fetchOverview, type Overview } from "./api";
import { AttentionSection } from "./AttentionSection";
import { BeadLink } from "./BeadLink";
import { CreatedTodaySection } from "./CreatedTodaySection";
import { GatesSection, useGates, WaiversSection } from "./GateSections";
import { MilestoneLines } from "./MilestoneLines";
import { agingRows, blockedRows, unassignedRows } from "./merge";
import { WorkloadSection } from "./WorkloadSection";

const SCOPE = "all projects";
const META = "text-xs text-muted-foreground";
const PROJECT_TAG = "rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground";
const WAIT = "text-xs font-medium text-state-blocked tabular-nums";
const rowKey = (project: string, id: string) => JSON.stringify([project, id]);

function formatSnapshotTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}

function LoadingSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite">
      <p className="sr-only">Loading overview…</p>
      <div className="flex flex-col gap-2.5">
        <div className="h-6 w-28 animate-pulse rounded bg-muted" />
        <div className="divide-y divide-border/60 rounded-lg border border-border/80 bg-card">
          <div className="h-11 animate-pulse px-3.5 py-3">
            <div className="h-4 w-2/3 rounded bg-muted" />
          </div>
          <div className="h-11 animate-pulse px-3.5 py-3">
            <div className="h-4 w-1/2 rounded bg-muted" />
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-2.5">
        <div className="h-6 w-36 animate-pulse rounded bg-muted" />
        <div className="divide-y divide-border/60 rounded-lg border border-border/80 bg-card">
          <div className="h-11 animate-pulse px-3.5 py-3">
            <div className="h-4 w-3/4 rounded bg-muted" />
          </div>
          <div className="h-11 animate-pulse px-3.5 py-3">
            <div className="h-4 w-3/5 rounded bg-muted" />
          </div>
        </div>
      </div>
    </div>
  );
}

function Loaded({ data: { projects, aging_days: agingDays } }: { data: Overview }) {
  const gates = useGates(projects);
  if (projects.length === 0) return <p className="text-muted-foreground">No projects configured.</p>;
  return (
    <>
      <StaleNote projects={projects.filter((p) => p.error === null && p.stale).map((p) => p.name)} />
      {projects.map(
        ({ name, error }) =>
          error !== null && (
            <Alert key={name} variant="destructive">
              <AlertTitle>{`${name} could not be loaded`}</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ),
      )}
      <MilestoneLines projects={projects} />
      <CreatedTodaySection projects={projects} />
      <div className="flex min-w-0 flex-col gap-5">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">Needs attention</h2>
        <AttentionSection
          title="Blocked"
          hint={countHint("blocked", SCOPE)}
          rows={blockedRows(projects).map(({ project, bead }) => ({
            key: rowKey(project, bead.id),
            id: bead.id,
            content: (
              <>
                <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <BeadLink project={project} id={bead.id} title={bead.title} />
                  {bead.blocker !== null && (
                    <span className="min-w-0 text-xs">
                      <span className={META}>on</span> <BeadLink project={project} id={bead.blocker.id} title={bead.blocker.title} />{" "}
                      <span className={META}>{bead.blocker.person}</span>
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 sm:ml-auto">
                  <span className={PROJECT_TAG}>{project}</span>
                  <AssigneeName assignee={bead.assignee} className="text-xs" />
                  <span className={WAIT}>{`waits ${bead.days} d`}</span>
                </div>
              </>
            ),
          }))}
        />
        <AttentionSection
          title={`In progress > ${agingDays} days`}
          hint={countHint("overviewAging", SCOPE)}
          rows={agingRows(projects).map(({ project, bead }) => ({
            key: rowKey(project, bead.id),
            id: bead.id,
            content: (
              <>
                <BeadLink project={project} id={bead.id} title={bead.title} />
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 sm:ml-auto">
                  <span className={PROJECT_TAG}>{project}</span>
                  <AssigneeName assignee={bead.assignee} className="text-xs" />
                  <span className={WAIT}>{`${bead.days} d`}</span>
                </div>
              </>
            ),
          }))}
        />
        <GatesSection gates={gates} />
        <WaiversSection gates={gates} />
        <AttentionSection
          title="Unassigned ready"
          hint={countHint("overviewUnassigned", SCOPE)}
          rows={unassignedRows(projects).map(({ project, bead }) => ({
            key: rowKey(project, bead.id),
            id: bead.id,
            content: (
              <>
                <BeadLink project={project} id={bead.id} title={bead.title} />
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 sm:ml-auto">
                  <span className={PROJECT_TAG}>{project}</span>
                  {bead.priority !== null && <PriorityPill priority={bead.priority} />}
                </div>
              </>
            ),
          }))}
        />
      </div>
      <WorkloadSection projects={projects} />
    </>
  );
}

/** The lead's page over all projects (REQ-OVERVIEW-005, REQ-OVERVIEW-007 to 011). */
export function OverviewPage() {
  usePageTitle("Overview");
  const { search } = useLocation();
  useEffect(() => {
    rememberOrigin("overview", "/", search, null);
  }, [search]);
  const { state, retry } = useLoad(fetchOverview, true);
  // simplified: restores once the lists show, so a Gates or Waivers row (its answers come later), a row past the
  // first 10 ("Show all" is local) and a bead id in several lists or projects (the first match gets the focus) may
  // not get the focus; upgrade by passing the opened id to the hook and waiting for its row.
  useRestoreOnBack(state.status === "ok");
  const failure = state.status === "loading" ? null : state.error;
  const updatedAt = state.status === "ok" ? formatSnapshotTime(state.data.generated_at) : "";
  const projectCount = state.status === "ok" ? state.data.projects.length : 0;
  return (
    // a long name or id breaks anywhere instead of widening the page (REQ-OVERVIEW-011)
    <section className="flex min-w-0 flex-col gap-8 [overflow-wrap:anywhere]">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Overview</h1>
        {state.status === "ok" && projectCount > 0 && (
          <p className="text-xs text-muted-foreground tabular-nums">
            {`${projectCount} ${projectCount === 1 ? "project" : "projects"}`}
            {updatedAt !== "" && ` · ${updatedAt}`}
          </p>
        )}
      </header>
      {state.status === "loading" && <LoadingSkeleton />}
      {failure !== null && (
        <Alert variant="destructive">
          <AlertTitle>The overview could not be loaded</AlertTitle>
          <AlertDescription>{failure.message}</AlertDescription>
        </Alert>
      )}
      {state.status === "error" && (
        <Button variant="outline" className="self-start" onClick={retry}>
          Retry
        </Button>
      )}
      {state.status === "ok" && <Loaded data={state.data} />}
    </section>
  );
}
