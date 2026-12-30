import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/app/session";
import { field, isFiniteNumber, isString, isStringOrNull } from "@/lib/guards";

export type QaCause = "missing" | "outdated";
export type CaseMilestone = { id: string; title: string };
export type CaseEpic = { id: string; title: string | null; status: string | null; assignee: string | null };
export type CaseBead = { id: string; title: string | null; status: string | null; issue_type: string | null; assignee: string | null };
export type CaseRow = {
  id: string;
  title: string;
  capability: string;
  type: string;
  priority: string;
  result: string;
  effective_result: string;
  reqs: string[];
  bug: string | null;
  file: string;
  milestones?: CaseMilestone[];
  epics?: CaseEpic[];
  beads?: CaseBead[];
  assignees?: string[];
};
export type CaseCounts = { name: string; passed: number; failed: number; blocked: number; not_run: number; outdated: number; other: number; total: number };
export type MilestoneCounts = CaseCounts & { id: string | null };
export type CaseList = {
  cases: CaseRow[];
  counts: { by_capability: CaseCounts[]; by_type: CaseCounts[]; by_milestone: MilestoneCounts[] };
  trace_unavailable: boolean;
};
export type CaseBug = { id: string; title: string | null; status: string | null; priority: number | null };
export type RunStep = { n: number; title: string; status: string; error: string | null; screenshot: boolean };
export type LatestRun = { folder: string; status: string | null; started: string | null; finished: string | null; error: string | null; steps: RunStep[] };
export type RunReason = "no_run" | "not_on_host" | "invalid";
export type CaseDetail = Omit<CaseRow, "bug" | "milestones" | "epics" | "beads" | "assignees"> & {
  milestones: CaseMilestone[];
  epics: CaseEpic[];
  beads: CaseBead[];
  assignees: string[];
  preconditions: unknown[];
  steps: unknown[];
  expected: unknown[];
  bug: CaseBug | null;
  latest_run: LatestRun | null;
  latest_run_reason: RunReason | null;
  trace_unavailable: boolean;
};

export type ItemState = "pass" | "fail" | "unknown";
export type ReadinessItem = {
  key: "cases" | "results" | "bugs" | "gates";
  title: string;
  state: ItemState;
  note: string | null;
  error: string | null;
  requirements: { id: string; title: string; capability: string }[];
  cases: { id: string; title: string; effective_result: string; bug: string | null }[];
  bugs: { id: string; title: string; priority: number; epic: { id: string; title: string } | null }[];
  epics: { id: string; title: string; gate: string }[];
};
export type Readiness = {
  milestone: { id: string; title: string };
  epics: { id: string; title: string; status: string }[];
  generated_at: string;
  verdict: "ready" | "not_ready" | "unknown";
  items: ReadinessItem[];
};

export type PassRatePoint = { date: string; passed: number; failed: number; rate: number | null };
export type PassRateRow = { name: string; points: PassRatePoint[] };
export type FlakyCase = { case: string; capability: string; flips: number; last_result: string; last_at: string };
export type FixStats = { fixes: number; median_seconds: number | null };
export type StillFailing = { case: string; capability: string; failing_since: string; bug: string | null };
export type VolumePoint = { date: string; passed: number; failed: number };
export type TrendsSummary = {
  total_runs: number;
  passed: number;
  failed: number;
  pass_rate: number | null;
  flaky_count: number;
  still_failing_count: number;
  median_fix_seconds: number | null;
  fixes: number;
};
export type Trends = {
  days: string[];
  tz: string;
  summary: TrendsSummary;
  volume: VolumePoint[];
  milestones: CaseMilestone[];
  trace_unavailable: boolean;
  pass_rate: PassRateRow[];
  flaky: FlakyCase[];
  time_to_fix: { overall: FixStats; by_capability: (FixStats & { name: string })[] };
  still_failing: StillFailing[];
  problems: string[];
};
export const TREND_WINDOWS = [7, 30, 90] as const;
export type TrendWindow = (typeof TREND_WINDOWS)[number];

/** The results a count can be filtered on; `not_run` is the URL value of "not run". */
export const RESULT_KEYS = ["passed", "failed", "blocked", "not_run", "outdated", "other"] as const;
export type ResultKey = (typeof RESULT_KEYS)[number];

