# Plan: Tests UX, traceability, and trends

- **Goal**: Upgrade the Tests (`/tests` and `/tests/<project>/<id>`) experience with server-derived Milestone/Epic/Bead/Assignee traceability, fixed visual hierarchy and semantic status badges, a clickable status KPI strip and collapsible tabbed breakdown with structured Cases table, top context-aware breadcrumbs (plus `"tests"` origin support for Beads breadcrumbs and navigation), and a descriptive Trends tab with headline KPIs, daily passed/failed run volume, pass-rate legend/tooltips, and milestone filtering.
- **Architecture**: Strictly read-only changes within existing bounded contexts (`backend/src/gin_console/qa/` + `frontend/src/features/qa/`, plus minimal `"tests"` origin support in `frontend/src/app/{origin.ts,Layout.tsx}` and `frontend/src/features/beads/Breadcrumb.tsx`). Reuses existing `gin-qa` exports, cached `gin specs trace`, and in-memory Beads `SnapshotStore` with concurrent fetch on cold cache and graceful degradation (`trace_unavailable: true`).
- **Tech Stack**: Python 3.12, FastAPI, Pydantic v2, pytest, ruff, mypy (strict); React 19, TypeScript, Tailwind CSS 4, `@base-ui/react`, Recharts, lucide-react, Vitest + Testing Library, ESLint.
- **Global Constraints**:
  - Read-only console: never mutate projects, test cases, or Beads; never modify `gin-qa` or `gin-workflow` CLIs or read `git log`.
  - Preserve `REQ-QA-002` source isolation: `gin specs trace` or Beads snapshot failure must degrade gracefully (`200` + empty traceability + `trace_unavailable: true`) instead of failing QA endpoints.
  - Preserve `REQ-QA-013` and `REQ-QA-019` exact empty and error strings.
  - Additive API contract: existing consumers (`frontend/src/features/jump/load.ts`) continue working without breaking.
  - Comply strictly with `frontend/src/app/style-guard.test.ts` (`REQ-UI-137` allowed type scale `12, 13, 14, 16, 20, 28, 40px`, `REQ-UI-139` no `uppercase`, no `·`, no `underline` outside `.prose-link` / `decoration-dotted`).
  - Zero horizontal page scroll at `390px` viewport on Cases, Case Detail, and Trends tabs.

## Objective
Deliver epic `gin-console-twg` across four cleanly scoped, reviewable tracks so QA engineers, developers, and leads can scan test health immediately, trace every test case to its milestone/epic/bead/assignee, navigate back with preserved filters via breadcrumbs, and read actionable Trends with run volume and milestone scoping.

## Route Rubric
- Choose the weakest model that can do the work.
- Raise the model for broad context or design judgement.

| Kind of work | Model |
|---|---|
| Mechanical edits, documentation, boilerplate | weakest (`haiku`) |
| Bounded implementation with a clear spec | middle (`sonnet`) |
| Cross-module change, security, migration, concurrency | strongest (`opus`) |

Unclear requirements never raise the model.

## Requirement Analysis
- **Problem statement**: The Tests pages currently look flat and hard to read (undefined `text-14`/`text-16` headings, plain black status text, bullet list pushed below two full tables), lack milestone/bead/assignee traceability, have no top breadcrumb on Case Detail, and present a Trends tab with no headline summary, run volume, legend, milestone filter, or plain-English descriptions.
- **Success criteria**:
  - `GET /api/qa/cases`, `GET /api/qa/cases/{project}/{id}`, and `GET /api/qa/trends/{project}` enrich cases with milestones, epics, beads, assignees, `by_milestone` counts, `summary`, `volume`, and `milestone` filtering while degrading cleanly with `trace_unavailable: true`.
  - Cases tab shows clickable 6-card status KPI strip, collapsible tabbed breakdown (`By capability` | `By type` | `By milestone`), `Milestone` and `Assignee` URL-synced filters, and structured Cases table (card stack at 390px) with semantic badges.
  - Case Detail shows a top context-aware breadcrumb returning to remembered filters/origins, structured Traceability panel, framed specification sections, and badge-styled Latest Run; Beads opened from Tests show `"Tests"` in their breadcrumb and active navigation.
  - Trends tab shows 5 headline KPI cards with descriptions, pass-rate chart with legend and `<rate>% (<passed>/<total>)` tooltip, daily passed/failed run-volume bar chart, milestone filter, and descriptive Flaky/Time-to-Fix cards.
  - All backend (`ruff`, `mypy`, `pytest`) and frontend (`typecheck`, `lint`, `test --run`, `style-guard.test.ts`, `build`) checks pass.
