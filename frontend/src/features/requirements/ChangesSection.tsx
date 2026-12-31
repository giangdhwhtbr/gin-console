import { Link } from "@/app/Link";
import { navigate, useLocation } from "@/app/route";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/dates";
import { RequirementsFailure, type ChangeList, type ChangeRow, type MilestoneLink, type Signoff } from "./api";
import { DiffCountBadges, SignoffBadge } from "./badges";
import { matchingChanges, NO_MILESTONE, parseChangeFilters, SIGNOFFS, withChangeFilters, type ChangeFilters } from "./filters";
import { LEGACY_TEXT, SIGNOFF_LABELS, signoffText } from "./labels";
import { changeHref } from "./paths";
import { RequirementsError } from "./RequirementsError";
import type { Fetched } from "./useFetched";

const enc = encodeURIComponent;
const LOADING = "Loading changes";
const CONTROL = "min-w-0 max-w-full rounded border bg-background px-2 py-1 text-sm text-foreground";
const EMPTY_FILTERS: ChangeFilters = { milestone: null, assignee: null, signoff: null, q: "" };

const showSignoffDetail = (signoff: Signoff | null): boolean => signoff !== null && signoff.state !== "none" && signoff.state !== "waived";

function milestoneOptions(changes: readonly ChangeRow[], active: string | null): MilestoneLink[] {
  const byId = new Map<string, MilestoneLink>();
  for (const row of changes) {
    if (row.milestone !== undefined && row.milestone !== null && !byId.has(row.milestone.id)) {
      byId.set(row.milestone.id, row.milestone);
    }
  }
  const list = [...byId.values()].sort(
    (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" }) || a.id.localeCompare(b.id),
  );
  if (active !== null && active !== NO_MILESTONE && !byId.has(active)) {
    list.push({ id: active, title: active });
  }
  return list;
}

function assigneeOptions(changes: readonly ChangeRow[], active: string | null): string[] {
  const set = new Set<string>();
  for (const row of changes) {
    if (row.assignee !== undefined && row.assignee !== null && row.assignee !== "") set.add(row.assignee);
  }
  const list = [...set].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  if (active !== null && !set.has(active)) list.push(active);
  return list;
}

function ChangeItem({ project, row, onPickAssignee }: { project: string; row: ChangeRow; onPickAssignee: (assignee: string) => void }) {
  const milestone = row.milestone ?? null;
  const assignee = row.assignee ?? null;
  return (
    <li className="flex min-w-0 flex-col gap-2.5 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {row.archived === null ? (
            <span className="inline-flex w-fit shrink-0 items-center rounded-full bg-state-progress/12 px-2 py-0.5 text-xs font-medium text-state-progress whitespace-nowrap">
              Open
            </span>
          ) : (
            <span className="inline-flex w-fit shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground whitespace-nowrap">
              {`Archived ${formatDate(row.archived)}`}
            </span>
          )}
          <Link to={changeHref(project, row.folder)} className="text-base font-medium text-foreground hover:text-identity [overflow-wrap:anywhere]">
            {row.title}
          </Link>
        </div>
        <DiffCountBadges added={row.added} modified={row.modified} removed={row.removed} />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <SignoffBadge state={row.signoff?.state ?? null} />
          {showSignoffDetail(row.signoff) && <span className="text-xs text-muted-foreground">{signoffText(row.signoff)}</span>}
        </span>
        {milestone !== null && (
          <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 text-xs">
            <span className="text-muted-foreground">Milestone</span>
            <Link
              to={`/milestones/${enc(project)}/${enc(milestone.id)}`}
              title={milestone.title}
              className="inline-flex min-w-0 max-w-full items-center truncate rounded-full bg-muted px-2 py-0.5 font-medium text-foreground hover:text-identity"
            >
              {milestone.title}
            </Link>
          </span>
        )}
        {row.epic !== null && (
          <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 text-xs">
            <span className="text-muted-foreground">Epic</span>
            <Link
              to={`/beads/${enc(project)}/${enc(row.epic)}`}
              className="inline-flex min-w-0 max-w-full items-center truncate rounded-full bg-muted px-2 py-0.5 font-mono text-foreground hover:text-identity"
            >
              {row.epic}
            </Link>
          </span>
        )}
        {assignee !== null && assignee !== "" && (
          <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 text-xs">
            <span className="text-muted-foreground">Assignee</span>
            <button
              type="button"
              title={`Filter by ${assignee}`}
              onClick={() => onPickAssignee(assignee)}
              className="inline-flex min-w-0 max-w-full cursor-pointer items-center truncate rounded-full border border-transparent bg-muted px-2 py-0.5 font-medium text-foreground hover:border-identity hover:text-identity"
            >
              {assignee}
            </button>
          </span>
        )}
      </div>
    </li>
  );
}

