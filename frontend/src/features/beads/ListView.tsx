import { useEffect, useRef, useState, type ReactNode } from "react";
import { useEmail } from "@/app/identity";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { BeadSummary } from "./api";
import { DetailsPanel } from "./DetailsPanel";
import { filterBeads, resolveMe, type BeadFilters } from "./filters";
import { COLUMNS, ListRow } from "./ListRow";
import type { MilestoneInEffect } from "./milestoneChoice";
import { getOrigin, rememberOpen } from "@/app/origin";
import { allBranches, ancestorsOf, keepSet, treeIndex, treeRows } from "./tree";
import { treeKeyDown } from "./treeKeys";
import { useChoose } from "./useChoose";

export function ListView({
  project,
  beads,
  filters,
  milestone = "all",
  closedMilestone = false,
  empty,
  onChange,
}: {
  project: string;
  beads: readonly BeadSummary[];
  filters: BeadFilters;
  milestone?: MilestoneInEffect;
  closedMilestone?: boolean;
  /** What the view says when no row matches. */
  empty: ReactNode;
  onChange: (next: BeadFilters) => void;
}) {
  const email = useEmail();
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(getOrigin().open[project] ?? []));
  const base = beads.filter(
    (b) => filters.closed || closedMilestone || (filters.sprint !== "" && filters.sprint !== "none") || b.status !== "closed",
  );
  const index = treeIndex(base);
  const filtering =
    filters.q.trim() !== "" ||
    filters.status.length > 0 ||
    filters.priority.length > 0 ||
    filters.label.length > 0 ||
    filters.type !== "" ||
    filters.kind !== "" ||
    filters.capability.length > 0 ||
    filters.assignee.length > 0 ||
    filters.sprint !== "" ||
    milestone !== "all";
  const keep = filtering
    ? keepSet(index, new Set(filterBeads(beads, { ...resolveMe(filters, email), closed: filters.closed || closedMilestone }, milestone).map((b) => b.id)))
    : null;
  // a branch is open when the user opened it, when it leads to a match, or when it holds the selection
  const shownOpen = new Set<string>([
    ...open,
    ...(keep ?? []),
    ...(filters.select === "" ? [] : ancestorsOf(index, filters.select)),
  ]);
  const { rows, omitted, walkLimited } = treeRows(index, shownOpen, keep);
  const tabStop = rows.find((r) => r.bead.id === filters.select)?.key ?? rows[0]?.key;

  const remember = (next: ReadonlySet<string>) => {
    setOpen(next);
    rememberOpen(project, [...next]);
  };
  const toggle = (id: string, value: boolean) => {
    const next = new Set(open);
    if (value) next.add(id);
    else next.delete(id);
    remember(next);
  };
  const choose = useChoose({ project, selected: filters.select, select: (id) => onChange({ ...filters, select: id }) });

  // closing returns focus to the row that was selected, or to the first row when it is gone
  const closed = useRef<string | null>(null);
  useEffect(() => {
    if (filters.select !== "" || closed.current === null) return;
    const rowsNow = Array.from(document.querySelectorAll<HTMLElement>('[role="tree"] [role="treeitem"]'));
    (rowsNow.find((r) => r.dataset.id === closed.current) ?? rowsNow[0])?.focus();
    closed.current = null;
  }, [filters.select]);
  const close = () => {
    closed.current = filters.select;
    onChange({ ...filters, select: "" });
  };

  return (
    <div className={cn("grid gap-4", filters.select !== "" && "lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]")}>
      <div className="@container flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" className="touch-hit" onClick={() => remember(allBranches(index))}>
            Expand all
          </Button>
          <Button size="sm" variant="outline" className="touch-hit" onClick={() => remember(new Set())}>
            Collapse all
          </Button>
        </div>
        {rows.length === 0 ? (
          empty
        ) : (
          <div className="@container min-w-0 overflow-hidden rounded-lg border border-border bg-card">
            <div
              aria-hidden
              className={cn("hidden gap-x-3 border-b border-border bg-muted/50 px-3 py-2.5 text-xs font-semibold text-muted-foreground @2xl:grid", COLUMNS)}
            >
              <span>Title</span>
              <span>State</span>
              <span>Type</span>
              <span>P</span>
              <span>Activity</span>
              <span className="hidden @4xl:block">Assignee</span>
              <span className="hidden @4xl:block">Updated</span>
            </div>
            <ul
              role="tree"
              aria-label={`Beads of ${project}`}
              onKeyDown={(event) => treeKeyDown(event, { toggle, enter: choose.enter, clear: filters.select === "" ? undefined : close })}
              className="divide-y divide-border"
            >
              {rows.map((row) => (
                <ListRow
                  key={row.key}
                  project={project}
                  row={row}
                  selected={row.bead.id === filters.select}
                  tabStop={row.key === tabStop}
                  onToggle={toggle}
                  onClick={choose.click}
                />
              ))}
            </ul>
          </div>
        )}
        {omitted > 0 && (
          <p className="text-sm text-muted-foreground">{`${omitted}${walkLimited ? "+" : ""} more not shown`}</p>
        )}
      </div>
      {filters.select !== "" && (
        <DetailsPanel
          project={project}
          id={filters.select}
          note={rows.some((r) => r.bead.id === filters.select) ? undefined : "Not in the current list"}
          onClose={close}
        />
      )}
    </div>
  );
}