- **Constraints**:
  - Backend tests must inject `FakeGin` so no test invokes the real `gin` CLI.
  - Frontend `qa/api.ts` parsers must remain backwards-compatible with minimal test payloads that omit new additive fields (preserving `jump/load.test.ts`).
  - No new UI dependencies; use existing Tailwind CSS 4 tokens, `Badge`, `Table`, `Alert`, `Button`, `Recharts`, and `lucide-react`.
- **Non-goals**:
  - Requirements page redesign and breadcrumbs (Sub-project 2).
  - Tester and BA per-person creation KPIs (Sub-project 3).
  - Changing `gin-qa` or `gin` CLIs or reading `git log`.

## Approach Options
### Option 1: Server-side enrichment in `qa` with concurrent cold-cache fetch and graceful degradation
- **Summary**: Add pure `qa/traceability.py` on the backend reusing `qa/router.py`'s existing `traces` `KeyedCache` and in-memory `SnapshotStore`, running `export_of` and `trace_of` concurrently on cold cache, with `trace_unavailable: true` fallback.
- **Pros**: Single fast request per tab; accurate server-side milestone filtering on Trends raw runs; zero duplicated `milestone_of` logic in TypeScript; no browser payload bloat from fetching all closed beads.
- **Cons**: Cold-cache `GET /api/qa/cases` also invokes `gin specs trace` (mitigated by 2-worker concurrent fetch and 60s TTL cache).

### Option 2: Client-side join in React
- **Summary**: Fetch `/api/qa/cases`, `/api/requirements`, and `/api/beads?closed=1` in the browser and join client-side.
- **Pros**: Minimal backend diff for `/api/qa/cases`.
- **Cons**: Transfers full closed-beads + requirements payloads on every Tests load, duplicates milestone resolution in TypeScript, and cannot accurately filter Trends (`pass_rate`, `flaky`, `time_to_fix`) by milestone without shipping all raw runs to the browser.

### Recommended Approach
- **Selected option**: Option 1
- **Rationale**: Matches confirmed `03-design.md`, reuses existing caches and `beads.milestones.milestone_of`, enables exact server-side Trends milestone scoping, and preserves source isolation via `trace_unavailable: true`.

## Scope
- **In scope**:
  - Backend `qa` traceability helper, models, service, trends, router, and unit/API tests.
  - Shared frontend `"tests"` navigation origin in `app/origin.ts`, `beads/Breadcrumb.tsx`, and `app/Layout.tsx`.
  - Frontend `qa` API types, filters, badges, Cases tab redesign, Case Detail breadcrumb/traceability/visual hierarchy, Trends tab redesign, and unit/component tests.
- **Out of scope**:
  - Requirements pages (`features/requirements/`), Reports pages (`features/reports/`), Playwright e2e specs (handled separately if needed), and `gin-qa`/`gin` CLI changes.

## Execution Strategy

```yaml
execution_strategy:
  mode: worker
  workers:
    mode: parallel
  rationale: Track 1 (backend qa) and Track 2 (frontend shared origin/breadcrumb/layout) touch disjoint files and execute in parallel; Track 3 (frontend qa foundation, Cases tab, Case detail) follows Tracks 1-2; Track 4 (frontend Trends tab) follows Track 3 cleanly without file conflicts.
```

## Tasks

### Track 1: Backend QA traceability join, case/detail enrichment, and trends summary/volume/milestone API
- **Dependencies**: none
- **Requirements**: REQ-QA-001, REQ-QA-004, REQ-QA-014, REQ-QA-020, REQ-QA-022
- **Files**:
  - Create `backend/src/gin_console/qa/traceability.py`
  - Modify `backend/src/gin_console/qa/models.py:47-80,109-118,243-257` (add traceability, `MilestoneCounts`, `TrendsSummary`, `VolumePoint`, `trace_unavailable` fields)
  - Modify `backend/src/gin_console/qa/service.py:31-65,94-109` (attach traceability to `CaseRow` and `CaseDetail`, build `counts.by_milestone` with `"No milestone"` fallback)
  - Modify `backend/src/gin_console/qa/trends.py:47-55,147-158` (add `allowed_cases` milestone scoping, `summary`, and daily `volume` calculation)
  - Modify `backend/src/gin_console/qa/router.py:39-116,179-204` (add `trace_of` helper, 2-worker concurrent `export`+`trace` fetch, graceful degradation to `trace_unavailable=True`, and `milestone` query param on `get_trends`)
  - Create `backend/tests/test_qa_traceability.py`
  - Modify `backend/tests/test_qa_api.py:10-55,65-350` (inject `FakeGin` into `make()` so no real CLI runs; add traceability, `by_milestone`, concurrent fetch, and `trace_unavailable` API tests)
  - Modify `backend/tests/test_qa_trends.py:1-160` (add `summary`, `volume`, and `allowed_cases` milestone-scoping unit tests)
  - Modify `backend/tests/test_qa_trends_api.py:1-220` (inject `FakeGin` into helper; add `?milestone=` scoping, `summary`/`volume`/`milestones` payload, and `trace_unavailable` API tests)