export class QaFailure extends Error {
  readonly status: number;
  readonly cause: QaCause | null;
  constructor(message: string, status: number, cause: QaCause | null = null) {
    super(message);
    this.status = status;
    this.cause = cause;
  }
}

const isObject = (value: unknown): value is object => typeof value === "object" && value !== null;
const isNum = (value: unknown): value is number => isFiniteNumber(value);
const every = (value: unknown, check: (item: unknown) => boolean) => Array.isArray(value) && value.every(check);
const has = (value: object, keys: readonly string[], check: (item: unknown) => boolean) => keys.every((key) => check(field(value, key)));

function parseArray<T>(value: unknown, parseItem: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) return null;
  const out: T[] = [];
  for (const item of value) {
    const parsed = parseItem(item);
    if (parsed === null) return null;
    out.push(parsed);
  }
  return out;
}

function parseOptionalArray<T>(value: unknown, parseItem: (item: unknown) => T | null): T[] | null {
  return value === undefined ? [] : parseArray(value, parseItem);
}

const parseString = (value: unknown): string | null => (typeof value === "string" ? value : null);
const parseStringOrNullField = (value: object, key: string): { ok: true; value: string | null } | { ok: false } => {
  const raw = field(value, key);
  if (raw === undefined || raw === null) return { ok: true, value: null };
  return typeof raw === "string" ? { ok: true, value: raw } : { ok: false };
};
const parseOptionalBool = (value: unknown): boolean | null => (value === undefined ? false : typeof value === "boolean" ? value : null);

function parseCaseMilestone(value: unknown): CaseMilestone | null {
  if (!isObject(value)) return null;
  const id = field(value, "id");
  const title = field(value, "title");
  return typeof id === "string" && typeof title === "string" ? { id, title } : null;
}

function parseCaseEpic(value: unknown): CaseEpic | null {
  if (!isObject(value)) return null;
  const id = field(value, "id");
  const title = parseStringOrNullField(value, "title");
  const status = parseStringOrNullField(value, "status");
  const assignee = parseStringOrNullField(value, "assignee");
  if (typeof id !== "string" || !title.ok || !status.ok || !assignee.ok) return null;
  return { id, title: title.value, status: status.value, assignee: assignee.value };
}

function parseCaseBead(value: unknown): CaseBead | null {
  if (!isObject(value)) return null;
  const id = field(value, "id");
  const title = parseStringOrNullField(value, "title");
  const status = parseStringOrNullField(value, "status");
  const issueType = parseStringOrNullField(value, "issue_type");
  const assignee = parseStringOrNullField(value, "assignee");
  if (typeof id !== "string" || !title.ok || !status.ok || !issueType.ok || !assignee.ok) return null;
  return { id, title: title.value, status: status.value, issue_type: issueType.value, assignee: assignee.value };
}

function parseTraceFields(value: object): { milestones: CaseMilestone[]; epics: CaseEpic[]; beads: CaseBead[]; assignees: string[] } | null {
  const milestones = parseOptionalArray(field(value, "milestones"), parseCaseMilestone);
  const epics = parseOptionalArray(field(value, "epics"), parseCaseEpic);
  const beads = parseOptionalArray(field(value, "beads"), parseCaseBead);
  const assignees = parseOptionalArray(field(value, "assignees"), parseString);
  if (milestones === null || epics === null || beads === null || assignees === null) return null;
  return { milestones, epics, beads, assignees };
}

function parseCaseRow(value: unknown): CaseRow | null {
  if (!isObject(value)) return null;
  const id = field(value, "id");
  const title = field(value, "title");
  const capability = field(value, "capability");
  const type = field(value, "type");
  const priority = field(value, "priority");
  const result = field(value, "result");
  const effective_result = field(value, "effective_result");
  const file = field(value, "file");
  const bug = field(value, "bug");
  const reqs = parseArray(field(value, "reqs"), parseString);
  const trace = parseTraceFields(value);
  if (
    typeof id !== "string" ||
    typeof title !== "string" ||
    typeof capability !== "string" ||
    typeof type !== "string" ||
    typeof priority !== "string" ||
    typeof result !== "string" ||
    typeof effective_result !== "string" ||
    typeof file !== "string" ||
    !isStringOrNull(bug) ||
    reqs === null ||
    trace === null
  ) {
    return null;
  }
  return { id, title, capability, type, priority, result, effective_result, reqs, bug, file, ...trace };
}

