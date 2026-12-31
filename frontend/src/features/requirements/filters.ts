import type { ChangeRow, Requirement, SignoffState, Status } from "./api";

export const NO_MILESTONE = "__none__";
export const STATUSES: readonly Status[] = ["failing", "untested", "unknown", "building", "covered"];
export const SIGNOFFS: readonly SignoffState[] = ["current", "changed", "unknown version", "waived", "none"];
export type MatrixFilters = {
  status: Status | null;
  capability: string | null;
  signoff: SignoffState | null;
  milestone?: string | null;
  assignee?: string | null;
  q: string;
  removed: boolean;
};
export type ChangeFilters = {
  milestone: string | null;
  assignee: string | null;
  signoff: SignoffState | null;
  q: string;
};

export function parseFilters(search: string): Required<MatrixFilters> {
  const params = new URLSearchParams(search);
  return {
    status: STATUSES.find((s) => s === params.get("status")) ?? null,
    capability: params.get("capability") || null,
    signoff: SIGNOFFS.find((s) => s === params.get("signoff")) ?? null,
    milestone: params.get("milestone") || null,
    assignee: params.get("assignee") || null,
    q: params.get("q") ?? "",
    removed: params.get("removed") === "1",
  };
}

/** The query with the filters replaced; `project` and `req` stay. */
export function withFilters(search: string, filters: MatrixFilters): string {
  const params = new URLSearchParams(search);
  const values: Record<string, string | null> = {
    status: filters.status,
    capability: filters.capability,
    signoff: filters.signoff,
    milestone: filters.milestone ?? null,
    assignee: filters.assignee ?? null,
    q: filters.q === "" ? null : filters.q,
    removed: filters.removed ? "1" : null,
  };
  for (const [key, value] of Object.entries(values)) {
    if (value === null) params.delete(key);
    else params.set(key, value);
  }
  return `?${params.toString()}`;
}

function matchesRequirementQuery(row: Requirement, text: string): boolean {
  if (text === "") return true;
  if (row.id.toLowerCase().includes(text) || row.title.toLowerCase().includes(text)) return true;
  if ((row.milestones ?? []).some((m) => m.id.toLowerCase().includes(text) || m.title.toLowerCase().includes(text))) return true;
  return (row.assignees ?? []).some((assignee) => assignee.toLowerCase().includes(text));
}

export function matching(rows: readonly Requirement[], filters: MatrixFilters): Requirement[] {
  const text = filters.q.trim().toLowerCase();
  const known = filters.capability === null || rows.some((r) => r.capability === filters.capability);
  const milestone = filters.milestone ?? null;
  const assignee = filters.assignee ?? null;
  return rows.filter((r) => {
    const milestones = r.milestones ?? [];
    const assignees = r.assignees ?? [];
    const matchesMilestone =
      milestone === null ? true : milestone === NO_MILESTONE ? milestones.length === 0 : milestones.some((m) => m.id === milestone);
    const matchesAssignee = assignee === null || assignees.includes(assignee);
    return (
      (filters.removed || r.state !== "removed") &&
      (filters.status === null || r.status === filters.status) &&
      (!known || filters.capability === null || r.capability === filters.capability) &&
      (filters.signoff === null || r.signoff.state === filters.signoff) &&
      matchesMilestone &&
      matchesAssignee &&
      matchesRequirementQuery(r, text)
    );
  });
}

export function parseChangeFilters(search: string): ChangeFilters {
  const params = new URLSearchParams(search);
  return {
    milestone: params.get("milestone") || null,
    assignee: params.get("assignee") || null,
    signoff: SIGNOFFS.find((s) => s === params.get("signoff")) ?? null,
    q: params.get("q") ?? "",
  };
}

/** The query with the Changes filters replaced; `project` stays. */
export function withChangeFilters(search: string, filters: ChangeFilters): string {
  const params = new URLSearchParams(search);
  const values: Record<string, string | null> = {
    milestone: filters.milestone,
    assignee: filters.assignee,
    signoff: filters.signoff,
    q: filters.q === "" ? null : filters.q,
  };
  for (const [key, value] of Object.entries(values)) {
    if (value === null) params.delete(key);
    else params.set(key, value);
  }
  return `?${params.toString()}`;
}

function matchesChangeQuery(row: ChangeRow, text: string): boolean {
  if (text === "") return true;
  if (row.title.toLowerCase().includes(text) || row.folder.toLowerCase().includes(text)) return true;
  if (row.epic !== null && row.epic.toLowerCase().includes(text)) return true;
  if (row.milestone !== undefined && row.milestone !== null) {
    if (row.milestone.id.toLowerCase().includes(text) || row.milestone.title.toLowerCase().includes(text)) return true;
  }
  return row.assignee !== undefined && row.assignee !== null && row.assignee.toLowerCase().includes(text);
}

export function matchingChanges(rows: readonly ChangeRow[], filters: ChangeFilters): ChangeRow[] {
  const text = filters.q.trim().toLowerCase();
  return rows.filter((row) => {
    const milestone = row.milestone ?? null;
    const assignee = row.assignee ?? null;
    const matchesMilestone =
      filters.milestone === null ? true : filters.milestone === NO_MILESTONE ? milestone === null : milestone?.id === filters.milestone;
    const matchesAssignee = filters.assignee === null || assignee === filters.assignee;
    const matchesSignoff = filters.signoff === null || (row.signoff !== null && row.signoff.state === filters.signoff);
    return matchesMilestone && matchesAssignee && matchesSignoff && matchesChangeQuery(row, text);
  });
}