- **Provider role**: `backend`
- **Model:** `sonnet`
- **Why:** bounded backend change across the `qa` module with explicit Pydantic schemas, pure join logic, and clear graceful-degradation requirements.
- **Acceptance criteria**:
  - `REQ-QA-001`, `REQ-QA-004`, `REQ-QA-014`, `REQ-QA-020`, and `REQ-QA-022` scenarios are covered by passing tests in `backend/tests/`.
  - No test invokes the real `gin` or `gin-qa` CLI.
  - `uv --directory backend run ruff check .`, `uv --directory backend run mypy`, and `uv --directory backend run pytest` all exit 0.
  - Code review approved with no unresolved findings.
- **Estimated complexity**: medium
- **Decisions**:
  - **Pure traceability module (`qa/traceability.py`)**: Keep all join logic pure (zero I/O). Index `trace.requirements` by `req.id`. For each case in `export.cases`:
    - Epics: unique `change.epic` where `change.op in ("added", "modified")` and `change.epic is not None`, sorted by `id`; enrich `title`, `status`, `assignee` (`person_key(row.get("assignee"))`) from `snapshot.rows`.
    - Beads: unique `bead.id` from `req.beads or []`, sorted by `id`; enrich `title`, `status`, `issue_type`, `assignee` (`person_key(row.get("assignee"))`) from `snapshot.rows` (falling back to `bead.title`/`bead.status` from trace when absent in snapshot).
    - Milestones: unique `milestone_of(snapshot, ident)` across all collected epic IDs and bead IDs, resolved to `CaseMilestone(id=mid, title=title_or_mid)` from `snapshot.rows`, sorted by `(title.lower(), id)`.
    - Assignees: sorted unique non-empty strings from `[b.assignee for b in beads] + [e.assignee for e in epics]`.
  - **`by_milestone` counts**: Each case with `milestones` increments each of its milestones' `MilestoneCounts(id=m.id, name=m.title, ...)`; a case with empty `milestones` increments `"No milestone"` (`id=None`). Sort named milestones by `(name.lower(), id)` and append `"No milestone"` last (omitted if 0 cases).
  - **Graceful degradation (`REQ-QA-020`)**: When `trace is None` or `snapshot is None`, set `trace_unavailable = True` and attach empty traceability lists (`[]`) to every case; `counts.by_milestone` is `[]` when `trace_unavailable` is `True`. On `GET /api/qa/trends/{project}?milestone=<id>`, if `trace_unavailable` is `True`, filter with empty `allowed_cases = set()` so `summary.total_runs == 0` and `trace_unavailable == True` with HTTP 200.
  - **Concurrent fetch on cold cache**: In `qa/router.py`, create a small `fetch_pool = ThreadPoolExecutor(max_workers=2, thread_name_prefix="qa-fetch")` inside `build_router`. For `get_cases` and `get_case`, submit `trace_of(entry)` (which catches `RequirementsError` and returns `None`) to `fetch_pool` while running `export_of(entry)` on the calling thread, then join the future so `QaError` propagates as 502 while trace errors degrade cleanly.
  - **`summary` & `volume` (`REQ-QA-022`)**: Compute `volume` over `win.days` (`VolumePoint(date=day, passed=..., failed=...)`), and `summary = TrendsSummary(total_runs=passed + failed, passed=passed, failed=failed, pass_rate=round(passed / total, 3) if total else None, flaky_count=len(flaky_rows), still_failing_count=len(failing_rows), median_fix_seconds=ttf.overall.median_seconds, fixes=ttf.overall.fixes)`.
