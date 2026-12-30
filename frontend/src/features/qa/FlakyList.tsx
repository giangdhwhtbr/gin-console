import { Link } from "@/app/Link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { caseHref, type FlakyCase } from "./api";
import { ResultBadge } from "./badges";

/** REQ-QA-018: the cases whose result flipped, each linking to its case page. */
export function FlakyList({ project, rows }: { project: string; rows: readonly FlakyCase[] }) {
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-base font-semibold">Flaky cases</h2>
        <p className="text-13 text-muted-foreground">
          Cases that both passed and failed on the same commit (hash8), ranked by flip count.
        </p>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No flaky cases</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Case</TableHead>
              <TableHead>Capability</TableHead>
              <TableHead className="text-right">Flips</TableHead>
              <TableHead>Last result</TableHead>
              <TableHead>Last run</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.case}>
                <TableCell>
                  <Link to={caseHref(project, row.case)} className="prose-link font-mono">
                    {row.case}
                  </Link>
                </TableCell>
                <TableCell>{row.capability}</TableCell>
                <TableCell className="text-right">
                  <span className="inline-flex items-center rounded-full bg-state-blocked/12 px-2 py-0.5 text-xs font-medium tabular-nums text-state-blocked">
                    {row.flips}
                  </span>
                </TableCell>
                <TableCell>
                  <ResultBadge result={row.last_result} />
                </TableCell>
                <TableCell className="text-muted-foreground">{new Date(row.last_at).toLocaleString()}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}

