import type { CaseCounts, CaseDetail, CaseList, CaseRow, MilestoneCounts, Trends } from "./api";

export const jsonResponse = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export const caseRow = (fields: Partial<CaseRow> = {}): CaseRow => ({
  id: "TC-UI-001",
  title: "A case",
  capability: "ui",
  type: "e2e",
  priority: "medium",
  result: "passed",
  effective_result: "passed",
  reqs: ["REQ-UI-001"],
  bug: null,
  file: "qa/cases/ui/TC-UI-001.e2e.md",
  milestones: [],
  epics: [],
  beads: [],
  assignees: [],
  ...fields,
});

export const counts = (name: string, fields: Partial<CaseCounts> = {}): CaseCounts => ({ name, passed: 0, failed: 0, blocked: 0, not_run: 0, outdated: 0, other: 0, total: 0, ...fields });

export const milestoneCounts = (name: string, id: string | null, fields: Partial<CaseCounts> = {}): MilestoneCounts => ({ ...counts(name, fields), id });

export const caseList = (
  cases: CaseRow[],
  by_capability: CaseCounts[] = [],
  by_type: CaseCounts[] = [],
  by_milestone: MilestoneCounts[] = [],
  trace_unavailable = false,
): CaseList => ({ cases, counts: { by_capability, by_type, by_milestone }, trace_unavailable });

export const caseDetail = (fields: Partial<CaseDetail> = {}): CaseDetail => ({
  ...caseRow(),
  milestones: [],
  epics: [],
  beads: [],
  assignees: [],
  bug: null,
  preconditions: [],
  steps: [],
  expected: [],
  latest_run: null,
  latest_run_reason: "no_run",
  trace_unavailable: false,
  ...fields,
});

export const trends = (fields: Partial<Trends> = {}): Trends => ({
  days: ["2026-06-01", "2026-06-02", "2026-06-03"],
  tz: "UTC",
  summary: {
    total_runs: 9,
    passed: 7,
    failed: 2,
    pass_rate: 0.778,
    flaky_count: 1,
    still_failing_count: 2,
    median_fix_seconds: 6300,
    fixes: 2,
  },
  volume: [
    { date: "2026-06-01", passed: 2, failed: 0 },
    { date: "2026-06-02", passed: 2, failed: 1 },
    { date: "2026-06-03", passed: 3, failed: 1 },
  ],
  milestones: [],
  trace_unavailable: false,
  pass_rate: [
    {
      name: "beads",
      points: [
        { date: "2026-06-01", passed: 0, failed: 0, rate: null },
        { date: "2026-06-02", passed: 1, failed: 0, rate: 1 },
        { date: "2026-06-03", passed: 1, failed: 1, rate: 0.5 },
      ],
    },
    {
      name: "ui",
      points: [
        { date: "2026-06-01", passed: 2, failed: 0, rate: 1 },
        { date: "2026-06-02", passed: 1, failed: 1, rate: 0.5 },
        { date: "2026-06-03", passed: 2, failed: 0, rate: 1 },
      ],
    },
  ],
  flaky: [{ case: "TC-UI-001", capability: "ui", flips: 3, last_result: "passed", last_at: "2026-06-03T09:00:00Z" }],
  time_to_fix: {
    overall: { fixes: 2, median_seconds: 6300 },
    by_capability: [
      { name: "beads", fixes: 0, median_seconds: null },
      { name: "ui", fixes: 2, median_seconds: 6300 },
    ],
  },
  still_failing: [
    { case: "TC-BEADS-001", capability: "beads", failing_since: "2026-06-02T08:00:00Z", bug: "gin-console-3kd" },
    { case: "TC-BEADS-002", capability: "beads", failing_since: "2026-06-03T08:00:00Z", bug: null },
  ],
  problems: [],
  ...fields,
});