- **Interfaces**:
  ```python
  # backend/src/gin_console/qa/models.py
  class CaseMilestone(BaseModel):
      id: str
      title: str

  class CaseEpic(BaseModel):
      id: str
      title: str | None = None
      status: str | None = None
      assignee: str | None = None

  class CaseBead(BaseModel):
      id: str
      title: str | None = None
      status: str | None = None
      issue_type: str | None = None
      assignee: str | None = None

  class MilestoneCounts(CaseCounts):
      id: str | None = None

  class VolumePoint(BaseModel):
      date: str
      passed: int
      failed: int

  class TrendsSummary(BaseModel):
      total_runs: int
      passed: int
      failed: int
      pass_rate: float | None
      flaky_count: int
      still_failing_count: int
      median_fix_seconds: float | None
      fixes: int
  ```
  - `CaseRow` adds `milestones: list[CaseMilestone] = Field(default_factory=list)`, `epics: list[CaseEpic] = Field(default_factory=list)`, `beads: list[CaseBead] = Field(default_factory=list)`, `assignees: list[str] = Field(default_factory=list)`.
  - `Counts` adds `by_milestone: list[MilestoneCounts] = Field(default_factory=list)`.
  - `CaseList` and `CaseDetail` add `trace_unavailable: bool = False`.
  - `Trends` adds `summary: TrendsSummary`, `volume: list[VolumePoint]`, `milestones: list[CaseMilestone] = Field(default_factory=list)`, `trace_unavailable: bool = False`.
  - `qa/traceability.py`: `CaseTraceability` dataclass + `build_traceability(export: CaseExport, trace: Trace | None, snapshot: Snapshot | None) -> tuple[dict[str, CaseTraceability], list[CaseMilestone], bool]`.
- **Tests**:
  - `test_qa_traceability.py`:
    - `test_req_qa_020_joins_milestones_epics_beads_assignees`: multi-req join, deduplication, sorted assignees via `person_key`, milestone resolution via `milestone_of`.
    - `test_req_qa_020_unlinked_case_has_empty_lists`: case with no `reqs` yields empty traceability lists.
    - `test_req_qa_020_missing_trace_or_snapshot_marks_unavailable`: `trace=None` or `snapshot=None` returns `trace_unavailable=True` and empty maps.
  - `test_qa_api.py`:
    - `test_req_qa_001_cases_include_traceability_and_by_milestone`: verifies `milestones`, `epics`, `beads`, `assignees`, `counts.by_milestone` including `"No milestone"`, and `trace_unavailable: false`.
    - `test_req_qa_020_trace_failure_degrades_gracefully`: `FakeGin` error returns `200` with all cases, empty traceability, `by_milestone: []`, and `trace_unavailable: true`.
    - `test_req_qa_004_case_detail_includes_traceability`: verifies enriched `milestones`/`epics`/`beads`/`assignees` on `/api/qa/cases/{project}/{id}`.
  - `test_qa_trends.py` & `test_qa_trends_api.py`:
    - `test_req_qa_022_summary_and_volume_across_days`: verifies exact `summary` fields and 7 daily `volume` entries.
    - `test_req_qa_014_milestone_filter_scopes_trends`: `?milestone=m-1` scopes `summary`, `volume`, `pass_rate`, `flaky`, `time_to_fix`, `still_failing` to `m-1`'s cases while returning all project `milestones`.
    - `test_req_qa_020_trends_milestone_under_trace_failure`: trace failure returns `200`, `trace_unavailable: true`, and empty scoped runs when `milestone` is set.

### Track 2: Shared `"tests"` navigation origin in `origin.ts`, `Breadcrumb.tsx`, and `Layout.tsx`
- **Dependencies**: none
- **Requirements**: REQ-UI-057, REQ-UI-072, REQ-UI-073
- **Files**:
  - Modify `frontend/src/app/origin.ts:4-123` (add `"tests"` to `KINDS`, export `testsOriginLabel(search: string): string`)
  - Modify `frontend/src/features/beads/Breadcrumb.tsx:32-53` (add `case "tests":` branch using `testsOriginLabel`)
  - Modify `frontend/src/app/Layout.tsx:39` (update `Tests` `NAV` entry `current` check to include `from === "tests"`)
  - Modify `frontend/src/app/origin.test.ts:1-154` (add `"tests"` origin storage/restore and `testsOriginLabel` tests)
  - Modify `frontend/src/features/beads/Breadcrumb.test.tsx` (add `"From Tests"` breadcrumb tests for Cases filters and Trends tab)
  - Modify `frontend/src/app/Layout.test.tsx:154-191,515-557` (add `"Bead page from Tests"` desktop and 390px `"More"` highlight tests)
