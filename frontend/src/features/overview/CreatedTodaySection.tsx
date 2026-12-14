import { useState } from "react";
import { PriorityPill } from "@/components/PriorityPill";
import { StateGlyph, type GlyphState } from "@/components/StateGlyph";
import { Hint } from "@/components/ui/tooltip";
import { AssigneeName } from "@/features/beads/AssigneeName";
import { countHint } from "@/lib/definitions";
import type { CreatedBead, ProjectOverview } from "./api";
import { BeadLink } from "./BeadLink";
import { createdTodayRows } from "./merge";

const SHOWN = 10;
const PROJECT_TAG = "rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground";
const HINT_TRIGGER =
  "cursor-help rounded-sm decoration-border underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function glyphOf(bead: CreatedBead): GlyphState {
  if (bead.status === "closed") return "done";
  if (bead.blocked || bead.status === "blocked") return "blocked";
  if (bead.status === "in_progress") return "in_progress";
  if (bead.status === "deferred") return "deferred";
  return "ready";
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}

/** Beads created today across all configured projects, newest first. */
export function CreatedTodaySection({ projects }: { projects: readonly ProjectOverview[] }) {
  const [all, setAll] = useState(false);
  const rows = createdTodayRows(projects);
  const shown = all ? rows : rows.slice(0, SHOWN);
  return (
    <section className="flex min-w-0 flex-col gap-2.5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-xl font-semibold tracking-tight text-foreground">
          <Hint text={countHint("overviewCreatedToday", "all projects")}>
            <span tabIndex={0} className={HINT_TRIGGER}>
              {`Created today (${rows.length})`}
            </span>
          </Hint>
        </h2>
        {rows.length === 0 && <span className="text-sm text-muted-foreground">None</span>}
      </div>
      {shown.length > 0 && (
        <ul className="flex flex-col divide-y divide-border/60 overflow-hidden rounded-lg border border-border/80 bg-card">
          {shown.map(({ project, bead }) => {
            const time = formatTime(bead.created_at);
            return (
              <li
                key={JSON.stringify([project, bead.id])}
                data-id={bead.id}
                tabIndex={-1}
                className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 px-3.5 py-2.5 text-sm transition-colors duration-150 hover:bg-muted/50 focus:bg-muted/40 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ring"
              >
                <div className="flex min-w-0 flex-1 items-baseline gap-2">
                  <StateGlyph state={glyphOf(bead)} size={12} className="relative top-[1px] shrink-0" />
                  <BeadLink project={project} id={bead.id} title={bead.title} />
                  {bead.issue_type === "bug" && (
                    <span className="shrink-0 text-xs font-semibold text-type-bug">bug</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:ml-auto">
                  <span className={PROJECT_TAG}>{project}</span>
                  {bead.priority !== null && <PriorityPill priority={bead.priority} />}
                  <AssigneeName assignee={bead.assignee} className="text-xs" />
                  {time !== "" && (
                    <time dateTime={bead.created_at} className="font-mono text-xs text-muted-foreground tabular-nums">
                      {time}
                    </time>
                  )}
                </div>
              </li>
            );
          })}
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
    </section>
  );
}
