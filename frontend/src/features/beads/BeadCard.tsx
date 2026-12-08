import type { KeyboardEvent } from "react";
import { Link } from "@/app/Link";
import { CopyIdButton } from "@/components/CopyIdButton";
import { PriorityPill } from "@/components/PriorityPill";
import { SizeBadge } from "@/components/SizeBadge";
import { milestonePath } from "@/features/milestones/api";
import { cn } from "@/lib/utils";
import type { BeadSummary } from "./api";
import { blockerSummary } from "./blockers";
import { AssigneeName } from "./AssigneeName";
import { CountBadge } from "./CountBadge";
import { KindBadge } from "./KindBadge";
import { LaneChip } from "./LaneChip";
import { StateMark } from "./StateMark";
import { TypeBadge } from "./TypeBadge";
import { stopLinkClick, type Choose } from "./useChoose";

/** What the cards of a Board or Focus view share to follow the click rule (REQ-UI-147). */
export type CardChoice = {
  /** The selected bead's id, `` for none. */
  selected: string;
  /** The one card in the tab order: the selected one when drawn, else the first. */
  tabStop: string;
  choose: Choose;
  /** Escape while a card is selected: clear the selection and focus that card. */
  onEscape: () => void;
};

export function BeadCard({
  project,
  bead,
  choice,
  known,
}: {
  project: string;
  bead: BeadSummary;
  choice: CardChoice;
  known?: ReadonlyMap<string, BeadSummary>;
}) {
  const blocker = bead.blocked ? blockerSummary(bead, known ?? new Map()) : null;
  const selected = choice.selected === bead.id;
  const href = bead.issue_type === "milestone" ? milestonePath(project, bead.id) : `/beads/${encodeURIComponent(project)}/${encodeURIComponent(bead.id)}`;
  const onKeyDown = (event: KeyboardEvent<HTMLLIElement>) => {
    if (event.key === "Escape" && choice.selected !== "" && event.target === event.currentTarget) {
      event.preventDefault();
      choice.onEscape();
    } else {
      choice.choose.onKey(event, bead.id);
    }
  };
  return (
    <li
      data-card
      data-id={bead.id}
      tabIndex={choice.tabStop === bead.id ? 0 : -1}
      aria-current={selected ? "true" : undefined}
      onClick={() => choice.choose.click(bead.id)}
      onKeyDown={onKeyDown}
      className={cn(
        "flex cursor-pointer flex-col gap-1.5 rounded border p-2.5 text-sm",
        selected ? "bg-identity-wash shadow-[inset_3px_0_0_var(--identity)]" : "bg-card hover:bg-muted",
      )}
    >
      <div className="flex items-center justify-between gap-2 font-mono text-13 text-muted-foreground">
        <span className="inline-flex min-w-0 items-center gap-1">
          <span className="wrap-anywhere" title={bead.id}>
            {bead.id}
          </span>
          <CopyIdButton id={bead.id} tabIndex={-1} />
        </span>
        <PriorityPill priority={bead.priority} />
      </div>
      <span onClick={stopLinkClick}>
        <Link to={href} className="font-medium wrap-anywhere" tabIndex={-1}>
          {bead.title}
        </Link>
      </span>
      {blocker !== null && (
        <p className="m-0 text-xs text-muted-foreground wrap-anywhere">
          {`Blocked by ${blocker.label}`}
          {blocker.more > 0 && ` +${blocker.more}`}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <StateMark bead={bead} />
        <TypeBadge type={bead.issue_type} />
        <KindBadge kind={bead.kind} />
        {bead.lane !== null && <LaneChip lane={bead.lane} />}
        <SizeBadge points={bead.points} estimateMinutes={bead.estimate_minutes} />
        <CountBadge kind="comments" count={bead.comment_count} />
        <CountBadge kind="dependencies" count={bead.dependency_count} />
        <CountBadge kind="images" count={bead.image_count ?? 0} />
        <AssigneeName assignee={bead.assignee} className="text-muted-foreground wrap-anywhere" />
      </div>
    </li>
  );
}