- **Provider role**: `frontend`
- **Model:** `sonnet`
- **Why:** bounded cross-cutting UI navigation update across three small files with exact `REQ-UI-057`/`072`/`073` specs and exhaustive TypeScript union safety.
- **Acceptance criteria**:
  - `"tests"` is a valid `OriginKind` stored and restored by `origin.ts`.
  - Opening a bead page with `"tests"` remembered origin renders `"Tests"` / `"Tests, N filters"` / `"Tests › Trends"` in `Breadcrumb` and marks `Tests` (and mobile `"More"`) active in `Layout`.
  - `pnpm -C frontend typecheck`, `pnpm -C frontend lint`, and `pnpm -C frontend test --run src/app/origin.test.ts src/features/beads/Breadcrumb.test.tsx src/app/Layout.test.tsx src/app/style-guard.test.ts` all exit 0.
  - Code review approved with no unresolved findings.
- **Estimated complexity**: low
- **Decisions**:
  - **Shared `"tests"` origin label formatter (`testsOriginLabel(search: string): string` in `origin.ts`)**: Parse `URLSearchParams(search)` without importing `features/qa/` (avoiding circular context dependency from `app/` to `features/qa/`):
    - If `tab === "trends"`: return `"Tests › Trends"` (plus `", N filter(s)"` if `capability` or `milestone` is active).
    - Otherwise count active filters among `capability`, `type`, `result`, `milestone`, `assignee`, non-empty `q`; return `"Tests"` when 0, `"Tests, 1 filter"` when 1, `"Tests, N filters"` when >1.
    - Note: use `" › "` (never middle dot `·`, complying with `REQ-UI-139` / `style-guard.test.ts`).
  - **`Layout.tsx:39`**: Change `current: ({ path }: Place) => path === "/tests" || path.startsWith("/tests/")` to `current: ({ path, from }: Place) => path === "/tests" || path.startsWith("/tests/") || from === "tests"`. Because `Tests` already has `overflow: true`, `moreActive` automatically highlights `"More"` on `<768px`.
- **Interfaces**:
  - `frontend/src/app/origin.ts`:
    ```ts
    const KINDS = ["overview", "beads", "milestone", "my-tasks", "requirements", "tests", "reports"] as const;
    export function testsOriginLabel(search: string): string;
    ```
- **Tests**:
  - `origin.test.ts`: `remembers and restores a tests origin with filters` (`REQ-UI-073`), `formats testsOriginLabel for plain, filtered, and trends queries`.
  - `Breadcrumb.test.tsx`: `shows Tests with filter count when bead opened from filtered Tests page` (`REQ-UI-072`), `shows Tests › Trends when bead opened from Trends tab`.
  - `Layout.test.tsx`: `marks Tests link when bead opened from Tests` (`REQ-UI-057`), `highlights More and marks Tests in popover on phone when bead opened from Tests`.

