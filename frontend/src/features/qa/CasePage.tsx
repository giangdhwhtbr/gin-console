import { useCallback } from "react";
import { Link } from "@/app/Link";
import { ProjectGuard } from "@/app/UnknownProject";
import { usePageTitle } from "@/app/usePageTitle";
import { sectionHref } from "@/features/requirements/paths";
import { fetchCase, testsHref, useFetched, type CaseBug, type CaseDetail } from "./api";
import { PriorityBadge, ResultBadge } from "./badges";
import { CaseBreadcrumb } from "./CaseBreadcrumb";
import { LatestRun } from "./LatestRun";
import { QaError } from "./QaError";

const enc = encodeURIComponent;
const text = (item: unknown): string => (typeof item === "string" ? item : JSON.stringify(item));

function Items({ title, items, ordered }: { title: string; items: readonly unknown[]; ordered?: boolean }) {
  if (items.length === 0) return null;
  const List = ordered === true ? "ol" : "ul";
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-4">
      <h2 className="text-base font-semibold">{title}</h2>
      <List className={ordered === true ? "list-decimal space-y-1 pl-5 text-sm" : "list-disc space-y-1 pl-5 text-sm"}>
        {items.map((item, index) => (
          // the export lists have no ids and are never reordered
          <li key={index} className="break-words">
            {text(item)}
          </li>
        ))}
      </List>
    </section>
  );
}

function BugCallout({ project, bug }: { project: string; bug: CaseBug }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 rounded-md border border-type-bug/30 bg-type-bug/10 px-3 py-2 text-sm">
      <span className="text-xs font-medium text-type-bug">Bug</span>
      <Link to={`/beads/${enc(project)}/${enc(bug.id)}`} className="prose-link font-mono font-medium text-type-bug">
        {bug.id}
      </Link>
      {bug.title !== null && <span className="break-words text-foreground">{bug.title}</span>}
      {bug.status !== null && <span className="rounded-full bg-background/80 px-2 py-0.5 text-xs text-muted-foreground">{bug.status}</span>}
      {bug.priority !== null && <span className="rounded-full bg-background/80 px-2 py-0.5 text-xs font-medium text-type-bug">{`P${bug.priority}`}</span>}
    </div>
  );
}

