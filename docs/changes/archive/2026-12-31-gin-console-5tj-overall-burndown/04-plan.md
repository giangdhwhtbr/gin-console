# Plan: Overall project burndown report

- **Goal**: Add a project-wide `Burndown` tab (`/reports/burndown`) backed by `GET /api/reports/burndown?project=<name>` so managers can track points burned across all dated milestones up to today, inspect mid-project scope changes, and view a burn-rate forecast across upcoming milestones.
- **Architecture**: Strictly read-only additions inside `backend/src/gin_console/reports/` (`burndown.py`, `models.py`, `status.py`, `router.py`) and `frontend/src/features/reports/` (`burndown/*`, `sections.ts`, `headlines.ts`, `ReportsView.tsx`). Backend reads only the project's `bd export` snapshot via `SnapshotStore` (zero `gin`/`bd` subprocesses, 60s `KeyedCache` cleared on `POST /api/refresh`), reusing `list_milestones`, `Tree`, `milestone_on`, `points_on`, `first_day`, and track-level `done_share`. Frontend reuses `ChartBox`, `Hint`, `CopyCommand`, `Table`, and `Recharts` `ComposedChart` matching `Status` and `Velocity`.
- **Tech Stack**: Python 3.12, FastAPI, Pydantic v2, pytest, ruff, mypy (strict); React 19, TypeScript, Tailwind CSS 4, Recharts 3.10.1, Vitest + Testing Library, Playwright, ESLint.
- **Global Constraints**:
  - Read-only console: never mutate projects, specs, or Beads; never spawn `gin` or `bd` for `/api/reports/burndown`.
  - Track-level burned calculation MUST match `REQ-REPORTS-022` (closed epic = 1.0, open epic = closed tracks ÷ created tracks excluding prep tasks and merge gates), and historical membership/points MUST use `reports/history.py` (`REQ-REPORTS-021`).
  - Failed snapshot reads (`BeadsError`, `RecursionError`) MUST return `502` with `{"error": ...}` and MUST NOT be cached; invalid/unauthorized/`all` projects MUST return `404`.
  - Frontend MUST pass `frontend/src/app/style-guard.test.ts` (`REQ-UI-137` allowed type scale, `REQ-UI-139` zero `uppercase`, zero `·`, zero non-dotted `underline`) and have zero horizontal page scroll at `390px` viewport.
  - Zero `any`/`as`/`!` TypeScript escapes; runtime JSON guard in `burndownApi.ts` matching `bugsApi.ts`.
  - Scope picker (`REQ-REPORTS-033`) stays shared across all report sections; `Burndown` highlights the selected milestone on the chart and table without refetching.

## Objective
Deliver epic `gin-console-5tj` across four cleanly scoped tracks so managers can open `/reports/burndown`, read total scope/burned/remaining/burn rate/projected finish at a glance, inspect daily remaining points against ideal pace and linear burn-rate forecast across milestone boundaries, review per-milestone projections, and rely on full backend, frontend, and QA test-case coverage.

## Route Rubric
- Choose the weakest model that can do the work.
- Raise the model for broad context or design judgement.

| Kind of work | Model |
|---|---|
| Mechanical edits, documentation, boilerplate | weakest (`haiku`) |
| Bounded implementation with a clear spec, cross-module checks | middle (`sonnet`) |
| Cross-module change, security, migration, concurrency | strongest (`opus`) |

Unclear requirements never raise the model.

## Requirement Analysis
- **Problem statement**: Managers have a single-milestone burn-up on `/reports/status` and per-milestone velocity charts on `/reports/velocity`, but no overall burndown showing points burned across all project milestones up to today or forecasting remaining points across upcoming milestones.
- **Success criteria**:
  - `GET /api/reports/burndown?project=<name>` satisfies `REQ-REPORTS-045`..`047` with zero CLI spawns, 60s caching, `POST /api/refresh` invalidation, and `404`/`502` error handling.
  - `/reports/burndown` satisfies `REQ-REPORTS-048`..`050` with 5 responsive KPI figures, transparency notes, Recharts timeline chart (`Remaining`, `Ideal pace`, `Forecast`, `Today`, milestone `end` markers, overflow wash, scope-aware tooltip), `Milestones & forecast` table, and all empty/error/stale states.
  - `Burndown` appears after `Velocity` in Reports navigation and sidebar with its headline (`REQ-UI-088`, `REQ-UI-095`) and highlights the selected scope milestone (`REQ-REPORTS-033`).
  - `gin-qa cases check --change gin-console-5tj` reports zero missing or stale cases, and all backend (`ruff`, `mypy`, `pytest`) and frontend (`typecheck`, `lint`, `test --run`, `build`) + Playwright e2e checks pass.