### Track 3: Frontend QA foundation, Cases tab redesign, and Case Detail breadcrumb & traceability
- **Dependencies**: Tracks 1, 2
- **Requirements**: REQ-QA-010, REQ-QA-011, REQ-QA-021
- **Files**:
  - Create `frontend/src/features/qa/badges.tsx` (`ResultBadge`, `PriorityBadge`)
  - Create `frontend/src/features/qa/StatusKpiStrip.tsx` (6 clickable status KPI cards)
  - Create `frontend/src/features/qa/CaseBreadcrumb.tsx` (top context-aware `<nav aria-label="Breadcrumb">`)
  - Modify `frontend/src/features/qa/api.ts:5-61,76-175` (extend types & lenient-default normalizers for traceability, `by_milestone`, `summary`, `volume`, `milestones`, `trace_unavailable`; add optional `milestone` arg to `fetchTrends`)
  - Modify `frontend/src/features/qa/filters.ts:1-44` (add `milestone` and `assignee` filters, URL serialization, and expanded `q` search across id/title/milestone/bead/assignee)
  - Modify `frontend/src/features/qa/fixtures.ts:5-70` (update helpers with default traceability, `by_milestone`, `summary`, `volume`, `milestones`)
  - Modify `frontend/src/features/qa/CountsTable.tsx:1-68` (replace `text-14` with `text-base`, support `groupKey: "capability" | "type" | "milestone"` + `id` pick value, colored column headers, mini stacked result bar)
  - Modify `frontend/src/features/qa/CaseList.tsx:1-32` (replace `<ul>` with structured desktop table + 390px responsive card stack showing badges, Milestone link(s), Bead & Assignee chip(s) with `+N` overflow)
  - Modify `frontend/src/features/qa/TestsPage.tsx:1-143` (call `rememberOrigin("tests", "/tests", search, project)`, render `StatusKpiStrip`, collapsible tabbed Breakdown, `Milestone` & `Assignee` filters, live match count, `trace_unavailable` notice)
  - Modify `frontend/src/features/qa/CasePage.tsx:1-103` (render `<CaseBreadcrumb>` at top, remove bottom `"All tests"` link, upgrade header with badges, add Traceability panel, frame Preconditions/Steps/Expected cards)
  - Modify `frontend/src/features/qa/LatestRun.tsx:1-74` (add duration when `finished` present, render `ResultBadge` for run & step statuses, refine metadata layout)
  - Modify `frontend/src/features/qa/filters.test.ts` (add `milestone`, `assignee`, and expanded `q` filter tests)
  - Modify `frontend/src/features/qa/TestsPage.test.tsx` (update & add KPI strip, collapsible tabbed breakdown, milestone/assignee filter, traceability table, `trace_unavailable`, and `rememberOrigin` tests)
  - Modify `frontend/src/features/qa/CasePage.test.tsx` (update & add top breadcrumb origin/fallback/mobile, Traceability card, badge header, and duration tests)
- **Provider role**: `frontend`
- **Model:** `sonnet`
- **Why:** bounded frontend redesign of Cases tab and Case Detail within `features/qa/` with clear layout, accessibility, and style-guard constraints.
- **Acceptance criteria**:
  - Zero `text-14` / `text-16`, zero `uppercase`, zero middle dot `·`, and zero `style-guard.test.ts` violations across all touched files.
  - `REQ-QA-010`, `REQ-QA-011`, and `REQ-QA-021` scenarios pass in Vitest; `src/features/jump/load.test.ts` stays green.
  - `pnpm -C frontend typecheck`, `pnpm -C frontend lint`, and `pnpm -C frontend test --run src/features/qa/ src/features/jump/load.test.ts src/app/style-guard.test.ts` all exit 0.
  - Code review approved with no unresolved findings.
- **Estimated complexity**: medium
- **Decisions**:
  - **Additive parsing in `qa/api.ts`**: Normalize `milestones`, `epics`, `beads`, `assignees` (default `[]`), `counts.by_milestone` (default `[]`), `trace_unavailable` (default `false`), and Trends `summary`/`volume`/`milestones` if omitted in older mocks, while validating structure whenever present — guarantees `jump/load.test.ts` and existing fixtures never fail unexpectedly.
  - **Semantic badges (`badges.tsx`)**: Use non-color marks (`✓` passed, `✕` failed, `⊘` blocked, `↻` outdated, `○` not run/other) + soft token backgrounds (`bg-state-ready/12 text-state-ready`, `bg-type-bug/12 text-type-bug`, `bg-state-blocked/12 text-state-blocked`, `bg-state-progress/12 text-state-progress`, `bg-muted text-muted-foreground`), never `uppercase`, `text-xs font-medium`.
  - **Collapsible tabbed Breakdown (`TestsPage.tsx`)**: Use a native `<button aria-expanded={...}>` disclosure header (`Breakdown`) collapsed by default so the Cases table sits immediately visible above the fold; inside, pill buttons switch between `By capability`, `By type`, and `By milestone` (filtering `"No milestone"` via sentinel `milestone=__none__` or matching unlinked cases cleanly).
  - **Milestone filter `"No milestone"`**: When a user clicks a count in the `"No milestone"` row of `By milestone`, set `milestone: "__none__"` (also offered as `"No milestone"` option in the Milestone `<select>` when unlinked cases exist) so unlinked cases are directly filterable.
  - **Responsive Cases display (`CaseList.tsx`)**: Render `<Table>` inside `hidden lg:block` (with `overflow-x-auto` safety) and compact stacked cards inside `lg:hidden`, ensuring zero horizontal overflow at `390px` while keeping all columns scannable on desktop.
  - **`CaseBreadcrumb.tsx`**: Uses `originFor(project, useOrigin())` and maps every `OriginKind` (`"tests"` via `testsOriginLabel(origin.search)`, `"milestone"` via `origin.milestone?.title ?? "Milestones"`, `"requirements"` → `"Requirements"`, `"overview"` → `"Overview"`, `"reports"` → `"Reports"`, `"my-tasks"` → `"My work"`, `"beads"` → `"Beads"`, fallback → `"Tests"` to `testsHref(project)`). Second item (`capability` link) and third item (`caseId` with `aria-current="page"`) carry `hidden sm:inline-flex` matching `REQ-UI-072` / `REQ-QA-021`.
  - **Remembering Tests origin**: `TestsPage` calls `rememberOrigin("tests", "/tests", location.search, project)` inside a `useEffect` whenever `project` or `location.search` changes, so both Case Detail and Bead Detail pages always know the latest Tests filters/tab.
