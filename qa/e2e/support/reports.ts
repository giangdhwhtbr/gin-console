// Stubbed report APIs for the specs of the Reports page (REQ-UI-088, 095, 129, REQ-REPORTS-020..034, 039..044).
import type { Page } from '@playwright/test';
import { stubApi, type MilestoneList } from './api';

export type ReportOptions = {
  milestone?: string | null;
  closed?: number; reworkRate?: number | null;
  members?: { member: string; closed: number; reopens: number; bugs: number; rework_rate: number | null }[];
  epics?: { project: string; id: string; title: string; closed: number; reopens: number; bugs: number; rework_rate: number | null }[];
};

export type TeamOptions = {
  closed?: number; scope?: number; pace?: number; paceNeeded?: number | null;
  milestone?: string | null; periodDays?: number | null;
  pointsDelivered?: number; accuracy?: number | null;
  trend?: { id: string; title: string; start: string; end: string; closed: number; points_delivered: number; on_time: number | null; rework_rate: number | null; accuracy: number | null }[];
  unassigned?: { closed: number; total: number };
};

export type StatusOptions = {
  today?: string;
  milestones?: { id: string; title: string; status: 'active' | 'scheduled' | 'planned' | 'closed'; start: string; end: string; closed_on: string | null }[];
  undated?: number;
  milestone?: string | null;
  days?: number | null;
  period?: { kickoff: string | null; working_days: number; elapsed: number; days_left: number } | null;
  kpis?: Partial<{
    beads: { done: number | null; scope: number | null; done_week_ago: number | null; scope_week_ago: number | null };
    points: { done: number | null; scope: number | null; at_kickoff: number | null; done_week_ago: number | null };
    pace: { pace: number | null; pace_needed: number | null; pace_week_ago: number | null };
    blocked: { count: number; oldest_days: number | null };
    rework: { rate: number | null; rate_week_ago: number | null };
  }>;
  burnup?: { day: string; scope_points: number; done_points: number }[];
  changes?: {
    scope_from: number | null;
    scope_to: number | null;
    items: {
      day: string;
      kind: 'epic_added' | 'epic_removed' | 'estimated' | 're_estimated' | 'bug_added';
      id: string;
      title: string;
      points: number | null;
      from: number | null;
      to: number | null;
      epic: { id: string; title: string } | null;
      person: string | null;
    }[];
  };
  risks?: {
    blocked: { id: string; title: string; days: number; blocker: { id: string; title: string; person: string; blocked: boolean } | null }[];
    blocked_more: number;
    unestimated: { id: string; title: string }[];
  };
  epics?: {
    id: string;
    title: string;
    status: string;
    points: number | null;
    person: string;
    closed_on: string | null;
    child_counts: { total: number; closed: number; in_progress: number; blocked: number; ready: number; deferred: number; prep_total: number; prep_closed: number };
  }[];
};

const defaultMilestones = [{ id: 'm2', title: 'Second', status: 'active' as const, start: '2026-11-02', end: '2026-11-27', closed_on: null }];

const figures = {
  scope: 4, closed: 1, in_progress: 1, open: 2, blocked: 0, unclaimed: 0, done: 0.25, throughput: 1,
  cycle_median: 1.5, oldest_in_progress: 4, on_time: 1, rework_rate: 0, reopens: 0, bugs: 0,
  points_delivered: 0, accuracy: null as number | null,
};

/** `GET /api/reports?project=…`, with the totals and Rework rows a case states. */
export const reportBody = (project: string, days: number | null = 30, o: ReportOptions = {}) => ({
  generated_at: '2026-11-12T10:00:00Z', project,
  days: o.milestone ? null : days,
  milestone: o.milestone ?? null,
  totals: { closed: o.closed ?? 0, rework_rate: o.reworkRate ?? null },
  delivery: { weeks: [], by_type: [], by_member: [], overall: { key: 'all', cycle: null, lead: null }, estimates: [] },
  quality: { members: o.members ?? [], epics: o.epics ?? [] },
});

/** `GET /api/reports/team?project=…`: an open milestone with `closed` of `scope` beads closed. */
export const teamBody = (project: string, o: TeamOptions = {}) => {
  const periodDays = o.periodDays ?? null;
  const milestone = periodDays !== null ? null : (o.milestone !== undefined ? o.milestone : 'm2');
  return {
    generated_at: '2026-11-12T10:00:00Z', project, today: '2026-11-12',
    milestones: defaultMilestones,
    undated: 0, milestone, period_days: periodDays,
    team: {
      ...figures,
      scope: o.scope ?? 4,
      closed: o.closed ?? 1,
      points_delivered: o.pointsDelivered ?? 0,
      accuracy: o.accuracy ?? null,
      working_days: periodDays !== null ? null : 20,
      elapsed: periodDays !== null ? null : 9,
      days_left: periodDays !== null ? null : 11,
      pace: o.pace ?? 3.6,
      pace_needed: periodDays !== null ? null : (o.paceNeeded !== undefined ? o.paceNeeded : 3.4),
      late_open: 0,
    },
    members: [], days: [], beads: [],
    trend: o.trend ?? [],
    unassigned: o.unassigned ?? { closed: 0, total: o.closed ?? 1 },
  };
};