- **Constraints**:
  - `GET /api/reports/burndown` takes only `project` and is fetched at most once per project and refresh by `ReportsView`.
  - Keep existing report tabs, URLs, and tests backwards compatible (`ReportsPage.test.tsx`, `App.test.tsx`, `Layout.test.tsx`, `qa/e2e/support/reports.ts`).
- **Non-goals**:
  - Interactive what-if burn-rate sliders, rolling-window selectors, or confidence cones.
  - Replacing `gin milestone list` schedule/Gantt forecasting.
  - Including unassigned epics or undated milestones in the burndown series itself (surfaced only as transparency notes).
  - Adding an "All milestones" option to the shared scope picker.

## Approach Options
### Option 1: Dedicated snapshot-backed `/api/reports/burndown` endpoint + `Burndown` tab
- **Summary**: Add `reports/burndown.py` reading the cached `bd export` snapshot to compute daily project scope/burned/remaining, burn rate, forecast finish, and per-milestone projections; add `frontend/src/features/reports/burndown/` and wire it into `ReportsView` as the 7th report section after `Velocity`.
- **Pros**: Single cached request (60s TTL, zero subprocesses), handles `milestone_moves` across milestones cleanly without double-counting, matches `status.py`/`bugs.py`/`ReportsView` architecture exactly.
- **Cons**: Adds one new backend endpoint, one new frontend subfolder, and updates existing report section order tests and QA cases.

### Option 2: Client-side aggregation of `/api/reports/status` per milestone
- **Summary**: Fetch `/api/reports/status` once per milestone in the browser and sum their burn-ups into a project burndown.
- **Pros**: No new backend endpoint.
- **Cons**: N+1 HTTP requests per page load, double-counts or drops epics moved between milestones on different dates, and puts business math in the frontend.

### Recommended Approach
- **Selected option**: Option 1
- **Rationale**: Matches confirmed `03-design.md`, avoids N+1 requests and cross-milestone double-counting, keeps all metric rules in strictly typed Python tested against snapshot fakes, and keeps `ReportsView` consistent with `Milestones` list loading.

## Scope
- **In scope**:
  - Backend: `backend/src/gin_console/reports/{burndown.py,models.py,status.py,router.py}` and `backend/tests/{test_reports_burndown.py,test_reports_burndown_api.py}`.
  - Frontend: `frontend/src/features/reports/burndown/*`, `frontend/src/features/reports/{sections.ts,headlines.ts,ReportsView.tsx}` and tests (`sectionPaths.test.ts`, `headlines.test.ts`, `ReportsPage.test.tsx`, `App.test.tsx`, `Layout.test.tsx`).
  - QA: new API and E2E case files under `qa/cases/reports/` and `qa/cases/ui/`, stale hash refreshes for `REQ-REPORTS-033`, `REQ-UI-088`, and `REQ-UI-095`, `backend/tests/test_reports_burndown_cases_api.py`, `qa/e2e/support/reports.ts`, and Playwright specs under `qa/e2e/{reports,ui}/`.
- **Out of scope**:
  - `gin-workflow`, `milestones/` schedule engine, `ScopeSelect.tsx` options, and non-Reports pages.

## Execution Strategy

```yaml
execution_strategy:
  mode: worker
  workers:
    mode: parallel
  rationale: Wave 1 runs Track 1 (backend burndown engine + API) and Track 2 (standalone frontend burndown components + unit tests) in parallel with zero file overlap; Wave 2 runs Track 3 (wiring Burndown into ReportsView, sections, headlines, and existing page tests); Wave 3 runs Track 4 (QA test cases, stale refreshes, traced API tests, and Playwright E2E specs) once backend and UI are complete.
```

## Tasks

### Track 1: Backend `/api/reports/burndown` engine, models, router, and tests
- **Dependencies**: none
- **Requirements**: REQ-REPORTS-045, REQ-REPORTS-046, REQ-REPORTS-047
- **Files**:
  - Create `backend/src/gin_console/reports/burndown.py`
  - Modify `backend/src/gin_console/reports/models.py:390-410` (append `BurndownDay`, `BurndownSummary`, `BurndownMilestone`, `BurndownReport`)
  - Modify `backend/src/gin_console/reports/status.py:67-96` (expose `done_share` for reuse by `burndown.py` without changing `status.py` behavior)
  - Modify `backend/src/gin_console/reports/router.py:17-33,83-93,185-218` (add `burndown` `KeyedCache` on `on_refresh` and `GET /reports/burndown`)
  - Create `backend/tests/test_reports_burndown.py`
  - Create `backend/tests/test_reports_burndown_api.py`
