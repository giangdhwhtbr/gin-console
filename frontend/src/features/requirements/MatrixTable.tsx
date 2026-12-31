import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Link } from "@/app/Link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useWide } from "@/features/beads/useWide";
import { cn } from "@/lib/utils";
import type { Requirement } from "./api";
import { RequirementStatusBadge, SignoffBadge } from "./badges";

const enc = encodeURIComponent;

function withReq(search: string, id: string): string {
  const params = new URLSearchParams(search);
  params.set("req", id);
  return `/requirements/matrix?${params.toString()}`;
}

const beadsText = (row: Requirement): string => (row.beads === null ? "unknown" : `${row.beads.filter((b) => b.status === "closed").length}/${row.beads.length}`);
const casesText = (row: Requirement): string => (row.cases === null ? "unknown" : `${row.cases.filter((c) => c.effective_result === "passed").length}/${row.cases.length}`);

function StatusBar({ rows }: { rows: readonly Requirement[] }) {
  const live = rows.filter((r) => r.state !== "removed");
  const total = live.length;
  if (total === 0) {
    return <span aria-hidden="true" className="h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-muted" />;
  }
  const segments = [
    { key: "covered", count: live.filter((r) => r.status === "covered").length, tone: "bg-state-ready" },
    { key: "building", count: live.filter((r) => r.status === "building").length, tone: "bg-state-progress" },
    { key: "untested", count: live.filter((r) => r.status === "untested").length, tone: "bg-state-blocked" },
    { key: "failing", count: live.filter((r) => r.status === "failing").length, tone: "bg-type-bug" },
    { key: "unknown", count: live.filter((r) => r.status === "unknown" || r.status === null).length, tone: "bg-muted-foreground/50" },
  ];
  return (
    <span aria-hidden="true" className="flex h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-muted">
      {segments.map((seg) =>
        seg.count > 0 ? <span key={seg.key} className={seg.tone} style={{ width: `${(seg.count / total) * 100}%` }} /> : null,
      )}
    </span>
  );
}

function StatusCellContent({ row }: { row: Requirement }) {
  const removed = row.state === "removed";
  return (
    <div className="flex flex-wrap items-center gap-1">
      <RequirementStatusBadge status={row.status} removed={removed} />
      {!removed &&
        row.reasons.map((reason) => (
          <span key={reason} className="inline-flex shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {reason}
          </span>
        ))}
    </div>
  );
}