function Group({
  title,
  project,
  rows,
  onPickAssignee,
}: {
  title: string;
  project: string;
  rows: readonly ChangeRow[];
  onPickAssignee: (assignee: string) => void;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center gap-2">
        <h2 className="text-base font-semibold">{title}</h2>
        <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
          {rows.length}
        </span>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">None.</p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {rows.map((row) => (
            <ChangeItem key={row.folder} project={project} row={row} onPickAssignee={onPickAssignee} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** REQ-REQUIREMENTS-016, 019: open changes, then archived ones; URL-synced filters; a failed trace leaves the list with Unknown sign-offs. `legacy` is null while the layout is unknown. */
export function ChangesSection({ project, legacy, list, retry }: { project: string; legacy: boolean | null; list: Fetched<ChangeList>; retry: () => void }) {
  const { search } = useLocation();
  if (list.status === "loading") return <p className="text-muted-foreground">{LOADING}</p>;
  if (list.status === "error") return <RequirementsError error={list.error} onRetry={retry} />;
  const { changes, error, cause } = list.data;
  const snapshotUnavailable = list.data.snapshot_unavailable === true;
  // The server reads the folders from disk, so an empty list with an error truly has no changes.
  const notice =
    error === null ? null : cause === null ? (
      <Alert variant="destructive" role="status">
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    ) : (
      <RequirementsError error={new RequirementsFailure(error, 200, cause)} onRetry={retry} />
    );
  const snapshotNotice = snapshotUnavailable ? (
    <p role="status" className="rounded-lg border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
      Milestone and assignee links are currently unavailable.
    </p>
  ) : null;
  if (changes.length === 0)
    return (
      <div className="flex flex-col gap-3">
        {notice}
        {snapshotNotice}
        <p>{legacy === null ? LOADING : legacy ? LEGACY_TEXT : "This project has no changes yet."}</p>
      </div>
    );

  const filters = parseChangeFilters(search);
  const update = (next: ChangeFilters) => navigate(`/requirements/changes${withChangeFilters(search, next)}`, { replace: true });
  const filtered = matchingChanges(changes, filters);
  const openTotal = changes.filter((c) => c.archived === null).length;
  const archivedTotal = changes.length - openTotal;
  const milestones = milestoneOptions(changes, filters.milestone);
  const assignees = assigneeOptions(changes, filters.assignee);
  const showNoMilestone = (!snapshotUnavailable && changes.some((c) => (c.milestone ?? null) === null)) || filters.milestone === NO_MILESTONE;
  const hasActiveFilters = filters.milestone !== null || filters.assignee !== null || filters.signoff !== null || filters.q.trim() !== "";

  const pickAssignee = (assignee: string) => update({ ...filters, assignee });

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {notice}
      {snapshotNotice}
      <div role="group" aria-label="Change counts" className="flex flex-wrap gap-2">
        <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-1.5 text-sm">
          <span className="text-muted-foreground">Open</span>
          <span className="font-semibold text-state-progress tabular-nums">{openTotal}</span>
        </div>
        <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-1.5 text-sm">
          <span className="text-muted-foreground">Archived</span>
          <span className="font-semibold text-foreground tabular-nums">{archivedTotal}</span>
        </div>
        <div className="flex items-center gap-2 rounded-lg border bg-card px-3 py-1.5 text-sm">
          <span className="text-muted-foreground">Total</span>
          <span className="font-semibold text-foreground tabular-nums">{changes.length}</span>
        </div>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-card p-3 text-sm">
        <label className="flex min-w-0 max-w-full items-center gap-1.5">
          <span className="shrink-0 text-muted-foreground">Milestone</span>
          <select
            className={CONTROL}
            value={filters.milestone ?? ""}
            onChange={(e) => update({ ...filters, milestone: e.target.value || null })}
          >
            <option value="">All</option>
            {showNoMilestone && <option value={NO_MILESTONE}>No milestone</option>}
            {milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 max-w-full items-center gap-1.5">
          <span className="shrink-0 text-muted-foreground">Assignee</span>
          <select
            className={CONTROL}
            value={filters.assignee ?? ""}
            onChange={(e) => update({ ...filters, assignee: e.target.value || null })}
          >
            <option value="">All</option>
            {assignees.map((person) => (
              <option key={person} value={person}>
                {person}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 max-w-full items-center gap-1.5">
          <span className="shrink-0 text-muted-foreground">Sign-off</span>
          <select
            className={CONTROL}
            value={filters.signoff ?? ""}
            onChange={(e) => update({ ...filters, signoff: SIGNOFFS.find((s) => s === e.target.value) ?? null })}
          >
            <option value="">All</option>
            {SIGNOFFS.map((s) => (
              <option key={s} value={s}>
                {SIGNOFF_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 max-w-full items-center gap-1.5">
          <span className="shrink-0 text-muted-foreground">Search</span>
          <input
            type="search"
            className={CONTROL}
            value={filters.q}
            onChange={(e) => update({ ...filters, q: e.target.value })}
            placeholder="Title, epic, milestone"
          />
        </label>
        {hasActiveFilters && (
          <Button variant="outline" size="sm" onClick={() => update(EMPTY_FILTERS)}>
            Clear filters
          </Button>
        )}
        <span className="ml-auto text-xs text-muted-foreground tabular-nums">{`Showing ${filtered.length} of ${changes.length} changes`}</span>
      </div>
      {filtered.length === 0 ? (
        <div className="flex flex-col items-start gap-2 rounded-lg border bg-card p-4">
          <p className="text-sm text-muted-foreground">No changes match</p>
          <Button variant="outline" size="sm" onClick={() => update(EMPTY_FILTERS)}>
            Clear filters
          </Button>
        </div>
      ) : (
        <>
          <Group title="Open" project={project} rows={filtered.filter((c) => c.archived === null)} onPickAssignee={pickAssignee} />
          <Group title="Archived" project={project} rows={filtered.filter((c) => c.archived !== null)} onPickAssignee={pickAssignee} />
        </>
      )}
    </div>
  );
}
