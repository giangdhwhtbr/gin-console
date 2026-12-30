import { cn } from "@/lib/utils";

type BadgeStyle = { mark: string; tone: string };

const RESULT_STYLES: Readonly<Record<string, BadgeStyle>> = {
  passed: { mark: "✓", tone: "bg-state-ready/12 text-state-ready" },
  failed: { mark: "✕", tone: "bg-type-bug/12 text-type-bug" },
  blocked: { mark: "⊘", tone: "bg-state-blocked/12 text-state-blocked" },
  outdated: { mark: "↻", tone: "bg-state-progress/12 text-state-progress" },
};

const FALLBACK_RESULT: BadgeStyle = { mark: "○", tone: "bg-muted text-muted-foreground" };

/** Semantic badge for test case and step results with non-color marks (REQ-QA-010, REQ-QA-011). */
export function ResultBadge({ result, className }: { result: string; className?: string }) {
  const style = RESULT_STYLES[result.trim().toLowerCase()] ?? FALLBACK_RESULT;
  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        style.tone,
        className,
      )}
    >
      <span aria-hidden="true">{style.mark}</span>
      <span>{result}</span>
    </span>
  );
}

/** Semantic badge for test case priority (REQ-QA-010, REQ-QA-011). */
export function PriorityBadge({ priority, className }: { priority: string; className?: string }) {
  const normalized = priority.trim().toLowerCase();
  if (normalized === "") return null;
  const tone =
    normalized === "p0" || normalized === "high" || normalized === "critical"
      ? "bg-type-bug/12 text-type-bug"
      : normalized === "p1" || normalized === "medium"
        ? "bg-state-blocked/12 text-state-blocked"
        : "border border-border bg-muted/60 text-muted-foreground";
  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        tone,
        className,
      )}
    >
      {priority}
    </span>
  );
}
