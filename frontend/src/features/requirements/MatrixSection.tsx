import { navigate, useLocation } from "@/app/route";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { MilestoneLink, Requirement, RequirementList } from "./api";
import { matching, NO_MILESTONE, parseFilters, SIGNOFFS, STATUSES, withFilters, type MatrixFilters } from "./filters";
import { LEGACY_TEXT, SIGNOFF_LABELS, STATUS_LABELS } from "./labels";
import { MatrixKpiStrip } from "./MatrixKpiStrip";
import { MatrixTable } from "./MatrixTable";
import { RequirementDetails } from "./RequirementDetails";
import type { ExternalCrumb } from "./RequirementsBreadcrumb";
import { RequirementsError } from "./RequirementsError";
import type { Fetched } from "./useFetched";

const SELECT = "min-w-0 max-w-full rounded border bg-background px-2 py-1 text-sm text-foreground";
const LABEL = "flex min-w-0 max-w-full items-center gap-1";
const EMPTY_FILTERS: Required<MatrixFilters> = {
  status: null,
  capability: null,
  signoff: null,
  milestone: null,
  assignee: null,
  q: "",
  removed: false,
};

function clearReq(search: string): string {
  const params = new URLSearchParams(search);
  params.delete("req");
  return `?${params.toString()}`;
}

function milestoneOptionsOf(
  rows: readonly Requirement[],
  activeMilestone: string | null,
  snapshotUnavailable: boolean,
): { named: MilestoneLink[]; hasUnlinked: boolean } {
  const byId = new Map<string, string>();
  for (const row of rows) {
    for (const m of row.milestones ?? []) {
      if (!byId.has(m.id)) byId.set(m.id, m.title);
    }
  }
  if (activeMilestone !== null && activeMilestone !== NO_MILESTONE && !byId.has(activeMilestone)) {
    byId.set(activeMilestone, activeMilestone);
  }
  const named = [...byId.entries()]
    .map(([id, title]) => ({ id, title }))
    .sort((a, b) => a.title.toLowerCase().localeCompare(b.title.toLowerCase()) || a.id.localeCompare(b.id));
  const hasUnlinked =
    activeMilestone === NO_MILESTONE || (!snapshotUnavailable && rows.some((row) => (row.milestones ?? []).length === 0));
  return { named, hasUnlinked };
}

function assigneesOf(rows: readonly Requirement[], activeAssignee: string | null): string[] {
  const set = new Set<string>();
  for (const row of rows) {
    for (const a of row.assignees ?? []) set.add(a);
  }
  if (activeAssignee !== null) set.add(activeAssignee);
  return [...set].sort((a, b) => a.localeCompare(b));
}