- **Provider role**: `backend`
- **Model:** `sonnet`
- **Why:** bounded backend module and FastAPI route with exact date/working-day arithmetic, history lookups, strict mypy typing, and snapshot-fake tests.
- **Acceptance criteria**:
  - Every scenario of `REQ-REPORTS-045`, `REQ-REPORTS-046`, and `REQ-REPORTS-047` has a passing test citing its REQ-ID.
  - `GET /api/reports/burndown` spawns no external process, caches for 60s, clears on `POST /api/refresh`, returns `404` for unknown/unauthorized/`all` project, and returns uncached `502` on unreadable snapshot.
  - `uv --directory backend run ruff check .`, `uv --directory backend run mypy`, and `uv --directory backend run pytest tests/test_reports_burndown.py tests/test_reports_burndown_api.py tests/test_reports_status.py` all exit 0.
  - Code review approved with no unresolved findings.
- **Estimated complexity**: medium
- **Decisions**:
  - **Shared `done_share`**: Rename `_done_share` in `status.py` to public `done_share` (keeping `_done_share = done_share` alias only if internal callers exist, or updating line 90 directly) so `status.py` and `burndown.py` share one exact implementation of `REQ-REPORTS-022` track progress.
  - **Working-day addition (`add_workdays`)**: Implement `add_workdays(start: date, count: int) -> date` in `burndown.py` stepping calendar days and counting Monday–Friday (`weekday() < 5`), returning `start` when `count <= 0`.
  - **Timeline bounds**:
    - `listed, undated = list_milestones(beads, today)` (sorted by `(m.start, m.id)`).
    - If `listed` is empty: `project_start = None`, `project_end = None`, `series = []`, `milestones = []`, `summary` has all point totals `0.0`, day counts `0`, rates/forecast `None`, `overflow_days = 0`, `unestimated_epics = 0`, `unassigned_points = round(sum(points_on(e, today) or 0 for e in epics), 1)`.
    - Otherwise: `project_start = min(first_day(raw_by_id[m.id]) for m in listed)`, `project_end = max(m.end for m in listed)`, `all_closed = all(m.status == "closed" for m in listed)`.
    - `last_day = max((m.closed_on or m.end) for m in listed) if all_closed else today`.
    - `series` runs over `workdays(project_start, last_day)` when `last_day >= project_start` (empty when `not all_closed and today < project_start`).
  - **Daily & summary calculations**:
    - Precompute per-epic non-prep tracks `[c for c in tree.children.get(bead_key(e), []) if not is_prep(c.labels)]` once before iterating days so daily loops stay fast. Note: `read_beads` already filters out merge gates (`REQ-BEADS-019`).
    - On each day in `series`: sum `scope_points` and `burned_points` over epics where `milestone_on(e, day) in listed_ids`; `remaining_points = round(scope_points - burned_points, 1)` (with `scope_points` and `burned_points` rounded to 1 decimal).
    - `summary`: `elapsed_days = len(series)`, `working_days = len(workdays(project_start, project_end))`, `days_left = 0 if (all_closed or today >= project_end) else len(workdays(today + timedelta(days=1), project_end))`.
    - `burn_rate = round(burned_points / elapsed_days, 2) if elapsed_days > 0 else None`.
    - `needed_rate = round(remaining_points / days_left, 2) if (days_left > 0 and remaining_points > 0 and not all_closed) else None`.
    - `forecast_finish`: `last_day` when `remaining_points == 0 and scope_points > 0`; else `add_workdays(today, math.ceil(remaining_points / burn_rate))` when `burn_rate is not None and burn_rate > 0`; else `None`.
    - `overflow_days = len(workdays(project_end + timedelta(days=1), forecast_finish)) if (forecast_finish is not None and forecast_finish > project_end) else 0`.
  - **Per-milestone projections (`REQ-REPORTS-047`)**:
    - `eval_day = last_day if series else today`.
    - Milestone `scope_points`, `burned_points`, `remaining_points` sum over epics with `milestone_on(e, eval_day) == m.id`.
    - `unestimated_epics`: open epics (`status != "closed"`) with `milestone_on(e, today) == m.id` and `points_on(e, today) is None`.
    - `projected_burn`: when `m.end > today and not all_closed and burn_rate is not None and burn_rate > 0 and remaining_points > 0`: `window_start = max(today + timedelta(days=1), m.start)`, `round(min(remaining_points, burn_rate * len(workdays(window_start, m.end))), 1)`; else `None`.
    - `projected_remaining_at_end`:
      - when `(m.end <= today or all_closed) and series`: find last `entry` in `series` with `entry.day <= m.end` -> `entry.remaining_points` (else `None`);
      - when `m.end > today and not all_closed and burn_rate is not None and burn_rate > 0`: `round(max(0.0, remaining_points - burn_rate * len(workdays(today + timedelta(days=1), m.end))), 1)`;
      - else `None`.
