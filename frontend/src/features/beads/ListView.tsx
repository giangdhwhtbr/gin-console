import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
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
  const filterKey = JSON.stringify([
    project,
    filters.q.trim(),
    filters.status,
    filters.priority,
    filters.label,
    filters.type,
    filters.kind,
    filters.capability,
    filters.assignee,
    filters.sprint,
    milestone,
  ]);
  const [collapseState, setCollapseState] = useState<{
    filterKey: string;
    select: string;
    ids: ReadonlySet<string>;
  }>({ filterKey, select: filters.select, ids: new Set() });

  // Reset user collapses when a new search/filter applies (REQ-UI-043) and clear ancestors of a newly selected bead (REQ-UI-045),
  // while still letting the user collapse any branch or "Collapse all" even when a milestone or filter is active.
  const collapsed: ReadonlySet<string> = (() => {
    if (collapseState.filterKey !== filterKey) return new Set<string>();
    if (collapseState.select !== filters.select && filters.select !== "") {
      const next = new Set(collapseState.ids);
      for (const ancestor of ancestorsOf(index, filters.select)) next.delete(ancestor);
      return next;
    }
    return collapseState.ids;
  })();

  // a branch is open when the user opened it, or when it leads to a match / selection unless the user collapsed it
  const autoOpen = new Set<string>([
    ...(keep ?? []),
    ...(filters.select === "" ? [] : ancestorsOf(index, filters.select)),
  ]);
  const shownOpen = new Set<string>([...open]);
  for (const id of autoOpen) {
    if (!collapsed.has(id)) shownOpen.add(id);
  }
  const { rows, omitted, walkLimited } = treeRows(index, shownOpen, keep);
  const tabStop = rows.find((r) => r.bead.id === filters.select)?.key ?? rows[0]?.key;

  const remember = (next: ReadonlySet<string>) => {
    setOpen(next);
    rememberOpen(project, [...next]);
  };
  const toggle = (id: string, value: boolean) => {
    const nextOpen = new Set(open);
    const nextCollapsed = new Set(collapsed);
    if (value) {
      nextOpen.add(id);
      nextCollapsed.delete(id);
    } else {
      nextOpen.delete(id);
      nextCollapsed.add(id);
    }
    remember(nextOpen);
    setCollapseState({ filterKey, select: filters.select, ids: nextCollapsed });
  };
  const expandAll = () => {
    remember(allBranches(index));
    setCollapseState({ filterKey, select: filters.select, ids: new Set() });
  };
  const collapseAll = () => {
    remember(new Set());
    setCollapseState({ filterKey, select: filters.select, ids: allBranches(index) });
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
          <Button size="sm" variant="outline" className="touch-hit" onClick={expandAll}>
            <ChevronsUpDown aria-hidden />
            Expand all
          </Button>
          <Button size="sm" variant="outline" className="touch-hit" onClick={collapseAll}>
            <ChevronsDownUp aria-hidden />
            Collapse all
          </Button>
        </div>
        {rows.length === 0 ? (
          empty
        ) : (
          <div className="@container min-w-0 overflow-hidden rounded-lg border border-border bg-card">
            <div
              aria-hidden
              className={cn("hidden gap-x-2.5 border-b border-border bg-muted/50 px-3 py-2 text-xs font-semibold text-muted-foreground @2xl:grid", COLUMNS)}
            >
              <span>Title</span>
              <span>State</span>
              <span>Type</span>
              <span>P</span>
              <span>Activity</span>
              <span>Assignee</span>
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
