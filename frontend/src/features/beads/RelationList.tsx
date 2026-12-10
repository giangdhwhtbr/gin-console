import { Link } from "@/app/Link";
import { CopyIdButton } from "@/components/CopyIdButton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { Relation } from "./api";
import { gateWords } from "./mergeGates";
import { PrepChip } from "./PrepChip";

/** REQ-UI-028: a relation's status as a word ("In progress"), never the raw value (`in_progress`). */
const statusLabel = (status: string): string => {
  const words = status.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export function RelationList({
  title,
  titleClassName,
  project,
  items,
}: {
  title: string;
  titleClassName?: string;
  project: string;
  items: (Relation & { prep?: boolean })[];
}) {
  if (items.length === 0) return null;
  return (
    <section className="flex min-w-0 flex-col gap-2.5 border-t border-border/70 pt-5">
      <div className="flex items-baseline gap-2">
        <h2 className={cn("text-base font-bold tracking-tight text-foreground", titleClassName)}>{title}</h2>
        <span className="text-xs font-medium text-muted-foreground">{items.length}</span>
      </div>
      <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader className="bg-muted/50">
            <TableRow className="hover:bg-transparent">
              <TableHead className="w-40 px-3 text-xs font-semibold text-muted-foreground">Id</TableHead>
              <TableHead className="px-3 text-xs font-semibold text-muted-foreground">Title</TableHead>
              <TableHead className="w-32 px-3 text-xs font-semibold text-muted-foreground">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="px-3 py-2.5 font-mono text-13">
                  <span className="inline-flex items-center gap-1">
                    <Link to={`/beads/${encodeURIComponent(project)}/${encodeURIComponent(item.id)}`} className="prose-link">
                      <span className="wrap-anywhere" title={item.id}>
                        {item.id}
                      </span>
                    </Link>
                    <CopyIdButton id={item.id} />
                  </span>
                </TableCell>
                <TableCell className="px-3 py-2.5 whitespace-normal wrap-anywhere">
                  {item.waits_for != null ? (
                    <span className="text-foreground">
                      {`Waits for ${gateWords(item.waits_for)}, ${item.status === "closed" ? "merged" : "merge pending"}`}
                    </span>
                  ) : (
                    <span className="inline-flex flex-wrap items-center gap-2">
                      <span className="min-w-0 font-medium text-foreground wrap-anywhere">{item.title}</span>
                      {item.prep === true && <PrepChip />}
                    </span>
                  )}
                </TableCell>
                <TableCell className="px-3 py-2.5">
                  {item.waits_for != null ? (
                    <span className="text-muted-foreground">–</span>
                  ) : (
                    <span className="text-xs font-medium text-muted-foreground">{statusLabel(item.status)}</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