- **Interfaces**:
  ```python
  # backend/src/gin_console/reports/models.py
  class BurndownDay(BaseModel):
      day: date
      scope_points: float
      burned_points: float
      remaining_points: float

  class BurndownSummary(BaseModel):
      scope_points: float
      scope_at_start: float
      burned_points: float
      remaining_points: float
      working_days: int
      elapsed_days: int
      days_left: int
      burn_rate: float | None
      needed_rate: float | None
      forecast_finish: date | None
      overflow_days: int

  class BurndownMilestone(BaseModel):
      id: str
      title: str
      status: str
      start: date
      end: date
      closed_on: date | None
      scope_points: float
      burned_points: float
      remaining_points: float
      unestimated_epics: int
      projected_burn: float | None
      projected_remaining_at_end: float | None

  class BurndownReport(BaseModel):
      generated_at: datetime
      project: str
      today: date
      project_start: date | None
      project_end: date | None
      summary: BurndownSummary
      series: list[BurndownDay]
      milestones: list[BurndownMilestone]
      undated_milestones: int
      unestimated_epics: int
      unassigned_points: float

  # backend/src/gin_console/reports/burndown.py
  def build_burndown(beads: list[ReportBead], *, now: datetime, project: str) -> BurndownReport: ...
  ```
- **Tests**:
  - `backend/tests/test_reports_burndown.py`:
    - `test_req_reports_046_track_level_partial_burn_and_scope_addition`: proves 2/4 closed tracks burn 4 of 8 points and moving a 13-point epic into `m2` raises `scope_points` from 8 to 21 and `remaining_points` from 4 to 17.
    - `test_req_reports_046_burn_rate_forecast_and_overflow`: proves `burn_rate=1.5`, `needed_rate=2.5`, `forecast_finish=2026-12-08`, `overflow_days=7` for the exact spec scenario.
    - `test_req_reports_046_zero_burn_rate_omits_forecast`: proves `burn_rate=0.0`, `forecast_finish=None`, `overflow_days=0`.
    - `test_req_reports_046_all_milestones_closed_stops_at_latest_closed_on`: proves `series` ends on latest `closed_on`, `days_left=0`, `needed_rate=None`, and closed-early milestone gets actual `projected_remaining_at_end`.
    - `test_req_reports_046_before_project_start`: proves empty `series`, `elapsed_days=0`, `burn_rate=None`, `forecast_finish=None`, non-zero `scope_points`.
    - `test_req_reports_046_unestimated_and_unassigned_counts`: proves `unestimated_epics=1`, `unassigned_points=8.0`, and `undated_milestones` count.
    - `test_req_reports_047_past_active_and_upcoming_milestone_projections`: proves `m1` actual `44.0`/`None`, `m2` `projected_burn=10.0`/`20.0`, `m3` `projected_burn=20.0`/`0.0`.
    - `test_req_reports_047_zero_burn_rate_milestone_projections_null`: proves `projected_burn=None` and `projected_remaining_at_end=None` for upcoming milestones.
  - `backend/tests/test_reports_burndown_api.py`:
    - `test_req_reports_045_multi_milestone_project`: HTTP 200 shape, `project_start`, `project_end`, `milestones`, `undated_milestones=1`.
    - `test_req_reports_045_no_dated_milestones`: HTTP 200 with `project_start=None`, `project_end=None`, empty `series`/`milestones`, `summary.scope_points=0`.
    - `test_req_reports_045_cache_and_refresh_invalidation`: 60s cache returns identical `generated_at` without re-reading; `POST /api/refresh` invalidates cache.
    - `test_req_reports_045_unknown_and_all_project_404`: `project=nope`, `project=all`, and missing `project` return 404.
    - `test_req_reports_045_unreadable_snapshot_502_not_cached`: corrupt/missing snapshot returns 502 twice and recovers to 200 once fixed.

### Track 2: Frontend Burndown API client, figures, chart, table, and section
- **Dependencies**: none
- **Requirements**: REQ-REPORTS-048, REQ-REPORTS-049, REQ-REPORTS-050
- **Files**:
  - Create `frontend/src/features/reports/burndown/burndownApi.ts`
  - Create `frontend/src/features/reports/burndown/burndownFixtures.ts`
  - Create `frontend/src/features/reports/burndown/BurndownFigures.tsx`
  - Create `frontend/src/features/reports/burndown/BurndownChart.tsx`
  - Create `frontend/src/features/reports/burndown/MilestoneForecastTable.tsx`
  - Create `frontend/src/features/reports/burndown/BurndownSection.tsx`
  - Create `frontend/src/features/reports/burndown/burndownApi.test.ts`
  - Create `frontend/src/features/reports/burndown/BurndownChart.test.tsx`
  - Create `frontend/src/features/reports/burndown/BurndownSection.test.tsx`
