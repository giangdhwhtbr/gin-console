import { Link } from "@/app/Link";
import { milestonePath, type MovedOutEpic } from "./api";

const enc = encodeURIComponent;

/** Epics that left this milestone after kick-off, with their destination milestone if any. */
export function MovedOutEpics({ project, movedOut }: { project: string; movedOut: readonly MovedOutEpic[] }) {
  if (movedOut.length === 0) return null;
  return (
    <section aria-labelledby="moved-out-epics" className="flex flex-col gap-2">
      <h2 id="moved-out-epics" className="font-semibold">
        {`Moved out (${movedOut.length})`}
      </h2>
      <ul aria-label="Moved out epics" className="flex flex-col divide-y rounded border bg-card">
        {movedOut.map((epic) => (
          <li key={epic.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm text-muted-foreground">
            <span className="font-mono text-13">{epic.id}</span>
            <Link to={`/beads/${enc(project)}/${enc(epic.id)}`} className="min-w-0 truncate font-medium text-foreground hover:text-identity">
              {epic.title}
            </Link>
            {epic.points !== null && <span className="tabular-nums text-xs">{`${epic.points} pt`}</span>}
            <span className="text-xs">
              {"→ "}
              {epic.moved_out_to !== null ? (
                <Link to={milestonePath(project, epic.moved_out_to)} className="font-mono hover:text-identity">
                  {epic.moved_out_to}
                </Link>
              ) : (
                "Unassigned"
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