/** REQ-REQUIREMENTS-013, 014, 015, 019, 021: the matrix with KPI strip, filters, sticky details panel, and empty/error states. */
export function MatrixSection({
  project,
  list,
  retry,
  externalCrumb,
}: {
  project: string;
  list: Fetched<RequirementList>;
  retry: () => void;
  externalCrumb?: ExternalCrumb | null;
}) {
  const { search } = useLocation();
  if (list.status === "loading") return <p className="text-muted-foreground">Loading requirements</p>;
  if (list.status === "error") return <RequirementsError error={list.error} onRetry={retry} />;
  const { layout, requirements, warnings, snapshot_unavailable } = list.data;
  if (layout === "legacy") return <p>{LEGACY_TEXT}</p>;
  if (requirements.length === 0) return <p>This project has no requirements yet.</p>;

  const snapshotUnavailable = snapshot_unavailable === true;
  const filters = parseFilters(search);
  const change = (next: MatrixFilters) => navigate(`/requirements/matrix${withFilters(search, next)}`, { replace: true });
  const live = requirements.filter((r) => r.state !== "removed");
  const rows = matching(requirements, filters);
  const poolCount = filters.removed ? requirements.length : live.length;
  const capabilities = [...new Set(requirements.map((r) => r.capability))];
  const { named: milestones, hasUnlinked } = milestoneOptionsOf(requirements, filters.milestone, snapshotUnavailable);
  const assignees = assigneesOf(requirements, filters.assignee);
  const selectedParam = new URLSearchParams(search).get("req");
  const selected = selectedParam !== null && selectedParam !== "" ? selectedParam : null;
  const close = () => navigate(`/requirements/matrix${clearReq(search)}`, { replace: true });
  const pickCapability = (capability: string) =>
    navigate(`/requirements/matrix${withFilters(clearReq(search), { ...filters, capability })}`, { replace: true });

  const hasActiveFilters =
    filters.status !== null ||
    filters.capability !== null ||
    filters.signoff !== null ||
    filters.milestone !== null ||
    filters.assignee !== null ||
    filters.q.trim() !== "" ||
    filters.removed;

  const matrixContent =
    rows.length === 0 ? (
      <div className="flex flex-col items-start gap-2 rounded-lg border bg-card p-4">
        <p>No requirements match</p>
        <Button variant="outline" size="sm" onClick={() => change(EMPTY_FILTERS)}>
          Clear filters
        </Button>
      </div>
    ) : (
      <MatrixTable project={project} rows={rows} selected={selected} search={search} />
    );

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {warnings.length > 0 && (
        <Alert role="status">
          <AlertDescription>
            <ul>
              {warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {snapshotUnavailable && (
        <p role="status" className="rounded-md border border-border bg-muted/40 px-3 py-2 text-13 text-muted-foreground">
          Milestone and assignee links are currently unavailable.
        </p>
      )}

      <MatrixKpiStrip rows={requirements} activeStatus={filters.status} onPick={(status) => change({ ...filters, status })} />

      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
          <label className={LABEL}>
            Status
            <select
              className={SELECT}
              value={filters.status ?? ""}
              onChange={(e) => change({ ...filters, status: STATUSES.find((s) => s === e.target.value) ?? null })}
            >
              <option value="">All</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <label className={LABEL}>
            Capability
            <select className={SELECT} value={filters.capability ?? ""} onChange={(e) => change({ ...filters, capability: e.target.value || null })}>
              <option value="">All</option>
              {capabilities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className={LABEL}>
            Sign-off
            <select
              className={SELECT}
              value={filters.signoff ?? ""}
              onChange={(e) => change({ ...filters, signoff: SIGNOFFS.find((s) => s === e.target.value) ?? null })}
            >
              <option value="">All</option>
              {SIGNOFFS.map((s) => (
                <option key={s} value={s}>
                  {SIGNOFF_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <label className={LABEL}>
            Milestone
            <select className={SELECT} value={filters.milestone ?? ""} onChange={(e) => change({ ...filters, milestone: e.target.value || null })}>
              <option value="">All</option>
              {milestones.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
              {hasUnlinked && <option value={NO_MILESTONE}>No milestone</option>}
            </select>
          </label>
          <label className={LABEL}>
            Assignee
            <select className={SELECT} value={filters.assignee ?? ""} onChange={(e) => change({ ...filters, assignee: e.target.value || null })}>
              <option value="">All</option>
              {assignees.map((assignee) => (
                <option key={assignee} value={assignee}>
                  {assignee}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 max-w-full flex-1 items-center gap-1 sm:flex-initial">
            Search
            <input
              type="search"
              className={SELECT}
              value={filters.q}
              onChange={(e) => change({ ...filters, q: e.target.value })}
              placeholder="Id, title, milestone, or assignee"
            />
          </label>
          <label className={LABEL}>
            <input type="checkbox" checked={filters.removed} onChange={(e) => change({ ...filters, removed: e.target.checked })} />
            Show removed
          </label>
          {hasActiveFilters && rows.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => change(EMPTY_FILTERS)}>
              Clear filters
            </Button>
          )}
        </div>
        <p className="text-13 tabular-nums text-muted-foreground">{`Showing ${rows.length} of ${poolCount} requirements`}</p>
      </div>

      {selected !== null ? (
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_28rem] xl:grid-cols-[minmax(0,1fr)_32rem]">
          <div className="min-w-0">{matrixContent}</div>
          <RequirementDetails
            key={selected}
            project={project}
            id={selected}
            row={requirements.find((r) => r.id === selected)}
            onClose={close}
            externalCrumb={externalCrumb}
            onPickCapability={pickCapability}
            className="order-first lg:order-last"
          />
        </div>
      ) : (
        matrixContent
      )}
    </div>
  );
}