- **Provider role**: `frontend`
- **Model:** `sonnet`
- **Why:** self-contained frontend feature subfolder with Recharts timeline builder, tooltips, responsive KPI grid, table, and strict TypeScript + style-guard compliance.
- **Acceptance criteria**:
  - Zero `any`/`as`/`!` type escapes; `frontend/src/app/style-guard.test.ts` passes cleanly on all created files.
  - Every scenario of `REQ-REPORTS-048`, `REQ-REPORTS-049`, and `REQ-REPORTS-050` has a passing Vitest test citing its REQ-ID.
  - `pnpm -C frontend typecheck`, `pnpm -C frontend lint`, and `pnpm -C frontend test --run src/features/reports/burndown/ src/app/style-guard.test.ts` all exit 0.
  - Code review approved with no unresolved findings.
- **Decisions**:
  - **API guard (`burndownApi.ts`)**: Follow `bugsApi.ts` (`apiFetch`, `failure`, `isFiniteNumber`, `isString`, `field`, `rowOf`/`rowsOf`) with `fetchBurndown(project: string): Promise<BurndownReport>` and `isBurndownReport(value: unknown): value is BurndownReport`.
  - **Number formatting**: Reuse `formatNum = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))` for points and `oneDecimal` / `twoDecimals` (or `toFixed(1)` / `toFixed(2)` matching spec examples like `2.0 pts/day`) for rates.
  - **Chart series builder (`buildBurndownSeries` in `BurndownChart.tsx`)**:
    - Pure exported function taking `(report: BurndownReport)` and returning `{ rows: BurndownChartPoint[]; afterEnd: string | null; lastDay: string; forecastStart: string | null }`.
    - Working-day axis from `project_start` to `max(project_end, today, lastSeriesDay, forecast_finish)` plus all exact milestone `end` dates, `today`, and `forecast_finish` ensured in the sorted day set so Recharts `ReferenceLine` markers always match an axis tick!
    - `ideal`: linearly interpolated across axis working days (or set at `project_start = summary.scope_points` and `project_end = 0` with `connectNulls`, plus exact value computed on every day so hover tooltip shows Ideal remaining!). Computing `ideal` on every day between `project_start` and `project_end` and `forecast` on every day between `forecastStart` and `forecast_finish` guarantees the tooltip shows exact Ideal/Forecast remaining on any hovered day.
    - `afterEnd = forecast_finish > project_end ? addWorkdays(project_end, 1) : null` for the overflow `ReferenceArea` (`fill="var(--state-blocked)" fillOpacity={0.12}`).
    - Milestone end `ReferenceLine`s: render one per milestone in `report.milestones`; when `m.id === selectedMilestone`, draw in `var(--color-identity)` with `strokeWidth={1.5}` (otherwise `var(--color-muted-foreground)` dashed `3 3`).
    - Accessible name on wrapper `<div role="img" aria-label={...}>`: `"Overall burndown: <burned> of <scope> points burned; <remaining> points remaining"`.
  - **KPI figures (`BurndownFigures.tsx`)**: Match `StatusFigures.tsx` grid (`grid-cols-1 divide-y rounded-lg border bg-card sm:grid-cols-2 sm:divide-x lg:grid-cols-5 lg:divide-y-0`) and `<Hint text={rule}>` tooltips on all 5 figures:
    1. `Total scope`: `<scope> pts`; sub `+Δ since start` (`text-state-blocked` when `> 0`), `−Δ since start`, or `unchanged since start`.
    2. `Burned`: `<burned> pts`; sub `<pct>% of scope` (or `—` when `scope === 0`).
    3. `Remaining`: `<remaining> pts`; sub `<n> open milestones` / `1 open milestone` / `all milestones closed`.
    4. `Burn rate`: `<rate> pts/day` (or `—`); sub `needs <needed> to end on <project_end>` (`text-state-blocked` when `needed > rate`, omitted when `needed === null`).
    5. `Projected finish`: `<formatDate(forecast_finish, today)>` (or `—`); sub `<overflow_days> working days late` (`text-state-blocked`), `on track`, or `needs burned points` when `forecast_finish === null`.
  - **Transparency notes**: Render compact muted text lines under figures only for counts `> 0`, matching exact wording in `REQ-REPORTS-048`.
  - **Milestone table (`MilestoneForecastTable.tsx`)**: Wrap `<Table>` in `<div className="overflow-x-auto rounded-lg border bg-card">` so narrow viewports scroll inside the panel without widening the page; link milestone title with `milestonePath(project, m.id)`; render milestone status glyph + label via existing `StatusChip`/`StateGlyph` (same component `TeamSection` / `StatusSection` uses, checking `REQ-UI-064`); mark `aria-current="true"` and `bg-muted` when `m.id === selected`.
  - **States (`BurndownSection.tsx`)**:
    - Accept `project: string`, `state: BurndownState` (`loading | error | ok`), `selected: string | null`, `onRetry: () => void`.
    - When `milestones.length === 0`: render `<project> has no milestones yet` card with `CopyCommand command="gin milestone create"` (matching `ReportsView.tsx:358-364`).
    - When `series.length === 0`: show `Starts <formatDate(project_start, today)>` in place of chart while keeping figures + table.
    - When `summary.scope_points === 0`: show `No estimated points yet` in place of chart while keeping figures + table.