function parseCounts(value: unknown): CaseCounts | null {
  if (!isObject(value)) return null;
  const name = field(value, "name");
  const passed = field(value, "passed");
  const failed = field(value, "failed");
  const blocked = field(value, "blocked");
  const not_run = field(value, "not_run");
  const outdated = field(value, "outdated");
  const other = field(value, "other");
  const total = field(value, "total");
  if (
    typeof name !== "string" ||
    !isNum(passed) ||
    !isNum(failed) ||
    !isNum(blocked) ||
    !isNum(not_run) ||
    !isNum(outdated) ||
    !isNum(other) ||
    !isNum(total)
  ) {
    return null;
  }
  return { name, passed, failed, blocked, not_run, outdated, other, total };
}

function parseMilestoneCounts(value: unknown): MilestoneCounts | null {
  const base = parseCounts(value);
  if (base === null || !isObject(value)) return null;
  const id = field(value, "id");
  if (!isStringOrNull(id)) return null;
  return { ...base, id };
}

function parseCaseList(value: unknown): CaseList | null {
  if (!isObject(value)) return null;
  const cases = parseArray(field(value, "cases"), parseCaseRow);
  const counts = field(value, "counts");
  const traceUnavailable = parseOptionalBool(field(value, "trace_unavailable"));
  if (cases === null || !isObject(counts) || traceUnavailable === null) return null;
  const by_capability = parseArray(field(counts, "by_capability"), parseCounts);
  const by_type = parseArray(field(counts, "by_type"), parseCounts);
  const by_milestone = parseOptionalArray(field(counts, "by_milestone"), parseMilestoneCounts);
  if (by_capability === null || by_type === null || by_milestone === null) return null;
  return { cases, counts: { by_capability, by_type, by_milestone }, trace_unavailable: traceUnavailable };
}

function parseBug(value: unknown): CaseBug | null {
  if (!isObject(value)) return null;
  const id = field(value, "id");
  const title = field(value, "title");
  const status = field(value, "status");
  const priority = field(value, "priority");
  if (typeof id !== "string" || !isStringOrNull(title) || !isStringOrNull(status) || (priority !== null && !isNum(priority))) return null;
  return { id, title, status, priority };
}

function parseStep(value: unknown): RunStep | null {
  if (!isObject(value)) return null;
  const n = field(value, "n");
  const title = field(value, "title");
  const status = field(value, "status");
  const error = field(value, "error");
  const screenshot = field(value, "screenshot");
  if (!isNum(n) || typeof title !== "string" || typeof status !== "string" || !isStringOrNull(error) || typeof screenshot !== "boolean") return null;
  return { n, title, status, error, screenshot };
}

function parseRun(value: unknown): LatestRun | null {
  if (!isObject(value)) return null;
  const folder = field(value, "folder");
  const status = field(value, "status");
  const started = field(value, "started");
  const finished = field(value, "finished");
  const error = field(value, "error");
  const steps = parseArray(field(value, "steps"), parseStep);
  if (typeof folder !== "string" || !isStringOrNull(status) || !isStringOrNull(started) || !isStringOrNull(finished) || !isStringOrNull(error) || steps === null) return null;
  return { folder, status, started, finished, error, steps };
}

