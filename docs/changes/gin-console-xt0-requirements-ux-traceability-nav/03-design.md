# Design: Requirements ux traceability nav

Epic: gin-console-xt0

## Architecture

All changes stay strictly read-only inside the `requirements` bounded context (`backend/src/gin_console/requirements/` + `frontend/src/features/requirements/`), plus passing `snapshots` into `build_requirements_router` in `backend/src/gin_console/app.py`. Zero new CLIs, zero new caches, and zero changes to `docs/specs/ui/spec.md`.

### Backend (`backend/src/gin_console/requirements/`, `app.py`)
- **`app.py` (`build_requirements_router` call):** Pass the existing in-memory `snapshots: SnapshotStore` (same as `milestones`, `qa`, and `reports`).
- **`requirements/traceability.py` (new pure module, zero I/O):**
  - Reuses `beads.milestones.milestone_of` and `beads.definitions.person_key`.
  - `enrich_requirement(row, snapshot) -> RequirementRow`: attaches `assignee` onto each `BeadRef` (when `beads` is not `None`), resolves unique ancestor `milestones: list[MilestoneLink]` (`{id, title}`, sorted by `(title.lower(), id)`) across linked bead IDs and `added`/`modified` change epics, and collects deduplicated sorted non-empty `assignees: list[str]`.
  - `enrich_change(epic, snapshot) -> tuple[MilestoneLink | None, str | None]`: resolves `milestone` and `assignee` for a change folder's `epic`.
- **`requirements/models.py`:**
  - Add `MilestoneLink(id: str, title: str)`.
  - Extend `BeadRef` with `assignee: str | None = None`.
  - Extend `RequirementRow` with `milestones: list[MilestoneLink] = Field(default_factory=list)` and `assignees: list[str] = Field(default_factory=list)`.
  - Extend `RequirementList` and `ChangeList` with `snapshot_unavailable: bool = False`.
  - Extend `ChangeFolder` (inherited by `ChangeRow` and `ChangeContent`) with `milestone: MilestoneLink | None = None` and `assignee: str | None = None`.
- **`requirements/service.py` & `requirements/router.py`:**
  - `snapshot_of(entry) -> Snapshot | None` catches `(BeadsError, RecursionError)` and returns `None`, setting `snapshot_unavailable = True` without failing any endpoint.
  - `build_list`, `build_changes`, and `read_change` pass `snapshot` through `traceability.py`.

### Frontend (`frontend/src/features/requirements/`)
- **Visual primitives (`badges.tsx`):**
  - `RequirementStatusBadge` (`covered`, `failing`, `building`, `untested`, `unknown`, `removed`), `SignoffBadge` (`current`, `changed`, `waived`, `unknown version`, `none`), and `DiffCountBadges` (`+added`, `~modified`, `-removed`) using semantic CSS tokens + non-color glyphs, strictly complying with `REQ-UI-137` and `REQ-UI-139`.
  - Reuses `ResultBadge` from `@/features/qa/badges` on linked test cases inside `RequirementDetails`.
- **Context-aware breadcrumbs (`RequirementsBreadcrumb.tsx` + origin preservation in `RequirementsPage.tsx`):**
  - Captures any incoming non-requirements `originFor(project, getOrigin())` before `RequirementsPage` writes `"requirements"` origin when landing directly on `?req=<id>` or `/requirements/changes/<folder>`, so the breadcrumb can return straight to Tests / Milestone Readiness / Overview / Beads.
  - Stores the last Changes query string in session state so `ChangePage`'s `"Changes"` crumb preserves active Changes filters.
  - Updates `rememberOrigin("requirements", pathname, search, project)` when browsing Requirements sections/filters so Beads opened from Requirements keep `"Requirements"` in `BeadDetailPage` (`REQ-UI-072`/`073`).
- **Matrix (`MatrixKpiStrip.tsx`, `MatrixSection.tsx`, `MatrixTable.tsx`, `RequirementDetails.tsx`, `filters.ts`):**
  - `filters.ts` adds `milestone` (`NO_MILESTONE = "__none__"` supported), `assignee`, and expanded `q` search (matching id, title, milestone, assignee) for Matrix, plus `parseChangeFilters` / `withChangeFilters` / `matchingChanges` for Changes.
  - `MatrixKpiStrip`: 6 clickable status cards (`Total`, `Covered` with `%`, `Failing`, `Untested`, `Building`, `Unknown`).
  - `MatrixTable`: collapsible capability cards with progress bar + desktop `<Table>` (`hidden lg:block`) + responsive mobile cards (`lg:hidden`).
  - `RequirementDetails`: rendered in a sticky right split panel at `lg+` (`lg:grid-cols-[minmax(0,1fr)_28rem] xl:grid-cols-[minmax(0,1fr)_32rem]`, using `SIDE_PANEL` from `@/features/beads/side-panel`), with top `<RequirementsBreadcrumb>`, `Given`/`When`/`Then` scenario pills, Traceability card, and `ResultBadge` links to `/tests/<project>/<id>`.
