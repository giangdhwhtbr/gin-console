# Design: Tests ux traceability trends

Epic: gin-console-twg

## Architecture

All changes stay strictly read-only and inside existing bounded contexts (`qa` backend + frontend, plus small shared origin hooks in `app/origin.ts` and `beads/Breadcrumb.tsx` / `Layout.tsx`), requiring zero changes to `gin-qa`, `gin-workflow`, or ADRs.

### Backend (`backend/src/gin_console/qa/`)
- **`qa/traceability.py` (new pure module, zero I/O):**
  - `build_traceability(export: CaseExport, trace: Trace | None, snapshot: Snapshot | None) -> TraceabilityMap`
  - Indexes `trace.requirements` by `req.id`. For each case's `reqs`:
    - Collects unique `change.epic` (`op in ("added", "modified")`, non-null) and resolves `title`, `status`, `assignee` from `snapshot.rows`.
    - Collects unique `bead.id` from `req.beads` and resolves `title`, `status`, `issue_type`, `assignee` (via `beads.definitions.person_key` or raw string) from `snapshot.rows`.
    - Resolves unique milestone ancestors across collected epics and beads using `beads.milestones.milestone_of(snapshot, ident)`, mapped to `{id, title}` from `snapshot.rows`, sorted by `(title.lower(), id)`.
    - Deduplicates and sorts non-empty assignees across collected beads and epics.
  - Exposes `available_milestones(trace_map)` and `cases_for_milestone(trace_map, milestone_id)` for Trends filtering.
- **`qa/models.py`:**
  - Add `CaseMilestone(id, title)`, `CaseEpic(id, title, status, assignee)`, `CaseBead(id, title, status, issue_type, assignee)`.
  - Extend `CaseRow` (and thus `CaseDetail`) with `milestones`, `epics`, `beads`, `assignees` (default empty lists) and `CaseList` / `CaseDetail` with `trace_unavailable: bool = False`.
  - Extend `Counts` with `by_milestone: list[MilestoneCounts]` (`id: str | None`, `name`, result counts, `total`).
  - Extend `Trends` with `summary: TrendsSummary`, `volume: list[VolumePoint]`, `milestones: list[CaseMilestone]`, and `trace_unavailable: bool = False`.
- **`qa/service.py` & `qa/trends.py`:**
  - `build_list` and `case_detail` accept optional `TraceabilityMap` + `trace_unavailable` flag and compute `counts.by_milestone` (using `"No milestone"` with `id=None` for unlinked cases when non-empty).
  - `build_trends` accepts optional `allowed_cases: set[str] | None`, `milestones`, and `trace_unavailable`, computes `summary` and daily `volume`, and scopes all sections (`pass_rate`, `flaky`, `time_to_fix`, `still_failing`, `summary`, `volume`) to the milestone's cases when `milestone` is given.
- **`qa/router.py`:**
  - Reuses the existing 60s `traces` `KeyedCache` and in-memory `snapshots` `SnapshotStore`.
  - Adds a small 2-worker `ThreadPoolExecutor` helper to fetch `export_of(entry)` and `trace_of(entry)` concurrently on cold cache, catching `RequirementsError` / `BeadsError` to set `trace_unavailable = True` without failing `GET /api/qa/cases`, `GET /api/qa/cases/{project}/{id}`, or `GET /api/qa/trends/{project}`.

### Frontend (`frontend/src/features/qa/`, `frontend/src/app/`, `frontend/src/features/beads/`)
- **Shared visual primitives (`features/qa/badges.tsx`):**
  - `ResultBadge` and `PriorityBadge` using semantic CSS tokens (`--state-ready`, `--type-bug`, `--state-blocked`, `--state-progress`, `--state-deferred`) paired with non-color glyphs, obeying `REQ-UI-137` and `REQ-UI-139` (no `uppercase`, no `·`, no `underline`, only valid font sizes).
- **Origin & Breadcrumbs (`app/origin.ts`, `beads/Breadcrumb.tsx`, `app/Layout.tsx`, `qa/CaseBreadcrumb.tsx`):**
  - Add `"tests"` to `OriginKind`; `TestsPage` calls `rememberOrigin("tests", "/tests", search, project)`.
  - Format `"tests"` labels consistently in both `Breadcrumb.tsx` and `CaseBreadcrumb.tsx` (`"Tests"`, `"Tests › Trends"`, `"Tests, N filters"`), and highlight `Tests` / `"More"` in `Layout.tsx` when viewing a bead opened from Tests.
