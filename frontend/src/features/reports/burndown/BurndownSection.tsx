import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CopyCommand } from "@/features/milestones/CopyCommand";
import { formatDate } from "@/lib/dates";
import type { BurndownState } from "./burndownApi";
import { BurndownChart } from "./BurndownChart";
import { BurndownFigures } from "./BurndownFigures";
import { MilestoneForecastTable } from "./MilestoneForecastTable";

const formatNum = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** REQ-REPORTS-048, REQ-REPORTS-050: Burndown section handling loading, error, empty states, figures, notes, chart, and table. */
export function BurndownSection({
  project,
  state,
  selected,
  onRetry,
}: {
  project: string;
  state: BurndownState;
  selected: string | null;
  onRetry: () => void;
}) {
  if (state.status === "loading" || (state.status === "ok" && state.report.project !== project)) {
    return <p className="text-muted-foreground">Loading burndown…</p>;
  }

  if (state.status === "error") {
    return (
      <Alert variant="destructive">
        <AlertTitle>The burndown report could not be loaded</AlertTitle>
        <AlertDescription>{state.message}</AlertDescription>
        <Button type="button" size="sm" variant="outline" onClick={onRetry}>
          Retry
        </Button>
      </Alert>
    );
  }

  const { report } = state;

  if (report.milestones.length === 0) {
    return (
      <div className="flex flex-col gap-3 rounded-lg border bg-card p-6">
        <h2 className="text-xl font-semibold">{project} has no milestones yet</h2>
        <p className="text-sm text-muted-foreground">
          Milestones group epics into dated releases so you can track overall burndown and forecast completion.
        </p>
        <CopyCommand command="gin milestone create" />
      </div>
    );
  }

  const notes: string[] = [];
  if (report.undated_milestones > 0) {
    notes.push(`${report.undated_milestones} milestones without start and end dates are not included`);
  }
  if (report.unestimated_epics > 0) {
    notes.push(`${report.unestimated_epics} open epics have no story points`);
  }
  if (report.unassigned_points > 0) {
    notes.push(`${formatNum(report.unassigned_points)} points on epics outside dated milestones are not included`);
  }

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <BurndownFigures
        summary={report.summary}
        milestones={report.milestones}
        projectEnd={report.project_end}
        today={report.today}
      />

      {notes.length > 0 && (
        <div className="flex flex-col gap-1 text-xs text-muted-foreground">
          {notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}

      {report.series.length === 0 ? (
        <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
          {report.project_start !== null ? `Starts ${formatDate(report.project_start, report.today)}` : "Not started yet"}
        </div>
      ) : report.summary.scope_points === 0 ? (
        <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">No estimated points yet</div>
      ) : (
        <BurndownChart report={report} selected={selected} />
      )}

      <MilestoneForecastTable
        project={project}
        milestones={report.milestones}
        today={report.today}
        selected={selected}
      />
    </div>
  );
}
