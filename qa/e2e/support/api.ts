// Stubbed /api/* for gin-qa e2e specs (qa/guidelines.md: "specs stub the matching /api/* responses").
// The builders mirror frontend/src/features/{milestones,beads}/*Fixtures.ts so a spec only states
// the data its case is about. Shapes: frontend/src/features/{milestones,beads,projects}/api.ts.
import type { Page } from '@playwright/test';

export type Reply = { status?: number; body: unknown };
type Answer<T> = T | Reply | ((url: URL) => T | Reply);

export type MilestoneEntry = {
  id: string; title: string; status: string; start: string | null; end: string | null;
  kickoff: string | null; finish: string | null;
  epics: { total: number; closed: number }; warnings: number | null; error: string | null;
};
export type MilestoneList = {
  milestones: MilestoneEntry[]; unassigned_epics: number; today: string;
  days_per_point?: { value: number; measured_epics: number; assumed: boolean } | null;
  /** REQ-MILESTONE-UI-008: the project forecast with its chained milestones and epics; absent reads as null. */
  forecast?: Forecast | null;
  /** REQ-MILESTONE-UI-008: the closed epics of the project; null when Beads could not be read. */
  closed_epics?: ClosedEpic[] | null;
};
export type ForecastEpic = {
  id: string; milestone: string | null; planned_start: string; planned_end: string;
  estimate_source: 'points' | 'days' | 'assumed' | null; title: string | null; status: string | null;
  lane: number | null; remaining_days: number | null; warnings: { code: string; days: number | null }[];
};
export type ForecastMilestone = { id: string; start: string | null; finish: string | null; overflow_days: number };
export type Forecast = {
  deadline: string | null; lanes: number; start: string; finish: string | null; overflow_days: number;
  open_epics: number; unestimated: number; error: string | null; epics: ForecastEpic[]; milestones: ForecastMilestone[];
};
export type ClosedEpic = { id: string; title: string; milestone: string | null; start: string; end: string };
export type EpicPlan = {
  id: string; title: string; status: string; estimate_days: number | null;
  planned_start: string; planned_end: string; depends_on: string[];
  external_depends_on: { id: string; milestone: string | null }[];
  warnings: { code: string; days: number | null }[];
};
export type MilestoneDetail = {
  id: string; title: string; description: string; status: string; start: string; end: string;
  kickoff: string | null; schedule_start: string; preview: boolean; today: string;
  finish: string | null; overflow_days: number; epics: EpicPlan[];
};
export type MilestoneOption = {
  id: string; title: string; status: 'active' | 'scheduled' | 'planned' | 'closed';
  start: string | null; end: string | null;
};
export type MilestoneOptions = { milestones: MilestoneOption[]; current: string | null };
export type BeadSummary = {
  id: string; title: string; status: string; priority: number; issue_type: string; labels: string[];
  owner: string | null; assignee: string | null; parent: string | null;
  created_at: string; updated_at: string; dependency_count: number; dependent_count: number;
  comment_count: number; ready: boolean; blocked: boolean; created_by: string | null;
  blocked_by: string[]; closed_at: string | null; milestone: string | null;
  lane: string | null; track: { plan: string | null; number: number } | null;
  claim: { holder: string; expires_at: string } | null;
  waits_for: { plan: string; number: number; track_id: string | null; lane: string | null } | null;
  /** The images of the bead that exist on the console host (REQ-BEADS-001); absent counts as 0. */
  image_count?: number;
};

export type OverviewProject = {
  name: string; error: string | null; stale: boolean; milestone: { id: string; title: string } | null;
  blocked: { id: string; title: string; assignee: string | null; days: number; blocker: { id: string; title: string; person: string; blocked: boolean } | null }[];
  aging: { id: string; title: string; assignee: string | null; days: number }[];
  unassigned: { id: string; title: string; priority: number | null }[];
  in_progress: { id: string; title: string; assignee: string | null }[];
  epics: { id: string; title: string }[];
};
export type Overview = { generated_at: string; aging_days: number; projects: OverviewProject[] };
export type EpicWorkflowBody = {
  stage: string; gates: Record<string, string>; warnings: string[];
  review_waivers: { task_id: string; reason: string; actor: string }[];
};

/** A project of `GET /api/overview` with empty lists (REQ-OVERVIEW-001). */
export const overviewProject = (name: string, o: Partial<OverviewProject> = {}): OverviewProject => ({
  name, error: null, stale: false, milestone: null, blocked: [], aging: [], unassigned: [], in_progress: [], epics: [], ...o,
});

export const overview = (projects: OverviewProject[], o: Partial<Overview> = {}): Overview => ({
  generated_at: '2026-11-23T12:00:00Z', aging_days: 3, projects, ...o,
});

/** `GET /api/beads/{project}/{epic}/workflow`: the gates not stated are met. */
export const epicWorkflow = (gates: Record<string, string> = {}, review_waivers: EpicWorkflowBody['review_waivers'] = []): EpicWorkflowBody => ({
  stage: 'execute', gates: { requirement_confirmed: 'met', plan_approved: 'met', orchestration_ready: 'met', ...gates }, warnings: [], review_waivers,
});