- **Cases tab (`TestsPage.tsx`, `StatusKpiStrip.tsx`, `CountsTable.tsx`, `CaseList.tsx`, `filters.ts`):**
  - `filters.ts` adds `milestone: string | null` and `assignee: string | null` to `CaseFilters` (URL-synced) and updates `filterCases` to filter by milestone ID, assignee, and expanded `q` search.
  - `StatusKpiStrip` renders 6 clickable status cards with semantic accents and pass rate.
  - Collapsible tabbed Breakdown wraps upgraded `CountsTable` (`By capability` | `By type` | `By milestone`) with proportional result bar per row.
  - `CaseList` renders a structured desktop table and responsive 390px card list with `ResultBadge`, `PriorityBadge`, Milestone links, and Bead/Assignee chips (`+N` overflow).
- **Case Detail (`CasePage.tsx`, `LatestRun.tsx`):**
  - Renders `<CaseBreadcrumb>` at top (removing bottom `"All tests"` link), upgraded badge-led header, Traceability card, framed specification cards (`Preconditions`, `Steps`, `Expected results`), and badge-styled `LatestRun`.
- **Trends tab (`TrendsTab.tsx`, `TrendsKpiStrip.tsx`, `PassRateChart.tsx`, `RunVolumeChart.tsx`, `FlakyList.tsx`, `TimeToFix.tsx`):**
  - Adds `Milestone` `<select>` shared with Cases tab.
  - Adds `TrendsKpiStrip` (5 cards with plain-English descriptions), `PassRateChart` legend + `<rate>% (<passed>/<total>)` tooltip, new `RunVolumeChart` (stacked passed/failed `BarChart`), and descriptive card wrappers on `FlakyList` and `TimeToFix`.

## Data Flow

- Cases list, traceability join, case detail, and breadcrumb flow: [case-run-activity.md](../../specs/qa/diagrams/case-run-activity.md) (`Use case: review-test-results`).
- Trends window/capability/milestone scoping, summary/volume computation, and descriptive display: [trends-activity.md](../../specs/qa/diagrams/trends-activity.md) (`Use case: review-test-trends`).

## Error Handling

- **Source isolation (`REQ-QA-002`):** `gin-qa` failures continue returning `502` with `{error, cause}` (`missing` / `outdated` / `null`) and preserve exact `REQ-QA-013` / `REQ-QA-019` UI states.
- **Traceability degradation (`REQ-QA-020`):** If `gin specs trace` fails/times out or `.beads/issues.jsonl` cannot be read, QA endpoints return `200` with empty traceability fields and `trace_unavailable: true`; the frontend renders a muted non-blocking banner (*"Milestone and bead links are currently unavailable."*) while keeping all cases and runs accessible.
- **Milestone filter under degraded trace:** `GET /api/qa/trends/{project}?milestone=<id>` returns `200` with empty scoped runs (`summary.total_runs = 0`) and `trace_unavailable: true` rather than crashing.
- **Session storage failure (`REQ-UI-073`):** `origin.ts` retains the existing in-memory fallback when `sessionStorage` throws, so breadcrumbs still work for the visit.

## Testing

- **Backend (`uv --directory backend run pytest`):**
  - `tests/test_qa_traceability.py`: unit tests for `build_traceability` (multi-req, multi-milestone, multi-bead, deduplicated sorted assignees, unlinked cases, `by_milestone` counts, missing snapshot/trace).
  - `tests/test_qa_router.py`: concurrent `export`+`trace` fetch, `trace_unavailable: true` fallback on trace/snapshot error, `CaseDetail` traceability fields, and `Trends` `?milestone=` filtering + `summary` + `volume`.
  - `tests/test_qa_trends.py`: `summary` and daily `volume` calculation edge cases (zero runs, single failure, open streaks, milestone scoping).
- **Frontend (`pnpm -C frontend test --run`):**
  - `src/features/qa/filters.test.ts`: `milestone` & `assignee` URL serialization and `filterCases` matching.
  - `src/features/qa/TestsPage.test.tsx`, `CaseList.test.tsx`, `CountsTable.test.tsx`: KPI strip click-to-filter, collapsible tabbed breakdown, traceability columns/chips, `trace_unavailable` banner.
  - `src/features/qa/CasePage.test.tsx` & `CaseBreadcrumb.test.tsx`: top breadcrumb return to filtered Tests / Trends / Milestone / Requirements / direct URL fallback, traceability panel links, semantic badges.
  - `src/features/qa/TrendsTab.test.tsx`: 5 KPI cards, `PassRateChart` legend & count tooltips, `RunVolumeChart`, milestone filter URL sync.
  - `src/app/origin.test.ts`, `src/features/beads/Breadcrumb.test.tsx`, `src/app/Layout.test.tsx`: `"tests"` origin persistence, Bead breadcrumb label, and Main nav / mobile `"More"` highlight.
  - `src/app/style-guard.test.ts`: verify zero violations across all new and edited frontend files.
- **Static checks:** `ruff check .`, `mypy`, `pnpm -C frontend typecheck`, `pnpm -C frontend lint`, `pnpm -C frontend build`.

## Open Technical Questions