- **Interfaces**:
  ```ts
  // frontend/src/features/reports/burndown/burndownApi.ts
  export type BurndownDay = { day: string; scope_points: number; burned_points: number; remaining_points: number };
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
  export function fetchBurndown(project: string): Promise<BurndownReport>;
  export function isBurndownReport(value: unknown): value is BurndownReport;
  ```
- **Tests**:
  - `burndownApi.test.ts`: `test_req_reports_045_fetch_and_guard_valid_and_invalid_payloads`.
  - `BurndownChart.test.tsx`:
    - `test_req_reports_049_series_ideal_forecast_and_overflow_wash`: verifies `buildBurndownSeries` rows, milestone end markers in axis, `afterEnd` overflow bounds, and accessible label.
    - `test_req_reports_049_tooltip_shows_remaining_burned_scope_and_forecast`: renders `BurndownTooltip` for an actual day and a forecast day.
    - `test_req_reports_049_omits_forecast_when_null_or_done`: verifies forecast series stays `null` when `forecast_finish === null` or `remaining_points === 0`.
  - `BurndownSection.test.tsx`:
    - `test_req_reports_048_figures_warning_colors_and_selected_milestone_row`: verifies all 5 figures, warning classes, and `aria-current="true"` on `m2`.
    - `test_req_reports_048_transparency_notes_hidden_when_zero_and_shown_when_positive`: verifies conditional rendering of undated/unestimated/unassigned notes.
    - `test_req_reports_050_loading_error_retry_and_empty_states`: verifies loading, error+Retry callback, no-milestones (`gin milestone create`), pre-start (`Starts ...`), and zero-scope (`No estimated points yet`).

### Track 3: Wire Burndown tab into Reports navigation, headlines, and scope highlighting
- **Dependencies**: Track 2
- **Requirements**: REQ-REPORTS-033, REQ-UI-088, REQ-UI-095
- **Files**:
  - Modify `frontend/src/features/reports/sections.ts:1-10` (add `"burndown"` after `"velocity"` in `ReportSection`, `SECTIONS`, `SECTION_LABELS`)
  - Modify `frontend/src/features/reports/headlines.ts:1-71` (add `burndownHeadline(report: BurndownReport): Headline | null`)
  - Modify `frontend/src/features/reports/ReportsView.tsx:16-33,76-90,187-273,344-412` (fetch `fetchBurndown` once per project and refresh in a `ReadonlyMap`, wire `burndownHeadline`, render `BurndownSection` on `section === "burndown"`)
  - Modify `frontend/src/features/reports/sectionPaths.test.ts:4-19` (update section order test to include `"burndown"` after `"velocity"`)
  - Modify `frontend/src/features/reports/headlines.test.ts:1-92` (add `burndownHeadline` tests: remaining, late warning, past-end warning, all burned, empty/zero scope)
  - Modify `frontend/src/features/reports/ReportsPage.test.tsx:1-90,220-290,850-886` (add `/api/reports/burndown` stub, verify single fetch per project, Burndown tab rendering, headline, Retry, stale project response guard, and scope milestone highlight)
  - Modify `frontend/src/app/App.test.tsx:320-335` (add `/reports/burndown?project=alpha` document title assertion)
  - Modify `frontend/src/app/Layout.test.tsx:350-385` (update sidebar section links index assertions if hardcoded for 6 sections)
- **Provider role**: `frontend`
- **Model:** `sonnet`
- **Why:** cross-file Reports navigation and headline integration touching `ReportsView` state lifecycle and multiple existing frontend test suites.
- **Acceptance criteria**:
  - `/reports/burndown` renders `BurndownSection`, sets document title `Reports · Burndown · <project> · gin-console`, keeps scope across tabs, highlights selected milestone, and fetches `/api/reports/burndown` at most once per project and refresh.
  - `burndownHeadline` matches `REQ-UI-095` in both the section strip and expanded sidebar.
  - `pnpm -C frontend typecheck`, `pnpm -C frontend lint`, `pnpm -C frontend test --run`, and `pnpm -C frontend build` all exit 0.
  - Code review approved with no unresolved findings.
