import { Hint } from "@/components/ui/tooltip";
import { countHint } from "@/lib/definitions";
import type { ProjectOverview } from "./api";
import { BeadLink } from "./BeadLink";
import { workloadOf } from "./workload";

/** REQ-OVERVIEW-005: the work in progress of each person across projects. */
export function WorkloadSection({ projects }: { projects: readonly ProjectOverview[] }) {
  const rows = workloadOf(projects);
  return (
    <section className="flex min-w-0 flex-col gap-2.5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">
          <Hint text={countHint("overviewWorkload", "all projects")}>
            <span
              tabIndex={0}
              className="cursor-help rounded-sm decoration-border underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              Work in progress
            </span>
          </Hint>
        </h2>
        {rows.length === 0 && <p className="text-sm text-muted-foreground">None</p>}
      </div>
      {rows.length > 0 && (
        <ul className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-lg border border-border/80 bg-card">
          {rows.map(({ person, total, perProject, beads }) => (
            <li
              key={person ?? ""}
              data-person={person ?? "Unassigned"}
              className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1.5 px-3.5 py-2.5 text-sm transition-colors duration-150 hover:bg-muted/50"
            >
              <span className={person === null ? "text-muted-foreground" : "font-semibold text-foreground"}>{person ?? "Unassigned"}</span>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-foreground tabular-nums">{total}</span>
              {perProject.map(({ project, count }) => (
                <span key={project} className="text-xs text-muted-foreground tabular-nums">{`${count} in ${project}`}</span>
              ))}
              <details className="w-full min-w-0 pt-0.5">
                <summary className="w-fit cursor-pointer rounded-sm text-13 font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
                  Beads
                </summary>
                <ul className="mt-1.5 flex flex-col divide-y divide-border/40 border-l border-border pl-3.5">
                  {beads.map(({ project, bead }) => (
                    <li key={JSON.stringify([project, bead.id])} className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 py-1.5">
                      <BeadLink project={project} id={bead.id} title={bead.title} />
                      <span className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground sm:ml-auto">{project}</span>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
