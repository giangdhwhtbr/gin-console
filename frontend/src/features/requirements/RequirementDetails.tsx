import { useCallback, useEffect, useRef } from "react";
import { Link } from "@/app/Link";
import { StateGlyph } from "@/components/StateGlyph";
import { Button } from "@/components/ui/button";
import { SIDE_PANEL } from "@/features/beads/side-panel";
import { StateWord } from "@/features/beads/StateMark";
import { STATE_LABEL, type GraphState } from "@/features/beads/graph";
import { caseHref } from "@/features/qa/api";
import { ResultBadge } from "@/features/qa/badges";
import { formatDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { fetchScenarios, type Requirement, type Scenarios } from "./api";
import { RequirementStatusBadge, SignoffBadge } from "./badges";
import { changeHref } from "./paths";
import { RequirementsBreadcrumb, useRequirementsNav, type CrumbLink, type ExternalCrumb } from "./RequirementsBreadcrumb";
import { useFetched } from "./useFetched";

const enc = encodeURIComponent;

/** The states the trace's status names on its own; any other status (open may be blocked) is shown as itself. */
function stateOfStatus(status: string): GraphState | null {
  if (status === "closed") return "done";
  if (status === "deferred" || status === "blocked") return status;
  if (status === "in_progress" || status === "hooked") return "in_progress";
  return null;
}

function BeadState({ status }: { status: string }) {
  const state = stateOfStatus(status);
  if (state !== null) return <StateWord state={state} words={STATE_LABEL[state]} />;
  const words = status === "" ? "Unknown" : `${status[0]?.toUpperCase() ?? ""}${status.slice(1).replace(/_/g, " ")}`;
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-1 font-medium">
      <StateGlyph state="ready" className="shrink-0" />
      <span className="truncate">{words}</span>
    </span>
  );
}

function StepCue({ label, tone, text }: { label: string; tone: string; text: string }) {
  return (
    <li className="flex min-w-0 items-baseline gap-2">
      <span className={cn("inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-xs font-medium", tone)}>{label}</span>
      <span className="min-w-0 [overflow-wrap:anywhere]">{text}</span>
    </li>
  );
}

