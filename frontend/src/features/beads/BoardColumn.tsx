import type { ReactNode } from "react";
import { Hint } from "@/components/ui/tooltip";
import { countHint, type DefinitionKey } from "@/lib/definitions";
import { cn } from "@/lib/utils";
import type { BeadSummary } from "./api";
import { BeadCard, type CardChoice } from "./BeadCard";
import { isPrep } from "./prep";

export function BoardColumn({
  title,
  rule,
  project,
  beads,
  total,
  empty = "No beads",
  footer = null,
  choice,
  known,
}: {
  title: string;
  rule?: DefinitionKey;
  project: string;
  beads: readonly BeadSummary[];
  total?: number;
  empty?: string;
  footer?: ReactNode;
  choice: CardChoice;
  known?: ReadonlyMap<string, BeadSummary>;
}) {
  const prep = beads.filter((b) => isPrep(b.labels)).length;
  const own = beads.length - prep;
  const shown = prep === 0 ? String(own) : `${own} + ${prep} prep`;
  const count = total === undefined || total === beads.length ? shown : `${beads.length} of ${total}`;
  return (
    // A column is never taller than the window and scrolls on its own, so the columns that wrap below it stay in
    // reach (REQ-UI-148); an empty column is narrow from 768px, leaving the width to the columns that hold beads, so
    // with the details panel open at 1440px Ready, In Progress and Blocked still share the first line.
    <section
      aria-label={title}
      className={cn(
        "flex max-h-[max(18rem,calc(100dvh-12rem))] min-w-48 flex-1 flex-col gap-2 rounded border p-2 max-md:max-h-[60dvh]",
        beads.length === 0 ? "md:w-32 md:min-w-0 md:flex-none" : "lg:min-w-40",
      )}
    >
      <h2 className="flex items-baseline justify-between text-sm font-medium">
        {title}
        {rule === undefined ? (
          <span className="text-muted-foreground">{count}</span>
        ) : (
          <Hint text={countHint(rule, "this column")}>
            <span className="text-muted-foreground">{count}</span>
          </Hint>
        )}
      </h2>
      {beads.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="relative -m-1 flex min-h-0 flex-col gap-2 overflow-y-auto p-1">
          {beads.map((bead) => (
            <BeadCard key={bead.id} project={project} bead={bead} choice={choice} known={known} />
          ))}
        </ul>
      )}
      {footer}
    </section>
  );
}
