import { cn } from "@/lib/utils";
import type { SignoffState, Status } from "./api";
import { SIGNOFF_LABELS, STATUS_LABELS } from "./labels";

type BadgeStyle = { mark: string; label: string; tone: string };

const PILL = "inline-flex w-fit shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap";

const STATUS_STYLES: Readonly<Record<Status, BadgeStyle>> = {
  covered: { mark: "✓", label: STATUS_LABELS.covered, tone: "bg-state-ready/12 text-state-ready" },
  failing: { mark: "✕", label: STATUS_LABELS.failing, tone: "bg-type-bug/12 text-type-bug" },
  building: { mark: "◔", label: STATUS_LABELS.building, tone: "bg-state-progress/12 text-state-progress" },
  untested: { mark: "○", label: STATUS_LABELS.untested, tone: "bg-state-blocked/12 text-state-blocked" },
  unknown: { mark: "?", label: STATUS_LABELS.unknown, tone: "bg-muted text-muted-foreground" },
};

const REMOVED_STYLE: BadgeStyle = { mark: "⊘", label: "Removed", tone: "bg-muted text-muted-foreground" };

const SIGNOFF_STYLES: Readonly<Record<SignoffState, BadgeStyle>> = {
  current: { mark: "✓", label: SIGNOFF_LABELS.current, tone: "bg-state-ready/12 text-state-ready" },
  changed: { mark: "↻", label: SIGNOFF_LABELS.changed, tone: "bg-state-blocked/12 text-state-blocked" },
  waived: { mark: "⊘", label: SIGNOFF_LABELS.waived, tone: "bg-state-progress/12 text-state-progress" },
  "unknown version": { mark: "?", label: SIGNOFF_LABELS["unknown version"], tone: "bg-muted text-muted-foreground" },
  none: { mark: "○", label: SIGNOFF_LABELS.none, tone: "bg-muted text-muted-foreground" },
};

const UNKNOWN_SIGNOFF: BadgeStyle = { mark: "?", label: "Unknown", tone: "bg-muted text-muted-foreground" };

/** Semantic badge for requirement coverage status or removed state with non-color marks (REQ-REQUIREMENTS-013, REQ-REQUIREMENTS-015). */
export function RequirementStatusBadge({ status, removed, className }: { status: Status | null; removed?: boolean; className?: string }) {
  const style = removed ? REMOVED_STYLE : status === null ? STATUS_STYLES.unknown : STATUS_STYLES[status];
  return (
    <span className={cn(PILL, style.tone, className)}>
      <span aria-hidden="true">{style.mark}</span>
      <span>{style.label}</span>
    </span>
  );
}

/** Semantic badge for requirement or change sign-off state using SIGNOFF_LABELS (REQ-REQUIREMENTS-013, REQ-REQUIREMENTS-016, REQ-REQUIREMENTS-017). */
export function SignoffBadge({ state, className }: { state: SignoffState | null; className?: string }) {
  const style = state === null ? UNKNOWN_SIGNOFF : SIGNOFF_STYLES[state];
  return (
    <span className={cn(PILL, style.tone, className)}>
      <span aria-hidden="true">{style.mark}</span>
      <span>{style.label}</span>
    </span>
  );
}

/** Semantic added/modified/removed diff count pills for a change folder (REQ-REQUIREMENTS-016). */
export function DiffCountBadges({
  added,
  modified,
  removed,
  className,
}: {
  added: number | null;
  modified: number | null;
  removed: number | null;
  className?: string;
}) {
  if (added === null && modified === null && removed === null) {
    return <span className={cn("text-xs text-muted-foreground", className)}>Counts unknown</span>;
  }
  const summary = [
    added !== null ? `${added} added` : null,
    modified !== null ? `${modified} modified` : null,
    removed !== null ? `${removed} removed` : null,
  ]
    .filter((part): part is string => part !== null)
    .join(", ");

  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1", className)} aria-label={summary}>
      {added !== null && (
        <span className={cn(PILL, "bg-state-ready/12 text-state-ready tabular-nums")} title={`${added} added`}>
          {`+${added}`}
        </span>
      )}
      {modified !== null && (
        <span className={cn(PILL, "bg-state-progress/12 text-state-progress tabular-nums")} title={`${modified} modified`}>
          {`~${modified}`}
        </span>
      )}
      {removed !== null && (
        <span className={cn(PILL, "bg-type-bug/12 text-type-bug tabular-nums")} title={`${removed} removed`}>
          {`-${removed}`}
        </span>
      )}
    </span>
  );
}
