import { cn } from "@/lib/utils";
import type { Requirement, Status } from "./api";
import { STATUS_LABELS } from "./labels";

type CardSpec = {
  key: Status | null;
  label: string;
  count: number;
  dot: string;
  valueTone: string;
  subtitle?: string;
};

/** REQ-REQUIREMENTS-013: clickable status KPI strip summarizing live requirements with coverage percentage. */
export function MatrixKpiStrip({
  rows,
  activeStatus,
  onPick,
}: {
  rows: readonly Requirement[];
  activeStatus: Status | null;
  onPick: (status: Status | null) => void;
}) {
  let total = 0;
  let covered = 0;
  let failing = 0;
  let untested = 0;
  let building = 0;
  let unknown = 0;

  for (const row of rows) {
    if (row.state === "removed") continue;
    total += 1;
    if (row.status === "covered") covered += 1;
    else if (row.status === "failing") failing += 1;
    else if (row.status === "untested") untested += 1;
    else if (row.status === "building") building += 1;
    else unknown += 1;
  }

  const pct = total > 0 ? Math.round((covered / total) * 100) : null;

  const cards: readonly CardSpec[] = [
    { key: null, label: "Total", count: total, dot: "bg-foreground/50", valueTone: "text-foreground" },
    {
      key: "covered",
      label: STATUS_LABELS.covered,
      count: covered,
      dot: "bg-state-ready",
      valueTone: "text-state-ready",
      subtitle: pct !== null ? `${pct}% covered` : undefined,
    },
    { key: "failing", label: STATUS_LABELS.failing, count: failing, dot: "bg-type-bug", valueTone: "text-type-bug" },
    { key: "untested", label: STATUS_LABELS.untested, count: untested, dot: "bg-state-blocked", valueTone: "text-state-blocked" },
    { key: "building", label: STATUS_LABELS.building, count: building, dot: "bg-state-progress", valueTone: "text-state-progress" },
    { key: "unknown", label: STATUS_LABELS.unknown, count: unknown, dot: "bg-muted-foreground", valueTone: "text-muted-foreground" },
  ];

  return (
    <div role="group" aria-label="Requirement status summary" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
      {cards.map((card) => {
        const active = card.key === null ? activeStatus === null : activeStatus === card.key;
        return (
          <button
            key={card.label}
            type="button"
            aria-pressed={active}
            onClick={() => onPick(card.key === null ? null : active ? null : card.key)}
            className={cn(
              "flex min-w-0 cursor-pointer flex-col items-start gap-1 rounded-lg border bg-card p-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-ring",
              active && "border-identity ring-1 ring-identity/30 bg-identity-wash/50",
            )}
          >
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", card.dot)} />
              <span>{card.label}</span>
            </span>{" "}
            <span className={cn("text-2xl font-semibold tabular-nums", card.valueTone)}>{card.count}</span>
            {card.subtitle !== undefined && (
              <>
                {" "}
                <span className="text-xs text-muted-foreground">{card.subtitle}</span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
}