function TraceabilityPanel({ project, detail }: { project: string; detail: CaseDetail }) {
  const hasAny =
    detail.milestones.length > 0 ||
    detail.epics.length > 0 ||
    detail.beads.length > 0 ||
    detail.assignees.length > 0 ||
    detail.reqs.length > 0 ||
    detail.bug !== null ||
    detail.trace_unavailable;
  if (!hasAny) return null;

  return (
    <section aria-labelledby="case-traceability" className="flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4">
      <h2 id="case-traceability" className="text-base font-semibold">
        Traceability
      </h2>
      {detail.trace_unavailable && (
        <p role="status" className="text-13 text-muted-foreground">
          Milestone and bead links are currently unavailable.
        </p>
      )}
      {detail.bug !== null && <BugCallout project={project} bug={detail.bug} />}
      <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
        {detail.milestones.length > 0 && (
          <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-xs font-medium text-muted-foreground">Milestones</dt>
            <dd className="flex flex-wrap gap-x-3 gap-y-1">
              {detail.milestones.map((m) => (
                <Link key={m.id} to={`/milestones/${enc(project)}/${enc(m.id)}`} className="prose-link break-words">
                  {m.title}
                </Link>
              ))}
            </dd>
          </div>
        )}
        {detail.assignees.length > 0 && (
          <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-xs font-medium text-muted-foreground">Assignees</dt>
            <dd className="flex flex-wrap gap-1.5">
              {detail.assignees.map((assignee) => (
                <span key={assignee} className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-foreground">
                  {assignee}
                </span>
              ))}
            </dd>
          </div>
        )}
        {detail.epics.length > 0 && (
          <div className="flex min-w-0 flex-col gap-1 sm:col-span-2">
            <dt className="text-xs font-medium text-muted-foreground">Epics</dt>
            <dd className="flex flex-col gap-1.5">
              {detail.epics.map((epic) => (
                <div key={epic.id} className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
                  <Link to={`/beads/${enc(project)}/${enc(epic.id)}`} className="prose-link shrink-0 font-mono text-13">
                    {epic.id}
                  </Link>
                  {epic.title !== null && <span className="min-w-0 break-words">{epic.title}</span>}
                  {epic.status !== null && <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{epic.status}</span>}
                  {epic.assignee !== null && <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{epic.assignee}</span>}
                </div>
              ))}
            </dd>
          </div>
        )}
        {detail.beads.length > 0 && (
          <div className="flex min-w-0 flex-col gap-1 sm:col-span-2">
            <dt className="text-xs font-medium text-muted-foreground">Beads</dt>
            <dd className="flex flex-col gap-1.5">
              {detail.beads.map((bead) => (
                <div key={bead.id} className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
                  <Link to={`/beads/${enc(project)}/${enc(bead.id)}`} className="prose-link shrink-0 font-mono text-13">
                    {bead.id}
                  </Link>
                  {bead.title !== null && <span className="min-w-0 break-words">{bead.title}</span>}
                  {bead.status !== null && <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{bead.status}</span>}
                  {bead.assignee !== null && <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{bead.assignee}</span>}
                </div>
              ))}
            </dd>
          </div>
        )}
        {detail.reqs.length > 0 && (
          <div className="flex min-w-0 flex-col gap-1 sm:col-span-2">
            <dt className="text-xs font-medium text-muted-foreground">Requirements</dt>
            <dd className="flex flex-wrap gap-x-3 gap-y-1">
              {detail.reqs.map((req) => (
                <Link key={req} to={sectionHref("matrix", project, { req })} className="prose-link font-mono text-13">
                  {req}
                </Link>
              ))}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}

function CaseView({ project, detail }: { project: string; detail: CaseDetail }) {
  return (
    <>
      <header className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-medium text-muted-foreground">{detail.id}</span>
          <ResultBadge result={detail.effective_result} />
          <PriorityBadge priority={detail.priority} />
          <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{detail.capability}</span>
          <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{detail.type}</span>
          {detail.result !== detail.effective_result && (
            <span className="text-xs text-muted-foreground">{`Last recorded: ${detail.result}`}</span>
          )}
        </div>
        <h1 className="break-words text-2xl font-semibold">{detail.title}</h1>
      </header>
      <TraceabilityPanel project={project} detail={detail} />
      <Items title="Preconditions" items={detail.preconditions} />
      <Items title="Steps" items={detail.steps} ordered />
      <Items title="Expected results" items={detail.expected} />
      <LatestRun project={project} caseId={detail.id} run={detail.latest_run} reason={detail.latest_run_reason} />
    </>
  );
}

/** REQ-QA-011, REQ-QA-013, REQ-QA-021: one case of a project; the project becomes the current one (REQ-UI-124). */
export function CasePage({ project, id }: { project: string; id: string }) {
  return (
    <ProjectGuard project={project} hrefOf={(name) => testsHref(name)}>
      <CaseLoader project={project} id={id} />
    </ProjectGuard>
  );
}

function CaseLoader({ project, id }: { project: string; id: string }) {
  const { state, retry } = useFetched(useCallback(() => fetchCase(project, id), [project, id]));
  usePageTitle(state.status === "ok" ? `${id} ${state.data.title}` : id, project);
  return (
    <section className="flex min-w-0 flex-col gap-4">
      <CaseBreadcrumb
        project={project}
        id={id}
        title={state.status === "ok" ? state.data.title : null}
        capability={state.status === "ok" ? state.data.capability : null}
      />
      {state.status === "loading" && <p className="text-muted-foreground">Loading case…</p>}
      {state.status === "error" && (
        <>
          <h1 className="text-2xl font-semibold">{id}</h1>
          <QaError failure={state.failure} onRetry={retry} />
        </>
      )}
      {state.status === "ok" && <CaseView project={project} detail={state.data} />}
    </section>
  );
}
