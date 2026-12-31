# Design: Overall burndown

Epic: gin-console-5tj

## Architecture

### Backend (`backend/src/gin_console/reports/`)
- **`burndown.py`** (new): Pure snapshot-based builder `build_burndown(beads, *, now)` returning `BurndownReport`.
  - Reuses `list_milestones`, `Tree`, `bead_key`, `day_of`, `workdays` from `reports/scope.py`, `milestone_on` and `points_on` from `reports/history.py`, and `_done_share` / `first_day` from `reports/status.py` (or a small shared helper extracted inside `reports/` so `status.py` and `burndown.py` share one implementation of `first_day` and `done_share`).
  - Iterates working days from `project_start` to `last_day` to produce `series`, computes `summary` (burn rate, needed rate, projected finish date via working-day stepping, overflow days), per-milestone `milestones[]` (current scope/burned/remaining plus `projected_burn` and `projected_remaining_at_end`), and transparency counts (`undated_milestones`, `unestimated_epics`, `unassigned_points`).
- **`models.py`**: Add Pydantic models `BurndownDay`, `BurndownSummary`, `BurndownMilestone`, and `BurndownReport`.
- **`router.py`**: Add `burndown = KeyedCache[str, BurndownReport](TTL, clock)` (appended to `on_refresh`) and `GET /api/reports/burndown` using `find(request, project)` and `beads_of(entry)`.

### Frontend (`frontend/src/features/reports/`)
- **`sections.ts`**: Add `"burndown"` after `"velocity"` in `ReportSection`, `SECTIONS`, and `SECTION_LABELS`.
- **`headlines.ts`**: Add `burndownHeadline(report)` formatting `"<remaining> of <scope> pts left"` (with warning icon when `overflow_days > 0` or open past `project_end`) or `"All <scope> pts burned"`.
- **`ReportsView.tsx`**: Fetch `GET /api/reports/burndown?project=<p>` once per project and refresh (same lifecycle as `Milestones` list), pass its data/loading/error/retry props to `BurndownSection` and `burndownHeadline` to the section links/sidebar.
- **`burndown/`** (new folder):
  - `burndownApi.ts`: TypeScript types matching `BurndownReport` and `fetchBurndown(project, signal)` helper.
  - `BurndownFigures.tsx`: 5-figure KPI grid (`Total scope`, `Burned`, `Remaining`, `Burn rate`, `Projected finish`) reusing `Figures` / `Tooltip` patterns from `status/StatusFigures.tsx`.
  - `BurndownChart.tsx`: Pure `buildBurndownSeries(...)` helper + Recharts `ComposedChart` rendering `Remaining`, `Ideal pace`, `Forecast`, `Today` line, milestone `end` markers (selected milestone emphasized), overflow `ReferenceArea`, legend, accessible label, and hover/focus tooltip.
  - `MilestoneForecastTable.tsx`: Table of dated milestones with links to milestone views, status glyphs, actuals, and forecasted burn/remaining columns, highlighting the selected scope milestone with `aria-current="true"`.
  - `BurndownSection.tsx`: Orchestrates states (loading, error+Retry, empty states), figures, transparency notes, chart, and table.

## Data Flow

See [`docs/specs/reports/diagrams/burndown-section-activity.md`](../../specs/reports/diagrams/burndown-section-activity.md) (use case [`track-project-burndown`](../../specs/reports/use-cases/track-project-burndown.md)).

## Error Handling

- **Invalid/unauthorized project (`404`)**: Handled by `find(request, project)` before touching the cache or snapshot.
- **Unreadable or deeply nested snapshot (`502`)**: Catches `BeadsError` and `RecursionError`, returns `{"error": message}` without caching so the next request or Retry re-reads disk.
- **Malformed epic history (`milestone_moves`, `points_history`)**: Handled defensively by `reports/history.py` (falls back to current parent/points without failing the report).
- **Zero burn rate / pre-start / zero scope**: Returns `null` for `burn_rate` (pre-start) or `forecast_finish` / `projected_burn` / `projected_remaining_at_end` (when `burn_rate == 0`), avoiding division by zero; frontend omits the Forecast line and displays clear empty-state copy.
- **Stale responses on project switch**: Frontend uses `AbortController` / request-key guard so an earlier project's response never overwrites the current project's view.

## Testing

- **Backend (`backend/tests/test_reports_burndown.py`)**:
  - Unit tests for `build_burndown`: multi-milestone daily series, track-level partial burn, mid-project epic additions and re-estimates (`milestone_moves`, `points_history`), weekend closes, burn rate and `forecast_finish` with and without overflow, `burn_rate == 0`, pre-start, all-closed milestones, per-milestone `projected_burn` and `projected_remaining_at_end`, and `undated_milestones` / `unestimated_epics` / `unassigned_points`.
  - Router tests via `TestClient` with snapshot fakes: 200 payload shape, 60s caching and `POST /api/refresh` invalidation, 404 for unknown/`all`/unauthorized project, 502 uncached on unreadable snapshot.
- **Frontend (`frontend/src/features/reports/burndown/*.test.tsx` and updated report tests)**:
  - Unit tests for `buildBurndownSeries`, tooltip formatting, and `burndownHeadline`.
  - Component tests for `BurndownSection` (figures, warning colors, transparency notes, chart markers/wash, milestone table highlight, loading/error+Retry, no-milestones, not-started, zero-scope, stale-response guard).
  - Updated `sections.test.tsx`, `headlines.test.ts`, and `ReportsPage.test.tsx` for `/reports/burndown` routing and headline integration.
- **Quality gates**: `uv --directory backend run pytest`, `ruff check .`, `mypy`, `pnpm -C frontend test --run`, `typecheck`, `lint`, `build`.

## Open Technical Questions