/** `GET /api/reports/status?project=…`: an active milestone with default status KPIs and burn-up. */
export const statusBody = (project: string, o: StatusOptions = {}) => {
  const days = o.days ?? null;
  const milestone = days !== null ? null : (o.milestone !== undefined ? o.milestone : 'm2');
  const defaultKpis = days !== null
    ? {
        beads: { done: 5, scope: null, done_week_ago: null, scope_week_ago: null },
        points: { done: null, scope: null, at_kickoff: null, done_week_ago: null },
        pace: { pace: null, pace_needed: null, pace_week_ago: null },
        blocked: { count: 0, oldest_days: null },
        rework: { rate: 0, rate_week_ago: null },
      }
    : {
        beads: { done: 1, scope: 4, done_week_ago: 0, scope_week_ago: 4 },
        points: { done: 3, scope: 12, at_kickoff: 12, done_week_ago: 0 },
        pace: { pace: 3.6, pace_needed: 3.4, pace_week_ago: 3.0 },
        blocked: { count: 0, oldest_days: null },
        rework: { rate: 0, rate_week_ago: 0 },
      };
  return {
    generated_at: '2026-11-12T10:00:00Z',
    project,
    today: o.today ?? '2026-11-12',
    milestones: o.milestones ?? defaultMilestones,
    undated: o.undated ?? 0,
    milestone,
    days,
    period: o.period !== undefined
      ? o.period
      : (days !== null ? null : { kickoff: '2026-11-02', working_days: 20, elapsed: 9, days_left: 11 }),
    kpis: { ...defaultKpis, ...o.kpis },
    burnup: o.burnup ?? (days !== null ? [] : [
      { day: '2026-11-02', scope_points: 12, done_points: 0 },
      { day: '2026-11-12', scope_points: 12, done_points: 3 },
    ]),
    changes: o.changes ?? { scope_from: days !== null ? null : 12, scope_to: days !== null ? null : 12, items: [] },
    risks: o.risks ?? { blocked: [], blocked_more: 0, unestimated: [] },
    epics: o.epics ?? [],
  };
};

export type BugsBody = {
  generated_at: string; project: string; today: string; milestone: string | null; days: number | null;
  period: { start: string; end: string } | null;
  figures: {
    total: number; opened: number; closed: number; open_now: number;
    oldest_open_days: number | null; median_close_days: number | null;
  };
  weeks: { start: string; opened: number; closed: number }[];
  epics: { id: string | null; title: string | null; opened: number; closed: number; open_now: number }[];
  open: { id: string; title: string; priority: number | null; assignee: string | null; age_days: number; epic: { id: string; title: string } | null }[];
};

/** `GET /api/reports/bugs?project=…`: 14 bugs of `project`, 3 of them open, for the scope of `o` (default 30 days). */
export const bugsBody = (project: string, o: Partial<BugsBody> = {}): BugsBody => ({
  generated_at: '2026-11-25T12:00:00Z', project, today: '2026-11-25', milestone: null, days: 30,
  period: { start: '2026-10-27', end: '2026-11-25' },
  figures: { total: 14, opened: 13, closed: 11, open_now: 3, oldest_open_days: 43, median_close_days: 0.5 },
  weeks: [{ start: '2026-11-16', opened: 5, closed: 3 }, { start: '2026-11-23', opened: 0, closed: 0 }],
  epics: [
    { id: 'e-2', title: 'Checkout', opened: 5, closed: 4, open_now: 1 },
    { id: null, title: null, opened: 8, closed: 7, open_now: 2 },
  ],
  open: [
    { id: 'a-1', title: 'Crash on save', priority: 0, assignee: 'ann', age_days: 43, epic: { id: 'e-2', title: 'Checkout' } },
    { id: 'a-2', title: 'Wrong total', priority: null, assignee: null, age_days: 5, epic: null },
    { id: 'a-3', title: 'Typo', priority: 3, assignee: 'bao', age_days: 2, epic: { id: 'e-2', title: 'Checkout' } },
  ],
  ...o,
});

export type BurndownDayBody = {
  day: string;
  scope_points: number;
  burned_points: number;
  remaining_points: number;
};