- **Interfaces**:
  ```ts
  // frontend/src/features/qa/api.ts
  export type CaseMilestone = { id: string; title: string };
  export type CaseEpic = { id: string; title: string | null; status: string | null; assignee: string | null };
  export type CaseBead = { id: string; title: string | null; status: string | null; issue_type: string | null; assignee: string | null };
  export type MilestoneCounts = CaseCounts & { id: string | null };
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
  export function fetchTrends(
    project: string,
    days: TrendWindow,
    tz: string,
    capability: string | null,
    milestone?: string | null,
  ): Promise<Trends>;
  ```
  - `CaseFilters` adds `milestone: string | null; assignee: string | null`.
- **Tests**:
  - `filters.test.ts`: `parses and serializes milestone and assignee in URL`, `filters cases by milestone, __none__, assignee, and q across milestone/bead/assignee`.
  - `TestsPage.test.tsx`: `renders 6 clickable KPI cards and toggles result filter` (`REQ-QA-010`), `expands collapsible tabbed breakdown and switches By capability / By type / By milestone`, `renders milestone, bead, and assignee chips with +N overflow and filters by milestone/assignee`, `shows non-blocking trace_unavailable notice while keeping cases visible`, `remembers tests origin on filter change`.
  - `CasePage.test.tsx`: `renders top breadcrumb returning to filtered Tests page` (`REQ-QA-021`), `renders Milestone Readiness origin in breadcrumb`, `defaults breadcrumb to Tests on direct load`, `renders Traceability panel with milestones, epics, beads, assignees, requirements, and bug callout` (`REQ-QA-011`), `renders run duration and ResultBadge on steps`.

### Track 4: Frontend Trends tab redesign (KPI strip, Run Volume chart, Pass Rate legend/tooltips, Milestone filter, descriptive cards)
- **Dependencies**: Track 3
- **Requirements**: REQ-QA-018, REQ-QA-022
- **Files**:
  - Create `frontend/src/features/qa/TrendsKpiStrip.tsx` (5 headline KPI cards with plain-English descriptions)
  - Create `frontend/src/features/qa/RunVolumeChart.tsx` (daily stacked passed/failed Recharts `BarChart` with subtitle and accessible label)
  - Modify `frontend/src/features/qa/PassRateChart.tsx:1-32` (card wrapper, `text-base font-semibold` heading + subtitle, visible color legend, rich tooltip formatting `<rate>% (<passed>/<total>)`)
  - Modify `frontend/src/features/qa/FlakyList.tsx:1-43` (replace `text-14` with `text-base font-semibold`, card wrapper + plain-English explanation, `ResultBadge` on `Last result`)
  - Modify `frontend/src/features/qa/TimeToFix.tsx:1-75` (replace `text-14` with `text-base font-semibold`, card wrapper + plain-English explanation, styled bug badges on `Still failing`)
  - Modify `frontend/src/features/qa/TrendsTab.tsx:1-67` (add `Milestone` `<select>` shared via `filters.milestone`, pass `milestone` to `fetchTrends`, render `TrendsKpiStrip`, `PassRateChart`, `RunVolumeChart`, `trace_unavailable` notice)
  - Modify `frontend/src/features/qa/PassRateChart.test.tsx` (verify legend, subtitle, accessible label, and `<rate>% (<passed>/<total>)` tooltip formatting)
  - Modify `frontend/src/features/qa/TrendsTab.test.tsx` (verify 5 headline KPI cards, `RunVolumeChart`, `Milestone` filter URL sync & fetch params, `trace_unavailable` note, and existing `REQ-QA-019` empty/error states)