function parseCaseDetail(value: unknown): CaseDetail | null {
  if (!isObject(value)) return null;
  const id = field(value, "id");
  const title = field(value, "title");
  const capability = field(value, "capability");
  const type = field(value, "type");
  const priority = field(value, "priority");
  const result = field(value, "result");
  const effective_result = field(value, "effective_result");
  const file = field(value, "file");
  const reqs = parseArray(field(value, "reqs"), parseString);
  const preconditions = field(value, "preconditions");
  const steps = field(value, "steps");
  const expected = field(value, "expected");
  const rawBug = field(value, "bug");
  const bug = rawBug === null ? null : parseBug(rawBug);
  const rawRun = field(value, "latest_run");
  const latest_run = rawRun === null ? null : parseRun(rawRun);
  const reason = field(value, "latest_run_reason");
  const trace = parseTraceFields(value);
  const traceUnavailable = parseOptionalBool(field(value, "trace_unavailable"));
  if (
    typeof id !== "string" ||
    typeof title !== "string" ||
    typeof capability !== "string" ||
    typeof type !== "string" ||
    typeof priority !== "string" ||
    typeof result !== "string" ||
    typeof effective_result !== "string" ||
    typeof file !== "string" ||
    reqs === null ||
    !Array.isArray(preconditions) ||
    !Array.isArray(steps) ||
    !Array.isArray(expected) ||
    (rawBug !== null && bug === null) ||
    (rawRun !== null && latest_run === null) ||
    (reason !== null && reason !== "no_run" && reason !== "not_on_host" && reason !== "invalid") ||
    trace === null ||
    traceUnavailable === null
  ) {
    return null;
  }
  return {
    id,
    title,
    capability,
    type,
    priority,
    result,
    effective_result,
    reqs,
    file,
    ...trace,
    preconditions,
    steps,
    expected,
    bug,
    latest_run,
    latest_run_reason: reason,
    trace_unavailable: traceUnavailable,
  };
}

const isTitled = (value: unknown) => isObject(value) && has(value, ["id", "title"], isString);
const isReadinessItem = (value: unknown) => {
  if (!isObject(value)) return false;
  const key = field(value, "key");
  const state = field(value, "state");
  return (
    (key === "cases" || key === "results" || key === "bugs" || key === "gates") &&
    (state === "pass" || state === "fail" || state === "unknown") &&
    isString(field(value, "title")) &&
    has(value, ["note", "error"], isStringOrNull) &&
    every(field(value, "requirements"), (r) => isObject(r) && has(r, ["id", "title", "capability"], isString)) &&
    every(field(value, "cases"), (c) => isObject(c) && has(c, ["id", "title", "effective_result"], isString) && isStringOrNull(field(c, "bug"))) &&
    every(field(value, "bugs"), (b) => isObject(b) && has(b, ["id", "title"], isString) && isNum(field(b, "priority")) && (field(b, "epic") === null || isTitled(field(b, "epic")))) &&
    every(field(value, "epics"), (e) => isObject(e) && has(e, ["id", "title", "gate"], isString))
  );
};
const isReadiness = (value: unknown): value is Readiness => {
  if (!isObject(value)) return false;
  const verdict = field(value, "verdict");
  return (
    isTitled(field(value, "milestone")) &&
    every(field(value, "epics"), (e) => isObject(e) && has(e, ["id", "title", "status"], isString)) &&
    isString(field(value, "generated_at")) &&
    (verdict === "ready" || verdict === "not_ready" || verdict === "unknown") &&
    every(field(value, "items"), isReadinessItem)
  );
};
const parseReadiness = (value: unknown): Readiness | null => (isReadiness(value) ? value : null);

function parseFixStats(value: unknown): FixStats | null {
  if (!isObject(value)) return null;
  const fixes = field(value, "fixes");
  const median_seconds = field(value, "median_seconds");
  if (!isNum(fixes) || (median_seconds !== null && !isNum(median_seconds))) return null;
  return { fixes, median_seconds };
}

function parsePassRatePoint(value: unknown): PassRatePoint | null {
  if (!isObject(value)) return null;
  const date = field(value, "date");
  const passed = field(value, "passed");
  const failed = field(value, "failed");
  const rate = field(value, "rate");
  if (typeof date !== "string" || !isNum(passed) || !isNum(failed) || (rate !== null && !isNum(rate))) return null;
  return { date, passed, failed, rate };
}

function parsePassRateRow(value: unknown): PassRateRow | null {
  if (!isObject(value)) return null;
  const name = field(value, "name");
  const points = parseArray(field(value, "points"), parsePassRatePoint);
  return typeof name === "string" && points !== null ? { name, points } : null;
}

function parseFlakyCase(value: unknown): FlakyCase | null {
  if (!isObject(value)) return null;
  const caseId = field(value, "case");
  const capability = field(value, "capability");
  const flips = field(value, "flips");
  const last_result = field(value, "last_result");
  const last_at = field(value, "last_at");
  if (typeof caseId !== "string" || typeof capability !== "string" || !isNum(flips) || typeof last_result !== "string" || typeof last_at !== "string") return null;
  return { case: caseId, capability, flips, last_result, last_at };
}

