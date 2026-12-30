import { RESULT_KEYS, TREND_WINDOWS, type CaseRow, type ResultKey, type TrendWindow } from "./api";

export const NO_MILESTONE = "__none__";

export type CaseFilters = {
  capability: string | null;
  type: string | null;
  result: ResultKey | null;
  milestone: string | null;
  assignee: string | null;
  q: string;
  tab: "cases" | "trends";
  days: TrendWindow;
};

const KNOWN = ["passed", "failed", "blocked", "not run", "outdated"];

export function parseCaseFilters(search: string): CaseFilters {
  const params = new URLSearchParams(search);
  return {
    capability: params.get("capability") || null,
    type: params.get("type") || null,
    result: RESULT_KEYS.find((key) => key === params.get("result")) ?? null,
    milestone: params.get("milestone") || null,
    assignee: params.get("assignee") || null,
    q: params.get("q") ?? "",
    tab: params.get("tab") === "trends" ? "trends" : "cases",
    days: TREND_WINDOWS.find((days) => String(days) === params.get("days")) ?? 30,
  };
}

/** `/tests` with the project and the filters that are set. */
export function caseFiltersToSearch(project: string, filters: CaseFilters): string {
  const params = new URLSearchParams({ project });
  if (filters.tab === "trends") params.set("tab", "trends");
  if (filters.days !== 30) params.set("days", String(filters.days));
  if (filters.capability !== null) params.set("capability", filters.capability);
  if (filters.type !== null) params.set("type", filters.type);
  if (filters.result !== null) params.set("result", filters.result);
  if (filters.milestone !== null) params.set("milestone", filters.milestone);
  if (filters.assignee !== null) params.set("assignee", filters.assignee);
  if (filters.q !== "") params.set("q", filters.q);
  return `?${params.toString()}`;
}

const matchesResult = (effective: string, key: ResultKey): boolean =>
  key === "not_run" ? effective === "not run" : key === "other" ? !KNOWN.includes(effective) : effective === key;

function matchesQuery(row: CaseRow, text: string): boolean {
  if (text === "") return true;
  if (row.id.toLowerCase().includes(text) || row.title.toLowerCase().includes(text)) return true;
  if ((row.milestones ?? []).some((m) => m.id.toLowerCase().includes(text) || m.title.toLowerCase().includes(text))) return true;
  if ((row.epics ?? []).some((e) => e.id.toLowerCase().includes(text) || (e.title?.toLowerCase().includes(text) ?? false))) return true;
  if ((row.beads ?? []).some((b) => b.id.toLowerCase().includes(text) || (b.title?.toLowerCase().includes(text) ?? false))) return true;
  if ((row.assignees ?? []).some((assignee) => assignee.toLowerCase().includes(text))) return true;
  return false;
}

export function filterCases(cases: readonly CaseRow[], filters: CaseFilters): CaseRow[] {
  const text = filters.q.trim().toLowerCase();
  return cases.filter((row) => {
    const milestones = row.milestones ?? [];
    const assignees = row.assignees ?? [];
    const matchesMilestone =
      filters.milestone === null
        ? true
        : filters.milestone === NO_MILESTONE
          ? milestones.length === 0
          : milestones.some((m) => m.id === filters.milestone);
    const matchesAssignee = filters.assignee === null || assignees.includes(filters.assignee);
    return (
      (filters.capability === null || row.capability === filters.capability) &&
      (filters.type === null || row.type === filters.type) &&
      (filters.result === null || matchesResult(row.effective_result, filters.result)) &&
      matchesMilestone &&
      matchesAssignee &&
      matchesQuery(row, text)
    );
  });
}
