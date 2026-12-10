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
 * query), not of the window, because the details panel takes a share of the window: under 42rem a row is two
 * lines; from 42rem the columns title, state, type, priority and indicators; from 56rem also assignee and updated.
 */
export const COLUMNS =
  "@2xl:grid-cols-[minmax(0,1fr)_7.5rem_5.5rem_2.5rem_6rem] @4xl:grid-cols-[minmax(0,1fr)_7.5rem_5.5rem_2.5rem_6rem_7rem_8rem]";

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
        "grid cursor-pointer items-center gap-x-3 gap-y-1 px-3 py-2.5 text-sm transition-colors",
        COLUMNS,
        selected ? "bg-identity-wash shadow-[inset_3px_0_0_var(--identity)]" : "hover:bg-muted/50",
      )}
    >
      <div className="flex min-w-0 flex-nowrap items-center gap-x-2 gap-y-0.5 overflow-hidden @2xl:flex-wrap" style={{ paddingLeft: `${row.level * 1.25}rem` }}>
        {row.hasKids ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label={`${row.open ? "Collapse" : "Expand"} ${bead.id}`}
            className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-muted"
            onClick={(event) => {
              event.stopPropagation();
              onToggle(bead.id, !row.open);
            }}
          >
            {row.open ? <ChevronDown aria-hidden className="size-4" /> : <ChevronRight aria-hidden className="size-4" />}
          </button>
        ) : (
          <span className="size-6 shrink-0" />
        )}
        <span className="inline-flex min-w-0 shrink items-center gap-1 @2xl:shrink-0">
          <span className="min-w-0 truncate font-mono text-13 text-muted-foreground @2xl:overflow-visible @2xl:text-clip" title={bead.id}>
            {bead.id}
          </span>
          <CopyIdButton id={bead.id} tabIndex={-1} />
        </span>
        <span className="min-w-32 flex-1 truncate font-medium @2xl:min-w-[max(8rem,50%)]" title={bead.title} onClick={stopLinkClick}>
          <Link to={href} tabIndex={-1}>
            {bead.title}
          </Link>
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
        {/* from 42rem the strand and labels take a second line under the id, leaving the first to the title */}
        {(strand || prep || labels.length > 0) && (
          <div className="hidden min-w-0 shrink items-center gap-2 overflow-hidden @xl:flex @2xl:basis-full @2xl:pl-8">
            {strand && (
              <span className="hidden shrink-0 items-center @xl:flex">
                <Strand counts={progress.counts} noun="tracks" />
              </span>
            )}
            {prep && (
              <span className="hidden shrink-0 text-xs text-muted-foreground @xl:inline">{prepLabel(progress)}</span>
            )}
            <span className="hidden min-w-0 shrink items-center gap-1 @3xl:flex">
              {labels.map((label) => (
                <span key={label} title={label} className="min-w-0 shrink truncate text-xs text-muted-foreground">
                  {label}
                </span>
              ))}
            </span>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-8 @2xl:contents @2xl:pl-0">
        <StateMark bead={bead} />
        {/* the Type cell stays in the grid when only a bug shows its type (REQ-UI-067), so later cells keep their columns */}
        <span className="justify-self-start empty:hidden @2xl:empty:block">
          <TypeBadge type={bead.issue_type} />
        </span>
        <PriorityPill priority={bead.priority} />
        <span className="flex items-center gap-1">
          <CountBadge kind="comments" count={bead.comment_count} />
          <CountBadge kind="dependencies" count={bead.dependency_count} />
          <CountBadge kind="images" count={bead.image_count ?? 0} />
        </span>
        <AssigneeName assignee={bead.assignee} className="hidden truncate text-muted-foreground @4xl:block" />
        <span className="hidden text-xs text-muted-foreground @4xl:block">
          <span className="sr-only">Updated </span>
          {formatDate(bead.updated_at)}
        </span>
      </div>
    </li>
  );
}