function parseCapabilityFix(value: unknown): (FixStats & { name: string }) | null {
  const stats = parseFixStats(value);
  if (stats === null || !isObject(value)) return null;
  const name = field(value, "name");
  return typeof name === "string" ? { ...stats, name } : null;
}

function parseStillFailing(value: unknown): StillFailing | null {
  if (!isObject(value)) return null;
  const caseId = field(value, "case");
  const capability = field(value, "capability");
  const failing_since = field(value, "failing_since");
  const bug = field(value, "bug");
  if (typeof caseId !== "string" || typeof capability !== "string" || typeof failing_since !== "string" || !isStringOrNull(bug)) return null;
  return { case: caseId, capability, failing_since, bug };
}

function parseVolumePoint(value: unknown): VolumePoint | null {
  if (!isObject(value)) return null;
  const date = field(value, "date");
  const passed = field(value, "passed");
  const failed = field(value, "failed");
  return typeof date === "string" && isNum(passed) && isNum(failed) ? { date, passed, failed } : null;
}

function parseTrendsSummary(value: unknown): TrendsSummary | null {
  if (!isObject(value)) return null;
  const total_runs = field(value, "total_runs");
  const passed = field(value, "passed");
  const failed = field(value, "failed");
  const pass_rate = field(value, "pass_rate");
  const flaky_count = field(value, "flaky_count");
  const still_failing_count = field(value, "still_failing_count");
  const median_fix_seconds = field(value, "median_fix_seconds");
  const fixes = field(value, "fixes");
  if (
    !isNum(total_runs) ||
    !isNum(passed) ||
    !isNum(failed) ||
    (pass_rate !== null && !isNum(pass_rate)) ||
    !isNum(flaky_count) ||
    !isNum(still_failing_count) ||
    (median_fix_seconds !== null && !isNum(median_fix_seconds)) ||
    !isNum(fixes)
  ) {
    return null;
  }
  return { total_runs, passed, failed, pass_rate, flaky_count, still_failing_count, median_fix_seconds, fixes };
}

function deriveVolume(days: readonly string[], passRate: readonly PassRateRow[]): VolumePoint[] {
  const byDay = new Map<string, { passed: number; failed: number }>();
  for (const day of days) byDay.set(day, { passed: 0, failed: 0 });
  for (const row of passRate) {
    for (const pt of row.points) {
      const slot = byDay.get(pt.date);
      if (slot !== undefined) {
        slot.passed += pt.passed;
        slot.failed += pt.failed;
      }
    }
  }
  return days.map((date) => {
    const slot = byDay.get(date);
    return { date, passed: slot?.passed ?? 0, failed: slot?.failed ?? 0 };
  });
}