function ScenarioList({ data }: { data: Scenarios }) {
  if (data.scenarios.length === 0) return <p className="text-muted-foreground">No scenarios.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {data.scenarios.map((s, i) => (
        <li key={`${s.title}-${i}`} className="flex min-w-0 flex-col gap-2 rounded-md border bg-muted/20 p-3">
          <p className="font-medium text-foreground [overflow-wrap:anywhere]">{s.title}</p>
          {(s.given.length > 0 || s.when.length > 0 || s.then.length > 0) && (
            <ul className="flex flex-col gap-1.5">
              {s.given.map((t, j) => (
                <StepCue key={`g${j}`} label="Given" tone="bg-muted text-muted-foreground" text={t} />
              ))}
              {s.when.map((t, j) => (
                <StepCue key={`w${j}`} label="When" tone="bg-state-progress/12 text-state-progress" text={t} />
              ))}
              {s.then.map((t, j) => (
                <StepCue key={`t${j}`} label="Then" tone="bg-state-ready/12 text-state-ready" text={t} />
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-2 border-t pt-3 first-of-type:border-t-0 first-of-type:pt-0">
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      {children}
    </section>
  );
}

/** REQ-REQUIREMENTS-015, 021: sticky detail side-panel for one requirement with top context-aware breadcrumb. */
export function RequirementDetails({
  project,
  id,
  row,
  onClose,
  externalCrumb,
  onPickCapability,
  className,
}: {
  project: string;
  id: string;
  row: Requirement | undefined;
  onClose: () => void;
  externalCrumb?: ExternalCrumb | null;
  onPickCapability?: (capability: string) => void;
  className?: string;
}) {
  const nav = useRequirementsNav();
  const effectiveExternalCrumb = externalCrumb !== undefined ? externalCrumb : nav.externalCrumb;
  const { state } = useFetched(useCallback(() => fetchScenarios(project, id), [project, id]));
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), [id]);

  const breadcrumbItems: CrumbLink[] =
    effectiveExternalCrumb !== null
      ? [effectiveExternalCrumb, { label: "Matrix", onClick: onClose }]
      : row !== undefined && onPickCapability !== undefined
        ? [{ label: "Matrix", onClick: onClose }, { label: row.capability, onClick: () => onPickCapability(row.capability) }]
        : [{ label: "Matrix", onClick: onClose }];

  const currentTitle = row !== undefined ? `${id} ${row.title}` : id;
  const close = (
    <Button variant="outline" size="sm" onClick={onClose}>
      Close
    </Button>
  );

  if (row === undefined) {
    return (
      <aside aria-label={id} className={cn("flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4 text-sm", SIDE_PANEL, className)}>
        <RequirementsBreadcrumb items={breadcrumbItems} current={id} currentTitle={currentTitle} />
        <div className="flex items-start justify-between gap-2">
          <h2 ref={heading} tabIndex={-1} className="min-w-0 text-base font-semibold [overflow-wrap:anywhere]">
            Requirement {id} was not found
          </h2>
          {close}
        </div>
      </aside>
    );
  }

  const { signoff } = row;
  const milestones = row.milestones ?? [];
  const assignees = row.assignees ?? [];
  const removed = row.state === "removed";

  return (
    <aside aria-label={id} className={cn("flex min-w-0 flex-col gap-4 rounded-lg border bg-card p-4 text-sm", SIDE_PANEL, className)}>
      <RequirementsBreadcrumb items={breadcrumbItems} current={id} currentTitle={currentTitle} />

      <header className="flex min-w-0 flex-col gap-2 border-b pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="font-mono text-13 font-medium text-muted-foreground">{row.id}</span>
            <RequirementStatusBadge status={row.status} removed={removed} />
            <SignoffBadge state={signoff.state} />
            {!removed &&
              row.reasons.map((reason) => (
                <span key={reason} className="inline-flex shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  {reason}
                </span>
              ))}
          </div>
          {close}
        </div>
        <h2 ref={heading} tabIndex={-1} className="min-w-0 text-xl font-semibold text-foreground [overflow-wrap:anywhere]">
          {row.title}
        </h2>
      </header>

      <Part title="Scenarios">
        {state.status === "loading" && <p className="text-muted-foreground">Loading scenarios</p>}
        {state.status === "error" && <p className="text-muted-foreground">Scenarios could not be loaded</p>}
        {state.status === "ok" && <ScenarioList data={state.data} />}
      </Part>

      <Part title="Traceability">
        <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-2">
          {milestones.length > 0 && (
            <>
              <dt className="text-muted-foreground">Milestones</dt>
              <dd className="flex min-w-0 flex-wrap gap-1.5">
                {milestones.map((m) => (
                  <Link
                    key={m.id}
                    to={`/milestones/${enc(project)}/${enc(m.id)}`}
                    className="inline-flex max-w-full items-center truncate rounded-full border border-border bg-muted/50 px-2 py-0.5 text-xs text-foreground hover:border-identity hover:text-identity"
                  >
                    {m.title}
                  </Link>
                ))}
              </dd>
            </>
          )}
          {assignees.length > 0 && (
            <>
              <dt className="text-muted-foreground">Assignees</dt>
              <dd className="flex min-w-0 flex-wrap gap-1.5">
                {assignees.map((assignee) => (
                  <span key={assignee} className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-foreground">
                    {assignee}
                  </span>
                ))}
              </dd>
            </>
          )}
          <dt className="text-muted-foreground">Sign-off</dt>
          <dd>
            <SignoffBadge state={signoff.state} />
          </dd>
          {signoff.state !== "none" && signoff.actor !== null && (
            <>
              <dt className="text-muted-foreground">Person</dt>
              <dd className="[overflow-wrap:anywhere]">{signoff.actor}</dd>
            </>
          )}
          {signoff.state !== "none" && signoff.at !== null && (
            <>
              <dt className="text-muted-foreground">Time</dt>
              <dd>{formatDateTime(signoff.at)}</dd>
            </>
          )}
          {signoff.change !== null && (
            <>
              <dt className="text-muted-foreground">Change</dt>
              <dd className="[overflow-wrap:anywhere]">{signoff.change}</dd>
            </>
          )}
          {signoff.evidence !== null && (
            <>
              <dt className="text-muted-foreground">{signoff.state === "waived" ? "Reason" : "Evidence"}</dt>
              <dd className="[overflow-wrap:anywhere]">{signoff.evidence}</dd>
            </>
          )}
        </dl>
      </Part>

      <Part title="Changes">
        {row.changes.length === 0 ? (
          <p className="text-muted-foreground">None</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {row.changes.map((c) => (
              <li key={c.folder} className="flex min-w-0 flex-wrap items-center gap-1.5">
                <Link to={changeHref(project, c.folder)} className="min-w-0 font-medium [overflow-wrap:anywhere] hover:text-identity">
                  {c.change}
                </Link>
                <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{c.op}</span>
                {c.archived !== null && (
                  <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                    {`Archived ${c.archived}`}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Part>

      <Part title="Beads">
        {row.beads === null ? (
          <p className="text-muted-foreground">unknown</p>
        ) : row.beads.length === 0 ? (
          <p className="text-muted-foreground">None</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {row.beads.map((b) => (
              <li key={b.id} className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <BeadState status={b.status} />
                <Link to={`/beads/${enc(project)}/${enc(b.id)}`} className="min-w-0 [overflow-wrap:anywhere] hover:text-identity">
                  <span className="font-mono text-13 text-muted-foreground">{b.id}</span> {b.title}
                </Link>
                {b.assignee !== undefined && b.assignee !== null && b.assignee !== "" && (
                  <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                    {b.assignee}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Part>

      <Part title="Cases">
        {row.cases === null ? (
          <p className="text-muted-foreground">unknown</p>
        ) : row.cases.length === 0 ? (
          <p className="text-muted-foreground">None</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {row.cases.map((c) => (
              <li key={c.id} className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <Link to={caseHref(project, c.id)} className="font-mono text-13 font-medium hover:text-identity">
                  {c.id}
                </Link>
                <ResultBadge result={c.effective_result} />
              </li>
            ))}
          </ul>
        )}
      </Part>

      <Part title="Test files">
        {row.tests.length === 0 ? (
          <p className="text-muted-foreground">None</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {row.tests.map((t) => (
              <li key={t} className="font-mono text-13 text-muted-foreground [overflow-wrap:anywhere]">
                {t}
              </li>
            ))}
          </ul>
        )}
      </Part>
    </aside>
  );
}

