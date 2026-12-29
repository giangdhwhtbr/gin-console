import { ChevronDown, ChevronRight } from "lucide-react";
import { Link } from "@/app/Link";
import { CopyIdButton } from "@/components/CopyIdButton";
import { PriorityPill } from "@/components/PriorityPill";
import { SizeBadge } from "@/components/SizeBadge";
import { Strand } from "@/components/Strand";
import { milestonePath } from "@/features/milestones/api";
import { cn } from "@/lib/utils";
import { AssigneeName } from "./AssigneeName";
import { CountBadge } from "./CountBadge";
import { KindBadge } from "./KindBadge";
import { LaneChip } from "./LaneChip";
import { visibleLabels } from "./laneFacts";
import { isPrep } from "./prep";
import { prepLabel, progressOf } from "./progress";
import { PrepChip } from "./PrepChip";
import { StateMark } from "./StateMark";
import { formatDate } from "@/lib/dates";
import type { TreeRow } from "./tree";
import { TypeBadge } from "./TypeBadge";
import { stopLinkClick } from "./useChoose";

/**
 * One grid for the headings and the rows. The columns depend on the width of the list itself (a container
 * query), not of the window, because the details panel takes a share of the window: under 42rem a row stacks
 * its title block above a compact metadata line (including assignee); from 42rem the columns title, state,
 * type, priority, activity and assignee line up under their headings; from 56rem also updated.
 */
export const COLUMNS =
  "@2xl:grid-cols-[minmax(0,1fr)_6.25rem_2.75rem_2rem_4.25rem_6.5rem] @4xl:grid-cols-[minmax(0,1fr)_6.25rem_2.75rem_2rem_4.25rem_6.5rem_5.25rem]";

export function ListRow({
  project,
  row,
  selected,
  tabStop,
  onToggle,
  onClick,
}: {
  project: string;
  row: TreeRow;
  selected: boolean;
  tabStop: boolean;
  onToggle: (id: string, open: boolean) => void;
  /** REQ-UI-147: the click rule of useChoose; the open/close control and the title link stop their clicks. */
  onClick: (id: string) => void;
}) {
  const { bead } = row;
  const progress = progressOf(bead);
  const labels = visibleLabels(bead).slice(0, 3);
  const strand = bead.issue_type === "epic" && progress.total > 0;
  const prep = bead.issue_type === "epic" && progress.prepTotal > 0;
  const href = bead.issue_type === "milestone" ? milestonePath(project, bead.id) : `/beads/${encodeURIComponent(project)}/${encodeURIComponent(bead.id)}`;
  return (
    <li
      role="treeitem"
      aria-level={row.level + 1}
      aria-selected={selected}
      aria-expanded={row.hasKids ? row.open : undefined}
      data-id={bead.id}
      tabIndex={tabStop ? 0 : -1}
      onClick={() => onClick(bead.id)}
      className={cn(
        "grid cursor-pointer items-center gap-x-2.5 gap-y-1.5 px-3 py-2.5 text-sm transition-colors",
        COLUMNS,
        selected ? "bg-identity-wash shadow-[inset_3px_0_0_var(--identity)]" : "hover:bg-muted/50",
      )}
    >
      <div
        className="flex min-w-0 items-start gap-1.5 overflow-hidden"
        style={row.level > 0 ? { paddingLeft: `${(row.level - 1) * 1.25 + 0.75}rem` } : undefined}
      >
        {row.level > 0 && <span aria-hidden className="my-0.5 mr-0.5 w-px self-stretch bg-border" />}
        {row.hasKids ? (
          <button
            type="button"
            data-no-choose
            tabIndex={-1}
            aria-label={`${row.open ? "Collapse" : "Expand"} ${bead.id}`}
            className="touch-hit mt-0.5 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            onClick={(event) => {
              event.stopPropagation();
              onToggle(bead.id, !row.open);
            }}
          >
            {row.open ? <ChevronDown aria-hidden className="size-4" /> : <ChevronRight aria-hidden className="size-4" />}
          </button>
        ) : (
          <span className="mt-0.5 size-6 shrink-0" />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 overflow-hidden">
          <span className="min-w-32 truncate font-medium text-foreground" title={bead.title} onClick={stopLinkClick}>
            <Link to={href} tabIndex={-1} className="transition-colors hover:text-identity">
              {bead.title}
            </Link>
          </span>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 overflow-hidden text-xs">
            <span className="inline-flex min-w-0 max-w-full shrink items-center gap-1">
              <span className="min-w-0 truncate font-mono text-13 text-muted-foreground" title={bead.id}>
                {bead.id}
              </span>
              <CopyIdButton id={bead.id} tabIndex={-1} />
            </span>
            <KindBadge kind={bead.kind} className="min-w-0 shrink" />
            {isPrep(bead.labels) && <PrepChip />}
            {bead.lane !== null && <LaneChip lane={bead.lane} />}
            {bead.issue_type === "epic" && bead.complexity !== null && (
              <span className="min-w-0 shrink truncate text-xs text-muted-foreground" title={bead.complexity}>
                {bead.complexity}
              </span>
            )}
            {bead.issue_type === "epic" && <SizeBadge points={bead.points} estimateMinutes={bead.estimate_minutes} className="shrink-0" />}
            {(strand || prep || labels.length > 0) && (
              <div className="hidden min-w-0 shrink items-center gap-2 overflow-hidden @xl:flex">
                {strand && (
                  <span className="hidden shrink-0 items-center @xl:flex">
                    <Strand counts={progress.counts} noun="tracks" />
                  </span>
                )}
                {prep && (
                  <span className="hidden shrink-0 text-xs text-muted-foreground @xl:inline">{prepLabel(progress)}</span>
                )}
                <span className="hidden min-w-0 shrink items-center gap-1.5 @3xl:flex">
                  {labels.map((label) => (
                    <span key={label} title={label} className="min-w-0 shrink truncate text-xs text-muted-foreground">
                      {label}
                    </span>
                  ))}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-8 @2xl:contents @2xl:pl-0">
        <StateMark bead={bead} className="text-13" />
        {/* the Type cell stays in the grid when only a bug shows its type (REQ-UI-067), so later cells keep their columns */}
        <span className="justify-self-start empty:hidden @2xl:empty:block">
          <TypeBadge type={bead.issue_type} />
        </span>
        <PriorityPill priority={bead.priority} />
        <span className="flex items-center gap-1.5">
          <CountBadge kind="comments" count={bead.comment_count} />
          <CountBadge kind="dependencies" count={bead.dependency_count} />
          <CountBadge kind="images" count={bead.image_count ?? 0} />
        </span>
        <AssigneeName assignee={bead.assignee} className="block max-w-full truncate text-13" />
        <span className="hidden truncate text-xs text-muted-foreground @4xl:block">
          <span className="sr-only">Updated </span>
          {formatDate(bead.updated_at)}
        </span>
      </div>
    </li>
  );
}
