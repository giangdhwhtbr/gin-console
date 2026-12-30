import { cn } from "@/lib/utils";
import type { CaseRow, ResultKey } from "./api";

type CardSpec = {
  key: ResultKey | null;
  label: string;
  count: number;
  dot: string;
  valueTone: string;
  subtitle?: string;
};

/** REQ-QA-010: clickable status KPI cards summarizing effective results across the project's cases. */
export function StatusKpiStrip({
  cases,
  activeResult,
  onSelect,
}: {
  cases: readonly CaseRow[];
  activeResult: ResultKey | null;
  onSelect: (result: ResultKey | null) => void;
}) {
  let passed = 0;
  let failed = 0;
  let blocked = 0;
  let outdated = 0;
  let notRun = 0;
  for (const row of cases) {
    if (row.effective_result === "passed") passed += 1;
    else if (row.effective_result === "failed") failed += 1;
    else if (row.effective_result === "blocked") blocked += 1;
    else if (row.effective_result === "outdated") outdated += 1;
    else if (row.effective_result === "not run") notRun += 1;
  }
  const total = cases.length;
  const passRate = total > 0 ? Math.round((passed / total) * 100) : 0;

  const cards: readonly CardSpec[] = [
    { key: null, label: "Total", count: total, dot: "bg-foreground/50", valueTone: "text-foreground" },
    { key: "passed", label: "Passed", count: passed, dot: "bg-state-ready", valueTone: "text-state-ready", subtitle: `${passRate}% pass rate` },
    { key: "failed", label: "Failed", count: failed, dot: "bg-type-bug", valueTone: "text-type-bug" },
    { key: "blocked", label: "Blocked", count: blocked, dot: "bg-state-blocked", valueTone: "text-state-blocked" },
    { key: "outdated", label: "Outdated", count: outdated, dot: "bg-state-progress", valueTone: "text-state-progress" },
    { key: "not_run", label: "Not run", count: notRun, dot: "bg-muted-foreground", valueTone: "text-foreground" },
  ];

  return (
    <div role="group" aria-label="Case status summary" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
      {cards.map((card) => {
        const active = card.key === null ? activeResult === null : activeResult === card.key;
        return (
          <button
            key={card.label}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(card.key === null ? null : active ? null : card.key)}
            className={cn(
              "flex min-w-0 cursor-pointer flex-col items-start gap-1 rounded-lg border bg-card p-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-ring",
              active && "border-identity ring-1 ring-identity/30 bg-identity-wash/50",
            )}
          >
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", card.dot)} />
              <span>{card.label}</span>
            </span>
            <span className={cn("text-2xl font-semibold tabular-nums", card.valueTone)}>{card.count}</span>
            {card.subtitle !== undefined && <span className="text-xs text-muted-foreground">{card.subtitle}</span>}
          </button>
        );
      })}
    </div>
  );
}