function TraceabilityChips({ project, row }: { project: string; row: Requirement }) {
  const milestones = row.milestones ?? [];
  const assignees = row.assignees ?? [];
  if (milestones.length === 0 && assignees.length === 0) {
    return <span className="text-muted-foreground">—</span>;
  }
  const firstMilestone = milestones[0] ?? null;
  const restMilestones = milestones.slice(1);
  const firstAssignee = assignees[0] ?? null;
  const restAssignees = assignees.slice(1);
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
      {firstMilestone !== null && (
        <Link
          to={`/milestones/${enc(project)}/${enc(firstMilestone.id)}`}
          title={firstMilestone.title}
          className="inline-flex max-w-40 items-center truncate rounded-full border border-border bg-muted/50 px-2 py-0.5 text-xs text-foreground hover:border-identity hover:text-identity"
        >
          {firstMilestone.title}
        </Link>
      )}
      {restMilestones.length > 0 && (
        <span
          title={restMilestones.map((m) => m.title).join(", ")}
          className="inline-flex shrink-0 items-center rounded-full bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
        >
          {`+${restMilestones.length}`}
        </span>
      )}
      {firstAssignee !== null && (
        <span className="inline-flex max-w-28 shrink-0 items-center truncate rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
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

/** REQ-REQUIREMENTS-013: collapsible capability cards with desktop table and mobile card stack. */
export function MatrixTable({
  project,
  rows,
  selected,
  search,
}: {
  project: string;
  rows: readonly Requirement[];
  selected: string | null;
  search: string;
}) {
  const wide = useWide();
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());
  const capabilities = [...new Set(rows.map((r) => r.capability))];

  const toggle = (capability: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(capability)) next.delete(capability);
      else next.add(capability);
      return next;
    });
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {capabilities.map((capability) => {
        const capRows = rows.filter((r) => r.capability === capability);
        const liveRows = capRows.filter((r) => r.state !== "removed");
        const coveredCount = liveRows.filter((r) => r.status === "covered").length;
        const expanded = !collapsed.has(capability);

        return (
          <section key={capability} className="min-w-0 overflow-hidden rounded-lg border bg-card">
            <h2 className="m-0">
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => toggle(capability)}
                className="flex w-full min-w-0 cursor-pointer flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="flex min-w-0 items-center gap-2">
                  {expanded ? (
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  )}
                  <span className="truncate text-base font-semibold text-foreground">{capability}</span>
                  <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                    {capRows.length}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="text-xs font-normal tabular-nums text-muted-foreground">{`${coveredCount}/${liveRows.length} covered`}</span>
                  <StatusBar rows={capRows} />
                </span>
              </button>
            </h2>

            {expanded && (
              <div className="border-t">
                {wide ? (
                  <Table aria-label={`${capability} requirements`}>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Id</TableHead>
                        <TableHead>Title</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Sign-off</TableHead>
                        <TableHead>Milestone / Assignee</TableHead>
                        <TableHead>Beads</TableHead>
                        <TableHead>Cases</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {capRows.map((row) => {
                        const isSelected = row.id === selected;
                        const beads = beadsText(row);
                        const cases = casesText(row);
                        return (
                          <TableRow
                            key={row.id}
                            data-selected={isSelected ? "" : undefined}
                            data-state={isSelected ? "selected" : undefined}
                            className={isSelected ? "bg-identity-wash/40" : undefined}
                          >
                            <TableCell className="whitespace-normal font-mono text-13 [overflow-wrap:anywhere]">
                              <Link
                                to={withReq(search, row.id)}
                                aria-current={isSelected ? "page" : undefined}
                                className="font-medium hover:text-identity"
                              >
                                {row.id}
                              </Link>
                            </TableCell>
                            <TableCell className="whitespace-normal break-words">{row.title}</TableCell>
                            <TableCell className="whitespace-normal">
                              <StatusCellContent row={row} />
                            </TableCell>
                            <TableCell className="whitespace-normal">
                              <SignoffBadge state={row.signoff.state} />
                            </TableCell>
                            <TableCell className="whitespace-normal">
                              <TraceabilityChips project={project} row={row} />
                            </TableCell>
                            <TableCell className={cn("tabular-nums", beads === "unknown" && "text-muted-foreground")}>{beads}</TableCell>
                            <TableCell className={cn("tabular-nums", cases === "unknown" && "text-muted-foreground")}>{cases}</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                ) : (
                  <ul aria-label={`${capability} requirements`} className="divide-y">
                    {capRows.map((row) => {
                      const isSelected = row.id === selected;
                      const beads = beadsText(row);
                      const cases = casesText(row);
                      const hasTrace = (row.milestones ?? []).length > 0 || (row.assignees ?? []).length > 0;
                      return (
                        <li
                          key={row.id}
                          data-selected={isSelected ? "" : undefined}
                          className={cn("flex min-w-0 flex-col gap-2 p-3 text-sm", isSelected && "bg-identity-wash/40")}
                        >
                          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                            <Link
                              to={withReq(search, row.id)}
                              aria-current={isSelected ? "page" : undefined}
                              className="font-mono text-13 font-medium hover:text-identity"
                            >
                              {row.id}
                            </Link>
                            <div className="flex flex-wrap items-center gap-1">
                              <StatusCellContent row={row} />
                              <SignoffBadge state={row.signoff.state} />
                            </div>
                          </div>
                          <p className="min-w-0 break-words text-foreground">{row.title}</p>
                          {hasTrace && <TraceabilityChips project={project} row={row} />}
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-muted-foreground">
                            <span>
                              Beads:{" "}
                              <span className={beads === "unknown" ? "text-muted-foreground" : "font-medium text-foreground"}>{beads}</span>
                            </span>
                            <span>
                              Cases:{" "}
                              <span className={cases === "unknown" ? "text-muted-foreground" : "font-medium text-foreground"}>{cases}</span>
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