export type BurndownSummaryBody = {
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

export type BurndownMilestoneBody = {
  id: string;
  title: string;
  status: 'active' | 'scheduled' | 'planned' | 'closed';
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

export type BurndownBody = {
  generated_at: string;
  project: string;
  today: string;
  project_start: string | null;
  project_end: string | null;
  summary: BurndownSummaryBody;
  series: BurndownDayBody[];
  milestones: BurndownMilestoneBody[];
  undated_milestones: number;
  unestimated_epics: number;
  unassigned_points: number;
};

export type BurndownOptions = Omit<Partial<BurndownBody>, 'summary'> & {
  summary?: Partial<BurndownSummaryBody>;
};

const defaultBurndownSummary: BurndownSummaryBody = {
  scope_points: 12,
  scope_at_start: 12,
  burned_points: 3,
  remaining_points: 9,
  working_days: 20,
  elapsed_days: 9,
  days_left: 11,
  burn_rate: 0.33,
  needed_rate: 0.82,
  forecast_finish: '2026-12-22',
  overflow_days: 17,
};

/** `GET /api/reports/burndown?project=…`: default multi-day burndown report for `project`. */
export const burndownBody = (project: string, o: BurndownOptions = {}): BurndownBody => {
  const { summary, ...rest } = o;
  return {
    generated_at: '2026-11-12T10:00:00Z',
    project,
    today: '2026-11-12',
    project_start: '2026-11-02',
    project_end: '2026-11-27',
    summary: { ...defaultBurndownSummary, ...summary },
    series: [
      { day: '2026-11-02', scope_points: 12, burned_points: 0, remaining_points: 12 },
      { day: '2026-11-12', scope_points: 12, burned_points: 3, remaining_points: 9 },
    ],
    milestones: [
      {
        id: 'm2',
        title: 'Second',
        status: 'active',
        start: '2026-11-02',
        end: '2026-11-27',
        closed_on: null,
        scope_points: 12,
        burned_points: 3,
        remaining_points: 9,
        unestimated_epics: 0,
        projected_burn: 3.6,
        projected_remaining_at_end: 5.4,
      },
    ],
    undated_milestones: 0,
    unestimated_epics: 0,
    unassigned_points: 0,
    ...rest,
  };
};

/** Stubs the projects and report endpoints (`/api/reports/status`, `/api/reports/team`, `/api/reports/bugs`, `/api/reports/burndown`, `/api/reports`). */
export async function stubReports(
  page: Page,
  opts: {
    projects?: string[];
    report?: ReportOptions;
    team?: TeamOptions;
    status?: StatusOptions;
    milestones?: MilestoneList;
    /** `GET /api/reports/bugs`: the fields a case states (the scope is echoed from the URL); default `bugsBody`. */
    bugs?: Partial<BugsBody>;
    /** `GET /api/reports/burndown`: the fields a case states; default `burndownBody`. */
    burndown?: BurndownOptions;
  } = {},
) {
  const stub = await stubApi(page, { projects: opts.projects ?? ['alpha'], milestones: opts.milestones });
  await page.route('**/api/reports/status**', (route) => {
    const url = new URL(route.request().url());
    stub.calls.push(url);
    const params = url.searchParams;
    const project = params.get('project') ?? '';
    const daysParam = params.get('days');
    const msParam = params.get('milestone');
    const scopeOpts: StatusOptions = daysParam !== null
      ? { days: Number(daysParam), milestone: null }
      : msParam !== null
        ? { milestone: msParam, days: null }
        : {};
    return route.fulfill({ json: statusBody(project, { ...scopeOpts, ...opts.status }) });
  });
  await page.route('**/api/reports/team**', (route) => {
    const url = new URL(route.request().url());
    stub.calls.push(url);
    const params = url.searchParams;
    const project = params.get('project') ?? '';
    const daysParam = params.get('days');
    const msParam = params.get('milestone');
    const scopeOpts: TeamOptions = daysParam !== null
      ? { periodDays: Number(daysParam), milestone: null }
      : msParam !== null
        ? { milestone: msParam, periodDays: null }
        : {};
    return route.fulfill({ json: teamBody(project, { ...scopeOpts, ...opts.team }) });
  });
  await page.route('**/api/reports/bugs**', (route) => {
    const url = new URL(route.request().url());
    stub.calls.push(url);
    const params = url.searchParams;
    const days = params.get('days');
    const milestone = params.get('milestone');
    const scope = days !== null ? { days: Number(days), milestone: null } : { days: null, milestone: milestone ?? 'm2' };
    return route.fulfill({ json: bugsBody(params.get('project') ?? '', { ...scope, ...opts.bugs }) });
  });
  await page.route('**/api/reports/burndown**', (route) => {
    const url = new URL(route.request().url());
    stub.calls.push(url);
    const project = url.searchParams.get('project') ?? '';
    return route.fulfill({ json: burndownBody(project, opts.burndown) });
  });
  await page.route(/\/api\/reports\?/, (route) => {
    const url = new URL(route.request().url());
    stub.calls.push(url);
    const params = url.searchParams;
    const ms = params.get('milestone');
    const days = params.get('days');
    return route.fulfill({
      json: reportBody(
        params.get('project') ?? '',
        days !== null ? Number(days) : (ms ? null : 30),
        { ...opts.report, milestone: ms ?? opts.report?.milestone ?? null },
      ),
    });
  });
  return stub;
}
