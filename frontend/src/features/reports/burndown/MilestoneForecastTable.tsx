import { Link } from "@/app/Link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { milestonePath } from "@/features/milestones/api";
import { MilestoneStatus } from "@/features/milestones/MilestoneStatus";
import { formatRange } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { BurndownMilestone } from "./burndownApi";

const HEADS: readonly (readonly [string, boolean])[] = [
  ["Milestone", false],
  ["Dates", false],
  ["Status", false],
  ["Scope", true],
  ["Burned", true],
  ["Remaining", true],
  ["Projected burn", true],
  ["Projected remaining", true],
];

const formatNum = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const orDash = (value: number | null): string => (value === null ? "—" : formatNum(value));

/** REQ-REPORTS-048: Milestones & forecast table with horizontal scroll inside its panel and selected scope highlighting. */
export function MilestoneForecastTable({
  project,
  milestones,
  today,
  selected,
}: {
  project: string;
  milestones: readonly BurndownMilestone[];
  today: string;
  selected: string | null;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <h3 className="font-semibold">Milestones & forecast</h3>
      <div className="min-w-0 overflow-x-auto rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              {HEADS.map(([name, numeric]) => (
                <TableHead key={name} className={numeric ? "text-right" : undefined}>
                  {name}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {milestones.map((m) => {
              const isSelected = m.id === selected;
              return (
                <TableRow
                  key={m.id}
                  aria-current={isSelected ? "true" : undefined}
                  className={cn(isSelected && "bg-muted")}
                >
                  <TableCell className="max-w-60">
                    <Link to={milestonePath(project, m.id)} title={m.title} className="block truncate font-medium hover:text-identity">
                      {m.title}
                    </Link>
                  </TableCell>
                  <TableCell>{formatRange(m.start, m.end, today)}</TableCell>
                  <TableCell>
                    <MilestoneStatus status={m.status} />
                  </TableCell>
                  <TableCell className="text-right">{formatNum(m.scope_points)}</TableCell>
                  <TableCell className="text-right">{formatNum(m.burned_points)}</TableCell>
                  <TableCell className="text-right">{formatNum(m.remaining_points)}</TableCell>
                  <TableCell className="text-right">{orDash(m.projected_burn)}</TableCell>
                  <TableCell className="text-right">{orDash(m.projected_remaining_at_end)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </section>
  );
}