- **Decisions**:
  - **Caching in `ReportsView.tsx`**: Mirror `lists` (`ReadonlyMap<string, MilestoneList | MilestonesError>` at lines 89, 188–208) with `burndowns: ReadonlyMap<string, SettledBurndown>` keyed by `selected` project name. Because `ReportsView` remounts on `POST /api/refresh` (same as `lists`), a project is requested at most once per project and refresh; `retryBurndown` deletes `selected` from the map so the effect refetches; switching projects mid-flight ignores stale responses because `live` cleans up and map lookup keys by `selected`.
  - **`burndownHeadline(report)`**:
    - Return `null` when `report.milestones.length === 0 || report.summary.scope_points === 0`.
    - When `report.summary.remaining_points === 0`: `{ text: "All <scope> pts burned", warn: false }`.
    - Otherwise: `warn = report.summary.overflow_days > 0 || (report.project_end !== null && report.today > report.project_end)`, `{ text: "<remaining> of <scope> pts left", warn }`.
- **Interfaces**:
  ```ts
  // frontend/src/features/reports/sections.ts
  export type ReportSection = "status" | "team" | "delivery" | "velocity" | "burndown" | "rework" | "bugs";
  export const SECTIONS: readonly ReportSection[] = ["status", "team", "delivery", "velocity", "burndown", "rework", "bugs"];

  // frontend/src/features/reports/headlines.ts
  export function burndownHeadline(report: BurndownReport): Headline | null;
  ```
- **Tests**:
  - `sectionPaths.test.ts`: `REQ-UI-095` lists `Status, Team, Delivery, Velocity, Burndown, Rework, Bugs` in order.
  - `headlines.test.ts`: `REQ-UI-095 burndown headline` covering on-track remaining, overflow warning, past-end warning, all-burned, and `null` on empty milestones or 0 scope.
  - `ReportsPage.test.tsx`:
    - `REQ-UI-095 burndown section and headline`: switching from Velocity to Burndown fetches `/api/reports/burndown?project=alpha` once and renders `"130 of 200 pts left"` with warning icon.
    - `REQ-REPORTS-033 burndown marks selected milestone`: `/reports/burndown?project=alpha&milestone=m2` highlights `m2` in the table without refetching when switching scope.
    - `REQ-REPORTS-050 burndown stale response ignored on project switch`: switching from `alpha` to `beta` while `alpha`'s burndown is pending keeps `beta`.
  - `App.test.tsx`: `["/reports/burndown?project=alpha", "Reports · Burndown · alpha · gin-console"]`.
  - `Layout.test.tsx`: updated sidebar report links check covering all 7 sections.

### Track 4: QA test cases, stale refreshes, traced API tests, and Playwright E2E specs
- **Dependencies**: Tracks 1, 3
- **Requirements**: REQ-REPORTS-033, REQ-REPORTS-045, REQ-REPORTS-046, REQ-REPORTS-047, REQ-REPORTS-048, REQ-REPORTS-049, REQ-REPORTS-050, REQ-UI-088, REQ-UI-095
- **Files**:
  - Create `qa/cases/reports/TC-REPORTS-106-burndown-report-request-and-cache.api.md`
  - Create `qa/cases/reports/TC-REPORTS-107-burndown-series-burn-rate-and-forecast.api.md`
  - Create `qa/cases/reports/TC-REPORTS-108-burndown-per-milestone-projections.api.md`
  - Create `qa/cases/reports/TC-REPORTS-109-burndown-section-figures-notes-and-table.e2e.md`
  - Create `qa/cases/reports/TC-REPORTS-110-overall-burndown-chart-markers-and-tooltip.e2e.md`
  - Create `qa/cases/reports/TC-REPORTS-111-burndown-section-states.e2e.md`
  - Create `qa/cases/ui/TC-UI-436-burndown-section-and-headline.e2e.md`
  - Modify `qa/cases/reports/TC-REPORTS-089-one-shared-scope-kept-across-sections.e2e.md` (refresh pinned REQ-REPORTS-033 hash & cover Burndown highlight)
  - Modify `qa/cases/ui/TC-UI-018-shared-link.e2e.md`, `qa/cases/ui/TC-UI-019-change-period.e2e.md`, `qa/cases/ui/TC-UI-020-period-kept-across-tabs.e2e.md` (refresh pinned REQ-UI-088 hash)
  - Modify `qa/cases/ui/TC-UI-025-shared-link.e2e.md`, `qa/cases/ui/TC-UI-026-unknown-tab.e2e.md`, `qa/cases/ui/TC-UI-027-change-tab.e2e.md`, `qa/cases/ui/TC-UI-028-headlines.e2e.md`, `qa/cases/ui/TC-UI-029-retired-tab-in-a-link.e2e.md`, `qa/cases/ui/TC-UI-030-team-headline.e2e.md`, `qa/cases/ui/TC-UI-031-keyboard.e2e.md`, `qa/cases/ui/TC-UI-142-velocity-tab.e2e.md`, `qa/cases/ui/TC-UI-152-hidden-tabs-are-hinted.e2e.md`, `qa/cases/ui/TC-UI-284-late-milestone-headline.e2e.md`, `qa/cases/ui/TC-UI-405-bugs-section-and-headline.e2e.md` (refresh pinned REQ-UI-095 hash)
  - Create `backend/tests/test_reports_burndown_cases_api.py`
  - Modify `qa/e2e/support/reports.ts:180-248` (add `burndownBody` builder and default `**/api/reports/burndown**` stub in `stubReports`)
  - Create `qa/e2e/reports/tc-reports-109.spec.ts`
  - Create `qa/e2e/reports/tc-reports-110.spec.ts`
  - Create `qa/e2e/reports/tc-reports-111.spec.ts`
  - Create `qa/e2e/ui/tc-ui-436.spec.ts`