- **Provider role**: `frontend`
- **Model:** `sonnet`
- **Why:** bounded frontend work on the Trends tab components building directly on Track 3's `api.ts`, `filters.ts`, and `badges.tsx`.
- **Acceptance criteria**:
  - Zero `text-14` / `text-16` classes remain anywhere in `frontend/src/features/qa/`.
  - `REQ-QA-018` and `REQ-QA-022` scenarios pass in Vitest; `style-guard.test.ts` has zero violations across all QA files.
  - `pnpm -C frontend typecheck`, `pnpm -C frontend lint`, `pnpm -C frontend test --run`, and `pnpm -C frontend build` all exit 0.
  - Code review approved with no unresolved findings.
- **Estimated complexity**: medium
- **Decisions**:
  - **KPI card thresholds (`TrendsKpiStrip.tsx`)**:
    - `Pass rate`: `>= 90%` `--state-ready`, `70–89%` `--state-blocked`, `< 70%` `--type-bug`, `null` muted `"—"`.
    - `Runs executed`: neutral strong foreground with `<passed> passed, <failed> failed` subtitle.
    - `Flaky cases`: `0` `--state-ready`, `> 0` `--state-blocked`.
    - `Median time to fix`: formatted via `formatDuration` (or `"No fix yet"` when `fixes === 0 || median_fix_seconds === null`) with `"over N fix(es)"` subtitle.
    - `Still failing`: `0` `--state-ready`, `> 0` `--type-bug`.
  - **Pass-rate rich tooltip (`PassRateChart.tsx`)**: Store both `rate` (`Math.round(pt.rate * 100)`) and `${row.name}__passed` / `${row.name}__failed` on each chart data row so the custom tooltip formats `<capability>: <pct>% (<passed>/<total>)` cleanly (or `"no runs"` when `null`). Render an explicit accessible color legend above or below the chart inside the card.
  - **Daily Run Volume (`RunVolumeChart.tsx`)**: Recharts `BarChart` wrapped in `<ChartBox height={200}>` with stacked `<Bar dataKey="passed" stackId="runs" fill="var(--state-ready)" />` and `<Bar dataKey="failed" stackId="runs" fill="var(--type-bug)" />`, plus `role="img"` and descriptive `aria-label`.
  - **Milestone filter in `TrendsTab.tsx`**: Populate options from `state.data.milestones` (keeping current `filters.milestone` selected if absent; ignore `"__none__"` when passed to `/api/qa/trends` by mapping it to `null` or showing `"All milestones"` since Trends milestone scoping targets real milestone IDs).
- **Interfaces**:
  - `TrendsKpiStrip({ summary, days }: { summary: TrendsSummary; days: TrendWindow })`
  - `RunVolumeChart({ volume }: { volume: readonly VolumePoint[] })`
- **Tests**:
  - `PassRateChart.test.tsx`: `renders heading, description, legend entries for each capability, and formats tooltip with passed/total counts` (`REQ-QA-018`).
  - `TrendsTab.test.tsx`: `renders 5 headline KPI cards with descriptions and values` (`REQ-QA-022`), `renders daily run volume chart with accessible label`, `selects milestone filter, updates URL, and passes milestone to fetchTrends` (`REQ-QA-018`), `shows trace_unavailable notice without breaking trends`, `preserves REQ-QA-019 empty and error states`.

## Integration
- **Branch**: `feat/gin-console-twg-tests-ux-traceability-trends`
- **Merge strategy**: parallel-then-merge

## Validation
- [ ] `uv --directory backend run ruff check .` passes
- [ ] `uv --directory backend run mypy` passes
- [ ] `uv --directory backend run pytest` passes
- [ ] `pnpm -C frontend typecheck` passes
- [ ] `pnpm -C frontend lint` passes
- [ ] `pnpm -C frontend test --run` passes (including `style-guard.test.ts`)
- [ ] `pnpm -C frontend build` passes
- [ ] Manual / live verification at `127.0.0.1:8700` (and 390px mobile viewport): Cases KPI strip, collapsible breakdown, Milestone/Bead/Assignee columns & filters, Case Detail top breadcrumb & traceability card, Bead opened from Tests breadcrumb/nav highlight, Trends KPI cards, Pass Rate legend/tooltips, Run Volume chart, and Milestone filter

## Notes
- The user may override `Model:` before plan approval.
- Deliverable merge-holds (e.g. "remain open until human-confirmed merge") apply exclusively to the Parent Bead (`gin-console-twg`). Individual track beads must close upon passing tests and code review to unblock downstream dependent tracks.
