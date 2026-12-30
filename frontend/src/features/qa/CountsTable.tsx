import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { CaseCounts, MilestoneCounts, ResultKey } from "./api";
import { NO_MILESTONE } from "./filters";

const COLUMNS: readonly { key: ResultKey; label: string; headerTone: string; barTone: string }[] = [
  { key: "passed", label: "Passed", headerTone: "text-state-ready", barTone: "bg-state-ready" },
  { key: "failed", label: "Failed", headerTone: "text-type-bug", barTone: "bg-type-bug" },
  { key: "blocked", label: "Blocked", headerTone: "text-state-blocked", barTone: "bg-state-blocked" },
  { key: "not_run", label: "Not run", headerTone: "text-muted-foreground", barTone: "bg-muted-foreground/40" },
  { key: "outdated", label: "Outdated", headerTone: "text-state-progress", barTone: "bg-state-progress" },
  { key: "other", label: "Other", headerTone: "text-muted-foreground", barTone: "bg-state-deferred" },
];

type GroupKey = "capability" | "type" | "milestone";

function pickGroup(row: CaseCounts | MilestoneCounts, groupKey: GroupKey): string {
  if (groupKey !== "milestone") return row.name;
  return "id" in row ? (row.id ?? NO_MILESTONE) : NO_MILESTONE;
}

/** REQ-QA-010: cases per capability, type, or milestone by effective result; a count filters the list below. */
export function CountsTable({
  title,
  rows,
  groupKey,
  onPick,
  hideTitle = false,
}: {
  title: string;
  rows: readonly (CaseCounts | MilestoneCounts)[];
  groupKey: GroupKey;
  onPick: (group: string, result: ResultKey) => void;
  hideTitle?: boolean;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-2">
      {!hideTitle && <h2 className="text-base font-semibold">{title}</h2>}
      <Table aria-label={title}>
        <TableHeader>
          <TableRow>
            <TableHead className="capitalize">{groupKey}</TableHead>
            {COLUMNS.map(({ key, label, headerTone }) => (
              <TableHead key={key} className={cn("text-right", headerTone)}>
                {label}
              </TableHead>
            ))}
            <TableHead className="text-right">Total</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const picked = pickGroup(row, groupKey);
            return (
              <TableRow key={`${groupKey}:${picked}`}>
                <TableCell className="font-medium">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="truncate">{row.name}</span>
                    {row.total > 0 && (
                      <div aria-hidden="true" className="flex h-1.5 w-24 max-w-full overflow-hidden rounded-full bg-muted">
                        {COLUMNS.map(({ key, barTone }) =>
                          row[key] > 0 ? <span key={key} className={barTone} style={{ width: `${(row[key] / row.total) * 100}%` }} /> : null,
                        )}
                      </div>
                    )}
                  </div>
                </TableCell>
                {COLUMNS.map(({ key, label }) => (
                  <TableCell key={key} className="text-right">
                    {row[key] === 0 ? (
                      <span className="text-muted-foreground">0</span>
                    ) : (
                      <button
                        type="button"
                        aria-label={`${row.name} ${label.toLowerCase()}: ${row[key]}`}
                        onClick={() => onPick(picked, key)}
                        className="min-w-8 cursor-pointer rounded px-1 underline decoration-dotted underline-offset-2 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        {row[key]}
                      </button>
                    )}
                  </TableCell>
                ))}
                <TableCell className="text-right font-medium">{row.total}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </section>
  );
}
