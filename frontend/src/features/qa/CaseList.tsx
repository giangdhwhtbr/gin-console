import { Link } from "@/app/Link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { caseHref, type CaseRow } from "./api";
import { PriorityBadge, ResultBadge } from "./badges";

const enc = encodeURIComponent;

type WorkItem = { id: string; title: string | null };

function workItemsOf(row: CaseRow): WorkItem[] {
  const seen = new Set<string>();
  const items: WorkItem[] = [];
  for (const bead of row.beads ?? []) {
    if (!seen.has(bead.id)) {
      seen.add(bead.id);
      items.push({ id: bead.id, title: bead.title });
    }
  }
  for (const epic of row.epics ?? []) {
    if (!seen.has(epic.id)) {
      seen.add(epic.id);
      items.push({ id: epic.id, title: epic.title });
    }
  }
  return items;
}

function MilestoneCell({ project, row }: { project: string; row: CaseRow }) {
  const milestones = row.milestones ?? [];
  if (milestones.length === 0) return <span className="text-muted-foreground">—</span>;
  const first = milestones[0];
  const rest = milestones.slice(1);
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      <Link to={`/milestones/${enc(project)}/${enc(first.id)}`} title={first.title} className="prose-link max-w-44 truncate text-13">
        {first.title}
      </Link>
      {rest.length > 0 && (
        <span
          title={rest.map((m) => m.title).join(", ")}
          className="inline-flex shrink-0 items-center rounded-full bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
        >
          {`+${rest.length}`}
        </span>
      )}
    </div>
  );
}

function WorkCell({ project, row }: { project: string; row: CaseRow }) {
  const items = workItemsOf(row);
  const assignees = row.assignees ?? [];
  if (items.length === 0 && assignees.length === 0) return <span className="text-muted-foreground">—</span>;
  const firstItem = items[0] ?? null;
  const restItems = items.slice(1);
  const firstAssignee = assignees[0] ?? null;
  const restAssignees = assignees.slice(1);
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      {firstItem !== null && (
        <Link
          to={`/beads/${enc(project)}/${enc(firstItem.id)}`}
          title={firstItem.title ?? firstItem.id}
          className="prose-link font-mono text-xs"
        >
          {firstItem.id}
        </Link>
      )}
      {restItems.length > 0 && (
        <span
          title={restItems.map((i) => i.id).join(", ")}
          className="inline-flex shrink-0 items-center rounded-full bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
        >
          {`+${restItems.length}`}
        </span>
      )}
      {firstAssignee !== null && (
        <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
          {firstAssignee}
        </span>
      )}
      {restAssignees.length > 0 && (
        <span
          title={restAssignees.join(", ")}
          className="inline-flex shrink-0 items-center rounded-full bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
        >
          {`+${restAssignees.length}`}
        </span>
      )}
    </div>
  );
}

function BugLink({ project, bug }: { project: string; bug: string }) {
  return (
    <Link
      to={`/beads/${enc(project)}/${enc(bug)}`}
      className="inline-flex w-fit shrink-0 items-center rounded-full border border-type-bug/30 bg-type-bug/10 px-2 py-0.5 font-mono text-xs font-medium text-type-bug hover:bg-type-bug/20"
    >
      {bug}
    </Link>
  );
}

/** REQ-QA-010: structured desktop cases table and responsive card stack below lg width. */
export function CaseList({ project, cases }: { project: string; cases: readonly CaseRow[] }) {
  return (
    <>
      <div className="hidden rounded-lg border bg-card lg:block">
        <Table aria-label="Cases">
          <TableHeader>
            <TableRow>
              <TableHead>Case</TableHead>
              <TableHead>Result</TableHead>
              <TableHead>Type / Priority</TableHead>
              <TableHead>Milestone</TableHead>
              <TableHead>Bead &amp; Assignee</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {cases.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="whitespace-normal">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                      <Link to={caseHref(project, row.id)} className="prose-link shrink-0 font-mono text-13">
                        {row.id}
                      </Link>
                      <span className="min-w-0 break-words text-foreground">{row.title}</span>
                    </div>
                    {row.result !== row.effective_result && (
                      <span className="text-xs text-muted-foreground">{`Last recorded: ${row.result}`}</span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="whitespace-normal">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ResultBadge result={row.effective_result} />
                    {row.effective_result === "failed" && row.bug !== null && <BugLink project={project} bug={row.bug} />}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex w-fit items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                      {row.type}
                    </span>
                    <PriorityBadge priority={row.priority} />
                  </div>
                </TableCell>
                <TableCell className="whitespace-normal">
                  <MilestoneCell project={project} row={row} />
                </TableCell>
                <TableCell className="whitespace-normal">
                  <WorkCell project={project} row={row} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul aria-label="Cases" className="flex flex-col gap-2 lg:hidden">
        {cases.map((row) => {
          const hasTrace = (row.milestones ?? []).length > 0 || workItemsOf(row).length > 0 || (row.assignees ?? []).length > 0;
          return (
            <li key={row.id} className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card p-3 text-sm">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <Link to={caseHref(project, row.id)} className="prose-link font-mono text-13">
                  {row.id}
                </Link>
                <div className="flex flex-wrap items-center gap-1.5">
                  <ResultBadge result={row.effective_result} />
                  <PriorityBadge priority={row.priority} />
                </div>
              </div>
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="min-w-0 break-words text-foreground">{row.title}</span>
                {row.result !== row.effective_result && (
                  <span className="text-xs text-muted-foreground">{`Last recorded: ${row.result}`}</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5">{row.type}</span>
                {row.effective_result === "failed" && row.bug !== null && <BugLink project={project} bug={row.bug} />}
              </div>
              {hasTrace && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t pt-2">
                  {(row.milestones ?? []).length > 0 && <MilestoneCell project={project} row={row} />}
                  {(workItemsOf(row).length > 0 || (row.assignees ?? []).length > 0) && <WorkCell project={project} row={row} />}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