- **Changes (`ChangesSection.tsx`, `ChangePage.tsx`):**
  - Summary count bar + URL-synced filter bar (`Milestone`, `Assignee`, `Sign-off`, `q`) + structured Open/Archived cards with status pill, `SignoffBadge`, `DiffCountBadges`, and Milestone/Epic/Assignee chips.
  - `ChangePage` adds top `<RequirementsBreadcrumb>`, metadata header card (title, status pill, sign-off badge, milestone/epic/assignee), document tabs, and card-framed `<MarkdownView>`.
- **Mockups (`MockupsSection.tsx`):**
  - Two-column desktop split (`lg:flex-row`) with scrollable capability-grouped selector list on the left (`lg:w-80 xl:w-96 shrink-0`) and live preview panel on the right (header, `REQ-*` pills, `"Open in a new tab"`, description, HTML tabs + sandboxed `<MockupFrame>`, images).
- **Additive parser compatibility (`api.ts`):**
  - Default omitted additive fields (`milestones ?? []`, `assignees ?? []`, `milestone ?? null`, `assignee ?? null`, `snapshot_unavailable ?? false`) while strictly validating when present so `features/jump/load.test.ts` and legacy fixtures stay green.

## Data Flow

- Matrix trace, snapshot enrichment, filtering, sticky details panel, and breadcrumb return flow: [matrix-activity.md](../../specs/requirements/diagrams/matrix-activity.md) (`Use case: trace-a-requirement`).
- Changes list, snapshot enrichment, filtering, `ChangePage` breadcrumb, and document tabs: [changes-activity.md](../../specs/requirements/diagrams/changes-activity.md) (`Use case: read-a-change`).

## Error Handling

- **Source isolation (`REQ-REQUIREMENTS-005`):** `gin specs trace` / `gin specs reqs` failures keep returning `502` with `{error, cause}` (`outdated` / `schema` / `null`) and preserve exact `REQ-REQUIREMENTS-019` UI states.
- **Snapshot degradation (`REQ-REQUIREMENTS-020`):** Missing or unreadable `.beads/issues.jsonl` returns `200` with empty `milestones`/`assignees` (or `null` on changes) and `snapshot_unavailable: true`; Matrix and Changes show a muted non-blocking banner (*"Milestone and assignee links are currently unavailable."*) while keeping all rows visible.
- **Scenarios error (`REQ-REQUIREMENTS-015`):** Failing scenario fetches keep showing the requirement header, breadcrumb, traceability, beads, cases, and test files alongside `"Scenarios could not be loaded"`.

## Testing

- **Backend (`uv --directory backend run pytest`):**
  - `tests/test_requirements_traceability.py`: unit tests for `enrich_requirement` and `enrich_change` (`milestone_of`, `person_key`, multi-milestone sorting, `snapshot=None`).
  - `tests/test_requirements_api.py` (and `test_requirements_changes_api.py` if split): verify enriched payloads on `/api/requirements`, `/api/requirements/changes`, `/api/requirements/changes/{project}/{change}`, plus `snapshot_unavailable: true` fallback when snapshot is missing/unreadable.
- **Frontend (`pnpm -C frontend test --run`):**
  - `src/features/requirements/filters.test.ts`: Matrix & Changes URL filter parsing/serialization and matching.
  - `src/features/requirements/RequirementsPage.test.tsx` (and component tests): KPI strip click-to-filter, collapsible capability cards, Milestone/Assignee filters, `snapshot_unavailable` banner, sticky split `RequirementDetails` with internal and external (`Tests`, `Milestone`) breadcrumbs, `ChangesSection` cards & filters, `ChangePage` top breadcrumb & metadata card, `MockupsSection` two-column live-preview split.
  - `src/features/jump/load.test.ts` (additive compatibility) and `src/app/style-guard.test.ts` (zero violations in `features/requirements/`).
- **Static checks:** `ruff check .`, `mypy`, `pnpm -C frontend typecheck`, `pnpm -C frontend lint`, `pnpm -C frontend build`.

## Open Technical Questions
