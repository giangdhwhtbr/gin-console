import { Button } from "@/components/ui/button";
import { clearFilters } from "./filterDefs";
import type { BeadFilters } from "./filters";

/** The milestone that limits the view: beads without a milestone, or one milestone by its title. */
export type MilestoneScope = "none" | { title: string };

/**
 * REQ-UI-024 "it says no beads match", with why and the ways out: the milestone in effect when it hides beads that
 * would match, then the search, the other filters and Show closed.
 */
export function NoMatch({
  filters,
  milestone,
  outside,
  filtered,
  closedHidden,
  onChange,
}: {
  filters: BeadFilters;
  /** null while every milestone is in effect or the page fixes the milestone. */
  milestone: MilestoneScope | null;
  /** How many beads match the search and filters in the other milestones. */
  outside: number;
  /** A filter other than the search and the milestone is active (REQ-UI-143). */
  filtered: boolean;
  closedHidden: boolean;
  onChange: (next: BeadFilters) => void;
}) {
  const scope = milestone === null ? null : milestone === "none" ? "Only beads without a milestone are shown." : `Only milestone “${milestone.title}” is shown.`;
  const elsewhere = scope === null || outside === 0 ? null : outside === 1 ? "1 bead matches outside it." : `${outside} beads match outside it.`;
  const searched = filters.q.trim() !== "";
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-muted-foreground">No beads match.</p>
      {scope !== null && <p className="text-sm text-muted-foreground">{elsewhere === null ? scope : `${scope} ${elsewhere}`}</p>}
      {(elsewhere !== null || searched || filtered || closedHidden) && (
        <div className="flex flex-wrap gap-2">
          {elsewhere !== null && (
            <Button size="sm" variant="outline" onClick={() => onChange({ ...filters, milestone: "all" })}>
              Show all milestones
            </Button>
          )}
          {searched && (
            <Button size="sm" variant="outline" onClick={() => onChange({ ...filters, q: "" })}>
              Clear search
            </Button>
          )}
          {filtered && (
            <Button size="sm" variant="outline" onClick={() => onChange(clearFilters(filters))}>
              Clear filters
            </Button>
          )}
          {closedHidden && (
            <Button size="sm" variant="outline" onClick={() => onChange({ ...filters, closed: true })}>
              Show closed
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
