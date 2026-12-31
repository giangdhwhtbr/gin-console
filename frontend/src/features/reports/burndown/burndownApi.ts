import { apiFetch } from "@/app/session";
import { field, isFiniteNumber, isString } from "@/lib/guards";
import { failure } from "../api";
import type { MilestoneStatus } from "../teamApi";

export type BurndownDay = {
  day: string;
  scope_points: number;
  burned_points: number;
  remaining_points: number;
};

export type BurndownSummary = {
  scope_points: number;
  scope_at_start: number;
  burned_points: number;
  remaining_points: number;
  working_days: number;
  elapsed_days: number;
  days_left: number;
  burn_rate: number | null;
  needed_rate: number | null;
  forecast_finish: string | null;
  overflow_days: number;
};

export type BurndownMilestone = {
  id: string;
  title: string;
  status: MilestoneStatus;
  start: string;
  end: string;
  closed_on: string | null;
  scope_points: number;
  burned_points: number;
  remaining_points: number;
  unestimated_epics: number;
  projected_burn: number | null;
  projected_remaining_at_end: number | null;
};

export type BurndownReport = {
  generated_at: string;
  project: string;
  today: string;
  project_start: string | null;
  project_end: string | null;
  summary: BurndownSummary;
  series: BurndownDay[];
  milestones: BurndownMilestone[];
  undated_milestones: number;
  unestimated_epics: number;
  unassigned_points: number;
};

export type BurndownState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; report: BurndownReport };

const MILESTONE_STATUSES: ReadonlySet<unknown> = new Set<MilestoneStatus>(["active", "scheduled", "planned", "closed"]);

const isObject = (value: unknown): value is object => typeof value === "object" && value !== null;
const isNullOr = (test: (value: unknown) => boolean) => (value: unknown) => value === null || test(value);
const isMilestoneStatus = (value: unknown): boolean => MILESTONE_STATUSES.has(value);
const rowOf = (value: unknown, checks: Readonly<Record<string, (value: unknown) => boolean>>): boolean =>
  isObject(value) && Object.entries(checks).every(([key, test]) => test(field(value, key)));
const rowsOf = (value: unknown, checks: Readonly<Record<string, (value: unknown) => boolean>>): boolean =>
  Array.isArray(value) && value.every((row) => rowOf(row, checks));

export function isBurndownReport(value: unknown): value is BurndownReport {
  return rowOf(value, {
    generated_at: isString,
    project: isString,
    today: isString,
    project_start: isNullOr(isString),
    project_end: isNullOr(isString),
    summary: (summary) =>
      rowOf(summary, {
        scope_points: isFiniteNumber,
        scope_at_start: isFiniteNumber,
        burned_points: isFiniteNumber,
        remaining_points: isFiniteNumber,
        working_days: isFiniteNumber,
        elapsed_days: isFiniteNumber,
        days_left: isFiniteNumber,
        burn_rate: isNullOr(isFiniteNumber),
        needed_rate: isNullOr(isFiniteNumber),
        forecast_finish: isNullOr(isString),
        overflow_days: isFiniteNumber,
      }),
    series: (series) =>
      rowsOf(series, {
        day: isString,
        scope_points: isFiniteNumber,
        burned_points: isFiniteNumber,
        remaining_points: isFiniteNumber,
      }),
    milestones: (milestones) =>
      rowsOf(milestones, {
        id: isString,
        title: isString,
        status: isMilestoneStatus,
        start: isString,
        end: isString,
        closed_on: isNullOr(isString),
        scope_points: isFiniteNumber,
        burned_points: isFiniteNumber,
        remaining_points: isFiniteNumber,
        unestimated_epics: isFiniteNumber,
        projected_burn: isNullOr(isFiniteNumber),
        projected_remaining_at_end: isNullOr(isFiniteNumber),
      }),
    undated_milestones: isFiniteNumber,
    unestimated_epics: isFiniteNumber,
    unassigned_points: isFiniteNumber,
  });
}

/** REQ-REPORTS-045: fetches the overall project burndown report. */
export async function fetchBurndown(project: string, signal?: AbortSignal): Promise<BurndownReport> {
  const params = new URLSearchParams({ project });
  const url = `/api/reports/burndown?${params.toString()}`;
  const response = await (signal === undefined ? apiFetch(url) : apiFetch(url, { signal }));
  if (!response.ok) throw await failure(response);
  const body: unknown = await response.json();
  if (!isBurndownReport(body)) throw new Error("Could not load the burndown report (unexpected response)");
  return body;
}