export const entry = (id: string, o: Partial<MilestoneEntry> = {}): MilestoneEntry => ({
  id, title: `Title ${id}`, status: 'planned', start: '2026-11-02', end: '2026-12-18', kickoff: null,
  finish: '2026-12-22', epics: { total: 6, closed: 0 }, warnings: 0, error: null, ...o,
});

export const list = (milestones: MilestoneEntry[], o: Partial<MilestoneList> = {}): MilestoneList => ({
  milestones, unassigned_epics: 0, today: '2026-10-29', closed_epics: [], ...o,
});

export const forecast = (o: Partial<Forecast> = {}): Forecast => ({
  deadline: null, lanes: 1, start: '2026-11-02', finish: null, overflow_days: 0, open_epics: 0, unestimated: 0,
  error: null, epics: [], milestones: [], ...o,
});

export const forecastEpic = (id: string, o: Partial<ForecastEpic> = {}): ForecastEpic => ({
  id, milestone: null, planned_start: '2026-11-02', planned_end: '2026-11-04', estimate_source: 'points',
  title: `Title ${id}`, status: 'open', lane: 1, remaining_days: 3, warnings: [], ...o,
});

export const forecastMilestone = (id: string, o: Partial<ForecastMilestone> = {}): ForecastMilestone => ({
  id, start: '2026-11-02', finish: '2026-11-04', overflow_days: 0, ...o,
});

export const closedEpic = (id: string, o: Partial<ClosedEpic> = {}): ClosedEpic => ({
  id, title: `Title ${id}`, milestone: null, start: '2026-10-12', end: '2026-10-28', ...o,
});

export const milestoneOption = (id: string, o: Partial<MilestoneOption> = {}): MilestoneOption => ({
  id, title: `Title ${id}`, status: 'planned', start: '2026-11-02', end: '2026-12-18', ...o,
});

export const epicPlan = (id: string, o: Partial<EpicPlan> = {}): EpicPlan => ({
  id, title: `Title ${id}`, status: 'open', estimate_days: 3, planned_start: '2026-11-02',
  planned_end: '2026-11-04', depends_on: [], external_depends_on: [], warnings: [], ...o,
});

export const detail = (epics: EpicPlan[], o: Partial<MilestoneDetail> = {}): MilestoneDetail => ({
  id: 'M1', title: 'Beta readiness', description: '', status: 'planned', start: '2026-11-02',
  end: '2026-11-13', kickoff: null, schedule_start: '2026-11-02', preview: false, today: '2026-10-29',
  finish: '2026-11-04', overflow_days: 0, epics, ...o,
});

export const bead = (id: string, o: Partial<BeadSummary> = {}): BeadSummary => ({
  id, title: `Title ${id}`, status: 'open', priority: 2, issue_type: 'task', labels: [], owner: null,
  assignee: null, parent: null, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-10T00:00:00Z',
  dependency_count: 0, dependent_count: 0, comment_count: 0, ready: false, blocked: false,
  created_by: null, blocked_by: [], closed_at: null, milestone: null,
  lane: null, track: null, claim: null, waits_for: null,
  child_counts: { total: 0, closed: 0, prep_total: 0, prep_closed: 0 }, ...o,
});

const isPrep = (b: BeadSummary) => b.labels.includes('prep') && !b.labels.some((l) => l.startsWith('track:') || l.startsWith('req:'));

/**
 * Fills `child_counts` of each bead from its direct children in `beads`, as the backend does (REQ-BEADS-022): a merge gate
 * (title `external: …`) is left out, prep tasks are counted apart. A bead whose counts a spec set (not all zero) keeps them.
 */
export const withCounts = (beads: BeadSummary[]): BeadSummary[] =>
  beads.map((b) => {
    const c = b.child_counts;
    if (c.total || c.closed || c.prep_total || c.prep_closed) return b;
    const kids = beads.filter((k) => k.parent === b.id && !k.title.startsWith('external: '));
    const prep = kids.filter(isPrep);
    const tracks = kids.filter((k) => !isPrep(k));
    const done = (l: BeadSummary[]) => l.filter((k) => k.status === 'closed').length;
    return { ...b, child_counts: { total: tracks.length, closed: done(tracks), prep_total: prep.length, prep_closed: done(prep) } };
  });

/** A 502 from the milestones API, as the backend sends it (REQ-MILESTONE-UI-008). */
export const failure = (error: string, cause: 'outdated' | 'tracking' | 'schema' | null = null): Reply => ({
  status: 502, body: { error, cause },
});

const isReply = (v: unknown): v is Reply =>
  typeof v === 'object' && v !== null && 'body' in v && Object.keys(v).every((k) => k === 'body' || k === 'status');

function resolve<T>(answer: Answer<T>, url: URL): Reply {
  const value = typeof answer === 'function' ? (answer as (u: URL) => T | Reply)(url) : answer;
  return isReply(value) ? value : { body: value };
}