function parseTrends(value: unknown): Trends | null {
  if (!isObject(value)) return null;
  const days = parseArray(field(value, "days"), parseString);
  const tz = field(value, "tz");
  const pass_rate = parseArray(field(value, "pass_rate"), parsePassRateRow);
  const flaky = parseArray(field(value, "flaky"), parseFlakyCase);
  const fix = field(value, "time_to_fix");
  const overall = isObject(fix) ? parseFixStats(field(fix, "overall")) : null;
  const by_capability = isObject(fix) ? parseArray(field(fix, "by_capability"), parseCapabilityFix) : null;
  const still_failing = parseArray(field(value, "still_failing"), parseStillFailing);
  const problems = parseArray(field(value, "problems"), parseString);
  const milestones = parseOptionalArray(field(value, "milestones"), parseCaseMilestone);
  const traceUnavailable = parseOptionalBool(field(value, "trace_unavailable"));
  const rawVolume = field(value, "volume");
  const parsedVolume = rawVolume === undefined ? null : parseArray(rawVolume, parseVolumePoint);
  const rawSummary = field(value, "summary");
  const parsedSummary = rawSummary === undefined ? null : parseTrendsSummary(rawSummary);
  if (
    days === null ||
    typeof tz !== "string" ||
    pass_rate === null ||
    flaky === null ||
    overall === null ||
    by_capability === null ||
    still_failing === null ||
    problems === null ||
    milestones === null ||
    traceUnavailable === null ||
    (rawVolume !== undefined && parsedVolume === null) ||
    (rawSummary !== undefined && parsedSummary === null)
  ) {
    return null;
  }
  const volume = parsedVolume ?? deriveVolume(days, pass_rate);
  const passedTotal = volume.reduce((sum, pt) => sum + pt.passed, 0);
  const failedTotal = volume.reduce((sum, pt) => sum + pt.failed, 0);
  const totalRuns = passedTotal + failedTotal;
  const summary: TrendsSummary = parsedSummary ?? {
    total_runs: totalRuns,
    passed: passedTotal,
    failed: failedTotal,
    pass_rate: totalRuns > 0 ? Math.round((passedTotal / totalRuns) * 1000) / 1000 : null,
    flaky_count: flaky.length,
    still_failing_count: still_failing.length,
    median_fix_seconds: overall.median_seconds,
    fixes: overall.fixes,
  };
  return {
    days,
    tz,
    summary,
    volume,
    milestones,
    trace_unavailable: traceUnavailable,
    pass_rate,
    flaky,
    time_to_fix: { overall, by_capability },
    still_failing,
    problems,
  };
}

async function get<T>(path: string, parse: (value: unknown) => T | null): Promise<T> {
  const response = await apiFetch(path);
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = isObject(body) ? field(body, "error") : null;
    const cause = isObject(body) ? field(body, "cause") : null;
    throw new QaFailure(typeof error === "string" ? error : `The server answered ${response.status}`, response.status, cause === "missing" || cause === "outdated" ? cause : null);
  }
  const parsed = parse(body);
  if (parsed === null) throw new QaFailure("unexpected response", response.status);
  return parsed;
}

const enc = encodeURIComponent;
export const fetchCases = (project: string) => get(`/api/qa/cases?project=${enc(project)}`, parseCaseList);
export const fetchCase = (project: string, id: string) => get(`/api/qa/cases/${enc(project)}/${enc(id)}`, parseCaseDetail);
export const fetchReadiness = (project: string, milestone: string) => get(`/api/qa/readiness/${enc(project)}/${enc(milestone)}`, parseReadiness);
export const fetchTrends = (project: string, days: TrendWindow, tz: string, capability: string | null, milestone?: string | null) =>
  get(
    `/api/qa/trends/${enc(project)}?${new URLSearchParams({
      days: String(days),
      tz,
      ...(capability ? { capability } : {}),
      ...(milestone ? { milestone } : {}),
    }).toString()}`,
    parseTrends,
  );
export const browserZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
export const screenshotUrl = (project: string, id: string, n: number): string => `/api/qa/cases/${enc(project)}/${enc(id)}/run/steps/${n}/screenshot`;
export const testsHref = (project: string, extra: Readonly<Record<string, string>> = {}): string => `/tests?${new URLSearchParams({ project, ...extra }).toString()}`;
export const caseHref = (project: string, id: string): string => `/tests/${enc(project)}/${enc(id)}`;

export type Fetched<T> = { status: "loading" } | { status: "error"; failure: QaFailure } | { status: "ok"; data: T };
const asFailure = (error: unknown) => (error instanceof QaFailure ? error : new QaFailure(error instanceof Error ? error.message : String(error), 0));

/** Load once per `fetcher` (memoised by the caller); an answer of an older fetcher is dropped. */
export function useFetched<T>(fetcher: () => Promise<T>): { state: Fetched<T>; retry: () => void } {
  const [held, setHeld] = useState<{ of: () => Promise<T>; state: Fetched<T> } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void fetcher().then(
      (data) => live && setHeld({ of: fetcher, state: { status: "ok", data } }),
      (error: unknown) => live && setHeld({ of: fetcher, state: { status: "error", failure: asFailure(error) } }),
    );
    return () => {
      live = false;
    };
  }, [fetcher, attempt]);
  const retry = useCallback(() => {
    setHeld(null);
    setAttempt((n) => n + 1);
  }, []);
  return { state: held !== null && held.of === fetcher ? held.state : { status: "loading" }, retry };
}
