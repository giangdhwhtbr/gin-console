import { useState, type ReactNode } from "react";
import { Hint } from "@/components/ui/tooltip";

const SHOWN = 10;
const HINT_TRIGGER =
  "cursor-help rounded-sm decoration-border underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

type AttentionRow = { key: string; id: string; content: ReactNode };

/** One list of Needs attention: its count and rule, 10 rows and "Show all" (REQ-OVERVIEW-009). `pending` replaces the count. */
export function AttentionSection({
  title,
  hint,
  rows,
  pending = null,
  footer = null,
}: {
  title: string;
  hint: string;
  rows: readonly AttentionRow[];
  pending?: string | null;
  footer?: ReactNode;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, SHOWN);
  const empty = pending === null && rows.length === 0 && footer === null;
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-sm font-semibold text-foreground tabular-nums">
          <Hint text={hint}>
            <span tabIndex={0} className={HINT_TRIGGER}>
              {pending === null ? `${title} (${rows.length})` : title}
            </span>
          </Hint>
        </h3>
        {pending !== null && <p className="text-xs text-muted-foreground tabular-nums">{pending}</p>}
        {empty && <p className="text-sm text-muted-foreground">None</p>}
      </div>
      {shown.length > 0 && (
        <ul className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-lg border border-border/80 bg-card">
          {shown.map((row) => (
            <li
              key={row.key}
              data-id={row.id}
              tabIndex={-1}
              className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1.5 px-3.5 py-2.5 text-sm transition-colors duration-150 hover:bg-muted/50 focus:bg-muted/40 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ring"
            >
              {row.content}
            </li>
          ))}
        </ul>
      )}
      {!all && rows.length > SHOWN && (
        <button
          type="button"
          className="min-h-11 self-start rounded-sm text-13 font-medium text-identity underline-offset-4 transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          onClick={() => setAll(true)}
        >
          Show all
        </button>
      )}
      {footer}
    </section>
  );
}