export type Stub = {
  /** Every /api request the page made, in order. */
  calls: URL[];
};

/**
 * Routes /api/* for one page. `projects` lists the configured project names (default ["P"]).
 * `milestoneOptions` answers /api/beads/milestones; `milestones` answers GET /api/milestones?project=…; `milestone` answers GET /api/milestones/{project}/{id}
 * (a map by id, or a function of the URL, which carries `start`). `beads` answers GET /api/beads: an array
 * is filtered like the backend (closed beads only with `closed=1`); it defaults to [] so pages that also
 * load beads (Epics not in a milestone, Gantt children) do not show an error. Anything else answers 404.
 */
export async function stubApi(
  page: Page,
  opts: {
    projects?: string[];
    milestones?: Answer<MilestoneList>;
    milestone?: Record<string, MilestoneDetail> | ((url: URL) => MilestoneDetail | Reply);
    beads?: BeadSummary[] | ((url: URL) => BeadSummary[] | Reply);
    /** GET /api/beads/milestones?project=…: the milestone choices of the Beads page (default none, no current). */
    milestoneOptions?: Answer<MilestoneOptions>;
    /** GET /api/overview (REQ-OVERVIEW-001); without it the answer is 404. */
    overview?: Answer<Overview>;
    /** GET /api/reports/status?project=…&milestone=…: a body such as `statusBody` of support/reports.ts. */
    status?: Answer<unknown>;
    /** GET /api/beads/{project}/{epic}/workflow: the same answer for every epic, or a function of the URL. */
    workflow?: Answer<EpicWorkflowBody>;
  } = {},
): Promise<Stub> {
  const stub: Stub = { calls: [] };
  const projects = (opts.projects ?? ['P']).map((name) => ({
    name, path: `/home/gin/${name}`, exists: true, workflow: null, beads: null,
  }));
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    stub.calls.push(url);
    const parts = url.pathname.split('/').filter(Boolean).map(decodeURIComponent); // ["api", ...]
    let reply: Reply = { status: 404, body: { error: 'not stubbed' } };
    if (url.pathname === '/api/auth/me') reply = { body: { enabled: false, user: null } };
    else if (url.pathname === '/api/projects' || url.pathname === '/api/projects/beads') reply = { body: projects };
    else if (url.pathname === '/api/beads/milestones') {
      reply = resolve(opts.milestoneOptions ?? { milestones: [], current: null }, url);
    }
    else if (url.pathname === '/api/overview' && opts.overview !== undefined) reply = resolve(opts.overview, url);
    else if (url.pathname === '/api/reports/status' && opts.status !== undefined) reply = resolve(opts.status, url);
    else if (parts[1] === 'beads' && parts.length === 5 && parts[4] === 'workflow' && opts.workflow !== undefined) reply = resolve(opts.workflow, url);
    else if (url.pathname === '/api/milestones' && opts.milestones !== undefined) reply = resolve(opts.milestones, url);
    else if (parts[1] === 'milestones' && parts.length === 4 && opts.milestone !== undefined) {
      const m = opts.milestone;
      if (typeof m === 'function') reply = resolve(m, url);
      else if (m[parts[3]] !== undefined) reply = { body: m[parts[3]] };
    } else if (url.pathname === '/api/beads') {
      const all = opts.beads ?? [];
      const b = typeof all === 'function' ? all : withCounts(all);
      reply = typeof b === 'function'
        ? resolve(b, url)
        : { body: url.searchParams.get('closed') === '1' ? b : b.filter((x) => x.status !== 'closed') };
    }
    await route.fulfill({ status: reply.status ?? 200, json: reply.body });
  });
  return stub;
}

export type Related = { id: string; title: string; status: string; type: 'blocks' | 'parent-child' | 'discovered-from' };

/** The bead as `GET /api/beads/{project}/{id}` answers it; `dependencies` and the other fields of the detail are overridable. */
export const beadDetail = (b: BeadSummary, o: { dependencies?: Related[]; dependents?: Related[]; children?: Related[] } = {}) => ({
  ...b, kind: null, capabilities: [], complexity: null, estimate_minutes: null, description: 'A description',
  design: null, notes: null, acceptance_criteria: null, close_reason: null,
  dependencies: [], dependents: [], children: [], bugs: [], ...o,
});

/** Bead pages of one project: answers `/api/beads/{project}/{id}` and its comments for each of `details` (a bead or its `beadDetail`). */
export async function stubBeadDetails(page: Page, project: string, details: ReturnType<typeof beadDetail>[]): Promise<void> {
  await page.route(/\/api\/beads\/[^/?]+\/[^/?]+(\/comments)?(\?.*)?$/, async (route) => {
    const parts = new URL(route.request().url()).pathname.split('/').filter(Boolean).map(decodeURIComponent);
    if (parts[parts.length - 1] === 'comments') return route.fulfill({ json: [] });
    const found = parts[2] === project ? details.find((d) => d.id === parts[3]) : undefined;
    return route.fulfill(found ? { json: found } : { status: 404, json: { error: 'not found' } });
  });
}