- **Provider role**: `qa`
- **Model:** `sonnet`
- **Why:** writes and verifies gin-qa cases, refreshes 15 stale REQ-pinned cases, builds traced pytest API tests and Playwright E2E specs against the built UI (per project `e2e-subagents-use-sonnet` rule).
- **Acceptance criteria**:
  - `gin-qa cases check --change gin-console-5tj --format json` exits 0 with zero missing, stale, or obsolete rows.
  - `uv --directory backend run pytest tests/test_reports_burndown_cases_api.py` passes with every `TC-REPORTS-106..108` traced.
  - `pnpm -C frontend build` followed by `npx playwright test qa/e2e/reports/tc-reports-109.spec.ts qa/e2e/reports/tc-reports-110.spec.ts qa/e2e/reports/tc-reports-111.spec.ts qa/e2e/ui/tc-ui-436.spec.ts qa/e2e/reports/tc-reports-089.spec.ts qa/e2e/ui/tc-ui-405.spec.ts` passes with per-step evidence.
  - Code review approved with no unresolved findings.
- **Decisions**:
  - Follow `qa/guidelines.md`: `api` cases trace to `backend/tests/test_reports_burndown_cases_api.py`; `e2e` cases stub `/api/*` via `qa/e2e/support/reports.ts` (`stubReports`) and run against the built frontend on `:8701` (`pnpm -C frontend build`).
  - Keep `stubReports` backwards compatible by serving a sensible default `burndownBody(project)` whenever `opts.burndown` is omitted, so all existing report Playwright specs continue passing unchanged.
- **Interfaces**:
  ```ts
  // qa/e2e/support/reports.ts
  export type BurndownOptions = Partial<BurndownReport>;
  export function burndownBody(project: string, opts?: BurndownOptions): BurndownReport;
  ```
- **Tests**:
  - `backend/tests/test_reports_burndown_cases_api.py`: `test_tc_reports_106_*`, `test_tc_reports_107_*`, `test_tc_reports_108_*`.
  - Playwright specs: `tc-reports-109.spec.ts` (figures, notes, table, phone scroll), `tc-reports-110.spec.ts` (chart lines, markers, overflow wash, tooltip), `tc-reports-111.spec.ts` (loading/error+Retry, no milestones, pre-start, zero scope, project switch), `tc-ui-436.spec.ts` (Burndown tab navigation and headline).

## Integration
- **Branch**: `feat/gin-console-5tj-overall-burndown`
- **Merge strategy**: parallel-then-merge

## Validation
- [ ] `uv --directory backend run pytest`
- [ ] `uv --directory backend run ruff check . && uv --directory backend run mypy`
- [ ] `pnpm -C frontend test --run`
- [ ] `pnpm -C frontend typecheck && pnpm -C frontend lint && pnpm -C frontend build`
- [ ] `gin-qa cases check --change gin-console-5tj`
- [ ] Playwright E2E specs for new and modified report cases pass against the built UI

## Notes
- The user may override `Model:` before plan approval.
- Deliverable merge-holds (e.g. "remain open until human-confirmed merge") apply only to the parent bead (`gin-console-5tj`). Track beads close upon passing tests and code review, which unblocks dependent tracks.
