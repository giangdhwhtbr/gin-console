# Plan: Requirements UX, traceability, and navigation

- **Goal**: Upgrade the Requirements (`/requirements/matrix`, `/requirements/changes`, `/requirements/changes/<folder>`, `/requirements/mockups`) experience with in-memory Beads `SnapshotStore` Milestone/Assignee enrichment (zero extra CLI calls), fixed typography and semantic status/sign-off/diff badges, a clickable Matrix status KPI strip with collapsible capability cards and Milestone/Assignee filters, a sticky right `RequirementDetails` side panel with top context-aware breadcrumbs, structured Open/Archived Changes cards and `ChangePage` breadcrumbs, and a two-column live-preview Mockups split.
- **Architecture**: Strictly read-only changes inside `backend/src/gin_console/requirements/` (plus injecting `snapshots` in `app.py`) and `frontend/src/features/requirements/`. Reuses `beads.milestones.milestone_of`, `beads.definitions.person_key`, `features/beads/side-panel.ts` (`SIDE_PANEL`), `features/qa/badges.tsx` (`ResultBadge`), and `app/origin.ts`. Zero new CLIs, caches, or UI dependencies.
- **Tech Stack**: Python 3.12, FastAPI, Pydantic v2, pytest, ruff, mypy (strict); React 19, TypeScript, Tailwind CSS 4, lucide-react, Vitest + Testing Library, ESLint.
- **Global Constraints**:
  - Read-only console: never mutate projects, specs, changes, mockups, or Beads; never modify `gin-workflow` or read `git log`.
  - Preserve `REQ-REQUIREMENTS-005` source isolation: unreadable `.beads/issues.jsonl` degrades gracefully (`200` + empty milestones/assignees + `snapshot_unavailable: true`).
  - Preserve `REQ-REQUIREMENTS-010` / `REQ-REQUIREMENTS-011` mockup security headers and `<iframe sandbox="allow-scripts">` isolation, plus `REQ-REQUIREMENTS-019` empty/error strings.
  - Additive API & TypeScript contract: existing consumers (`frontend/src/features/jump/load.ts`, `load.test.ts`, `App.test.tsx`) remain 100% compatible without edits.
  - Comply strictly with `frontend/src/app/style-guard.test.ts` (`REQ-UI-137` allowed type scale `12, 13, 14, 16, 20, 28, 40px`, `REQ-UI-139` zero `uppercase`, zero `·`, zero non-dotted `underline`).
  - Zero horizontal page scroll at `390px` viewport across Matrix, Changes, ChangePage, and Mockups.

## Objective
Deliver epic `gin-console-xt0` across four cleanly scoped, two-wave parallelizable tracks so BAs, leads, and developers can scan requirement coverage at a glance, filter requirements and changes by milestone and assignee, inspect requirement details without losing scroll context, navigate back via context-aware breadcrumbs, and browse mockups side-by-side.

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
- **Problem statement**: Requirements pages currently use 7 undefined `text-14`/`text-16` heading classes, render statuses/sign-offs/diff counts/case results in plain black text, slam `RequirementDetails` inline above all capability tables with no breadcrumb, provide no breadcrumb or back link on `ChangePage`, put the selected mockup preview at the bottom of `MockupsSection`, and lack Milestone/Assignee traceability.
- **Success criteria**:
  - `GET /api/requirements`, `GET /api/requirements/changes`, and `GET /api/requirements/changes/{project}/{change}` return snapshot-enriched `milestones`, `assignees`, `milestone`, and `assignee` (and `snapshot_unavailable: true` on missing/unreadable snapshot) with zero extra CLI invocations.
  - Matrix renders 6 clickable status KPI cards (with coverage `%`), collapsible capability cards with colored badges and Milestone/Assignee filters, and a sticky right `RequirementDetails` panel (`>=1024px`) with a top context-aware breadcrumb and `ResultBadge` links to `/tests/<project>/<id>`.
  - Changes renders Open/Archived summary counts, URL-synced filters (`milestone`, `assignee`, `signoff`, `q`), structured cards with `SignoffBadge` and `DiffCountBadges`, and `ChangePage` renders a top context-aware breadcrumb and metadata header card.
  - Mockups renders a two-column live-preview split (`>=1024px`) and clean stack (`<1024px`).
  - All backend (`ruff`, `mypy`, `pytest`) and frontend (`typecheck`, `lint`, `test --run`, `style-guard.test.ts` on touched files, `build`) checks pass.
- **Constraints**:
  - Keep additive fields optional on `api.ts` types (`Requirement`, `BeadRef`, `ChangeFolder`, `RequirementList`, `ChangeList`) and allow omitted keys in runtime guards (normalizing defaults) so `jump/load.test.ts` and inline test fixtures keep compiling and passing.
  - Preserve `REQ-UI-072`/`REQ-UI-073` `"Requirements"` origin when navigating from Requirements to Beads while avoiding overwriting an incoming external origin (`"tests"`, `"milestone"`, etc.) on initial landing at `?req=` or `/requirements/changes/:folder`.
- **Non-goals**:
  - BA and Tester per-person KPI dashboards (Sub-project 3).
  - Changes to `gin-workflow`, `docs/specs/ui/spec.md`, or mockup CSP/sandbox policies.

## Approach Options
### Option 1: Pass existing in-memory `SnapshotStore` to `requirements` router + bounded frontend redesign
- **Summary**: Inject `snapshots: SnapshotStore` into `build_requirements_router` (`app.py:210`), add pure `requirements/traceability.py`, and redesign `frontend/src/features/requirements/` in place keeping all existing URL routes compatible.
- **Pros**: Zero extra CLI calls or caches; reuses `milestone_of` and `person_key` with zero duplicated logic; graceful `snapshot_unavailable: true` fallback; zero breakage to Global Search, Tests, or Readiness links.
- **Cons**: Requires passing `snapshots` in `app.py` and adding additive optional fields to `requirements/models.py` and `requirements/api.ts`.

### Option 2: Client-side join via `/api/beads?closed=1`
- **Summary**: Keep backend `requirements` untouched and fetch all closed beads in the browser to join milestones and assignees.
- **Pros**: Zero backend changes.
- **Cons**: Transfers full closed-beads payload on every Requirements load and duplicates `milestone_of` / `person_key` logic in TypeScript.

### Recommended Approach
- **Selected option**: Option 1
- **Rationale**: Matches confirmed `03-design.md`, follows the exact pattern of `milestones`, `qa`, and `reports` routers, adds zero latency, and keeps domain rules in one place.

## Scope
- **In scope**:
  - Backend `app.py` (`snapshots` arg) and `backend/src/gin_console/requirements/{traceability.py,models.py,service.py,router.py}` + tests.
  - Frontend `frontend/src/features/requirements/*` (badges, breadcrumbs, API types/parsers, filters, fixtures, `RequirementsPage`, `MatrixKpiStrip`, `MatrixSection`, `MatrixTable`, `RequirementDetails`, `ChangesSection`, `ChangePage`, `MockupsSection`) + tests.
- **Out of scope**:
  - `frontend/src/app/origin.ts`, `Layout.tsx`, `BeadDetailPage`/`Breadcrumb.tsx`, `features/qa/`, `features/reports/`, and `docs/specs/ui/spec.md`.

## Execution Strategy

```yaml
execution_strategy:
  mode: worker
  workers:
    mode: parallel
  rationale: Two clean parallel waves with zero file overlap: Wave 1 runs Track 1 (backend requirements snapshot enrichment) and Track 2 (frontend requirements foundation, badges, filters, breadcrumbs/origin) concurrently; Wave 2 runs Track 3 (Matrix + sticky RequirementDetails) and Track 4 (Changes + ChangePage + Mockups split) concurrently on top of Tracks 1-2.
```

## Tasks

### Track 1: Backend in-memory Beads snapshot enrichment for Requirements and Changes
- **Dependencies**: none
- **Requirements**: REQ-REQUIREMENTS-001, REQ-REQUIREMENTS-007, REQ-REQUIREMENTS-008, REQ-REQUIREMENTS-020
- **Files**:
  - Create `backend/src/gin_console/requirements/traceability.py`
  - Modify `backend/src/gin_console/requirements/models.py:29-32,77-95,124-146` (add `MilestoneLink`, `BeadRef.assignee`, `RequirementRow.milestones`/`assignees`, `RequirementList.snapshot_unavailable`, `ChangeFolder.milestone`/`assignee`, `ChangeList.snapshot_unavailable`)
  - Modify `backend/src/gin_console/requirements/service.py:45-73,84-106` (enrich `RequirementRow` in `build_list` and `ChangeRow` in `build_changes` via `traceability.py`)
  - Modify `backend/src/gin_console/requirements/router.py:44-105` (accept `snapshots: SnapshotStore`, add `snapshot_of` catching `(BeadsError, RecursionError)`, enrich `get_requirements`, `get_changes`, `get_change`)
  - Modify `backend/src/gin_console/app.py:209-213` (pass `snapshots` to `build_requirements_router`)
  - Create `backend/tests/test_requirements_traceability.py`
  - Modify `backend/tests/test_requirements_api.py:24-180` (add snapshot enrichment and `snapshot_unavailable` API tests for `GET /api/requirements`)
  - Modify `backend/tests/test_requirements_files_api.py:51-180` (add snapshot enrichment and `snapshot_unavailable` API tests for `GET /api/requirements/changes` and `GET /api/requirements/changes/{project}/{change}`)
- **Provider role**: `backend`
- **Model:** `sonnet`
- **Why:** bounded backend enrichment reusing `SnapshotStore`, `milestone_of`, and `person_key` with strict mypy types and graceful fallback.
- **Acceptance criteria**:
  - `REQ-REQUIREMENTS-001`, `REQ-REQUIREMENTS-007`, `REQ-REQUIREMENTS-008`, and `REQ-REQUIREMENTS-020` scenarios pass in `backend/tests/`.
  - Existing `test_requirements*.py` tests remain green without requiring `.beads/issues.jsonl`.
  - `uv --directory backend run ruff check .`, `uv --directory backend run mypy`, and `uv --directory backend run pytest tests/test_requirements*.py` all exit 0.
  - Code review approved with no unresolved findings.
- **Estimated complexity**: low
- **Decisions**:
  - **Pure enrichment (`requirements/traceability.py`)**: Zero I/O. Reuse `beads.milestones.milestone_of` and `beads.definitions.person_key`.
    - `_text(row, key)`: returns stripped non-empty string or `None`.
    - `enrich_beads(beads: list[BeadRef] | None, snapshot: Snapshot | None) -> list[BeadRef] | None`: when `beads is None`, return `None`; when `snapshot is None`, return `beads` unchanged; else attach `assignee=person_key(_text(snap_row, "assignee"))`.
    - `requirement_traceability(beads: list[BeadRef] | None, changes: list[ChangeRef], snapshot: Snapshot | None) -> tuple[list[MilestoneLink], list[str]]`: if `snapshot is None`, return `([], [])`. Collect IDs from `[b.id for b in (beads or [])]` plus `[c.epic for c in changes if c.op in ("added", "modified") and c.epic is not None]`. Resolve unique `milestone_of(snapshot, ident)` -> `MilestoneLink(id=mid, title=_text(snapshot.rows.get(mid), "title") or mid)`, sorted by `(m.title.lower(), m.id)`. Resolve deduplicated sorted non-empty `person_key` assignees across those same bead and epic IDs.
    - `change_traceability(epic: str | None, snapshot: Snapshot | None) -> tuple[MilestoneLink | None, str | None]`: if `epic is None` or `snapshot is None`, return `(None, None)`. Resolve `mid = milestone_of(snapshot, epic)` and `assignee = person_key(_text(snapshot.rows.get(epic), "assignee"))`.
  - **Router `snapshot_of`**: Identical to `qa/router.py:70-75`, catching `(BeadsError, RecursionError)` -> `None`. When `snapshot is None`, `snapshot_unavailable = True` on `RequirementList` and `ChangeList`.
  - **`get_change` (`ChangeContent`)**: After `read_change(root, change)` returns content, enrich `milestone` and `assignee` via `change_traceability(content.epic, snapshot_of(entry))` using `model_copy(update=...)`.
- **Interfaces**:
  ```python
  # backend/src/gin_console/requirements/models.py
  class MilestoneLink(BaseModel):
      id: str
      title: str

  class BeadRef(BaseModel):
      id: str
      title: str
      status: str
      assignee: str | None = None
  ```
  - `RequirementRow` adds `milestones: list[MilestoneLink] = Field(default_factory=list)`, `assignees: list[str] = Field(default_factory=list)`.
  - `RequirementList` and `ChangeList` add `snapshot_unavailable: bool = False`.
  - `ChangeFolder` (inherited by `ChangeRow`, `ChangeContent`) adds `milestone: MilestoneLink | None = None`, `assignee: str | None = None`.
  - `requirements/router.py:build_router` adds `snapshots: SnapshotStore` parameter after `settings`.
- **Tests**:
  - `test_requirements_traceability.py`:
    - `test_req_requirements_020_enriches_requirement_milestones_beads_and_assignees`: multi-bead + epic join, case-insensitive milestone sort, `person_key` normalization, deduplication.
    - `test_req_requirements_020_null_beads_stays_null_and_uses_epic`: `beads=None` stays `None` while change epic still resolves milestone and assignee.
    - `test_req_requirements_020_enriches_change_epic`: resolves `milestone` and `assignee` for an epic.
    - `test_req_requirements_020_missing_snapshot_returns_empty`: `snapshot=None` returns empty lists / `(None, None)`.
  - `test_requirements_api.py`:
    - `test_req_requirements_001_enriches_from_snapshot`: writes `.beads/issues.jsonl` via `write_export`, asserts `milestones`, `beads[0].assignee`, `assignees`, and `snapshot_unavailable is False`.
    - `test_req_requirements_020_snapshot_missing_degrades_gracefully`: missing `.beads/issues.jsonl` returns `200` with empty lists and `snapshot_unavailable is True`.
  - `test_requirements_files_api.py`:
    - `test_req_requirements_007_008_change_list_and_content_enrichment`: writes `.beads/issues.jsonl`, asserts `milestone` and `assignee` on `/api/requirements/changes` (`snapshot_unavailable is False`) and `/api/requirements/changes/{project}/{change}`.
    - `test_req_requirements_020_changes_snapshot_missing`: returns `200` with `milestone: None`, `assignee: None`, `snapshot_unavailable: True`.

### Track 2: Frontend Requirements foundation (badges, breadcrumbs & origin preservation, API types, filters, fixtures)
- **Dependencies**: none
- **Requirements**: REQ-REQUIREMENTS-021
- **Files**:
  - Create `frontend/src/features/requirements/badges.tsx` (`RequirementStatusBadge`, `SignoffBadge`, `DiffCountBadges`)
  - Create `frontend/src/features/requirements/RequirementsBreadcrumb.tsx` (context-aware breadcrumb component for `RequirementDetails` and `ChangePage`, plus external-origin & Changes-search helpers)
  - Modify `frontend/src/features/requirements/api.ts:7-32,50-105` (add optional additive types `MilestoneLink`, `milestones`, `assignees`, `milestone`, `assignee`, `snapshot_unavailable` + lenient-default parsers preserving `jump/load.test.ts`)
  - Modify `frontend/src/features/requirements/filters.ts:1-47` (export `NO_MILESTONE = "__none__"`, extend Matrix filters with `milestone`/`assignee`/expanded `q`, add Changes filters `ChangeFilters`, `parseChangeFilters`, `withChangeFilters`, `matchingChanges`)
  - Modify `frontend/src/features/requirements/fixtures.ts:1-24` (add default additive fields + `changeRow` / `changeList` builders)
  - Modify `frontend/src/features/requirements/RequirementsPage.tsx:55-128` (preserve incoming external origin when landing on `?req=` or `/requirements/changes/:folder`, remember Changes query string for `ChangePage` breadcrumb, pass origin/changesSearch down cleanly)
  - Modify `frontend/src/features/requirements/api.test.ts`
  - Modify `frontend/src/features/requirements/filters.test.ts`
  - Modify `frontend/src/features/requirements/RequirementsPage.test.tsx`
- **Provider role**: `frontend`
- **Model:** `sonnet`
- **Why:** bounded frontend foundation establishing shared badges, URL filters, backwards-compatible API guards, and non-clobbering cross-page breadcrumb origin state for Tracks 3 and 4.
- **Acceptance criteria**:
  - Zero `any`/`as`/`!` type escapes; zero `style-guard.test.ts` violations across all created/modified files.
  - `REQ-REQUIREMENTS-021` breadcrumb rendering and external-origin preservation (e.g., landing on `?req=` from `"tests"` or `"milestone"` without overwriting `origin`) pass in Vitest; `src/features/jump/load.test.ts` stays green.
  - `pnpm -C frontend typecheck`, `pnpm -C frontend lint`, and `pnpm -C frontend test --run src/features/requirements/api.test.ts src/features/requirements/filters.test.ts src/features/requirements/RequirementsPage.test.tsx src/features/jump/load.test.ts` all exit 0.
  - Code review approved with no unresolved findings.
- **Estimated complexity**: medium
- **Decisions**:
  - **Additive `api.ts` types & guards**: Keep new fields optional on TypeScript types (`milestones?: MilestoneLink[]`, `assignees?: string[]`, `assignee?: string | null` on `BeadRef`, `milestone?: MilestoneLink | null`, `assignee?: string | null` on `ChangeFolder`, `snapshot_unavailable?: boolean` on `RequirementList` and `ChangeList`), and allow `undefined` in runtime guards while normalizing defaults in `fetchRequirements`, `fetchChanges`, `fetchChange` (same pattern as `qa/api.ts`) so `jump/load.test.ts` and legacy test literals never break.
  - **Badges (`badges.tsx`)**:
    - `RequirementStatusBadge({ status, removed })`: `covered` (`✓` `--state-ready`), `failing` (`✕` `--type-bug`), `building` (`◔` `--state-progress`), `untested` (`○` `--state-blocked`), `unknown` (`?` muted), `removed` (`⊘` muted); `text-xs font-medium`, no `uppercase`.
    - `SignoffBadge({ state })`: `current` (`✓` `--state-ready`), `changed` (`↻` `--state-blocked`), `waived` (`⊘` `--state-progress`), `unknown version` / `none` (muted).
    - `DiffCountBadges({ added, modified, removed })`: compact pills (`+N` `--state-ready`, `~N` `--state-progress`, `-N` `--type-bug`, muted `"Counts unknown"` when all null).
  - **External origin preservation (`RequirementsPage.tsx` & `RequirementsBreadcrumb.tsx`)**:
    - Track incoming external origin in a lightweight module/state holder (keyed by project, e.g., when mounting or navigating to `/requirements/matrix?req=...` or `/requirements/changes/<folder>`, if `originFor(project, getOrigin())` has `kind !== "requirements"`, capture it as the active external return crumb `{ label, to }` and defer calling `rememberOrigin("requirements", ...)` until the user is browsing a non-detail Requirements view or interacts with Requirements navigation/filters).
    - Format external origin labels cleanly without importing `features/beads/`: `"tests"` via `testsOriginLabel(origin.search)`, `"milestone"` via `origin.label ?? "Milestones"`, `"overview"` → `"Overview"`, `"reports"` → `"Reports"`, `"my-tasks"` → `"My work"`, `"beads"` → `"Beads"`.
    - Remember the last Changes section search string per project so `ChangePage`'s `"Changes"` crumb returns to `/requirements/changes<changesSearch>` preserving active Changes filters.
    - Pass optional `externalCrumb` prop (default `null`) into `MatrixSection` and `ChangePage` (`changesHref` too) so Tracks 3 and 4 can wire `<RequirementsBreadcrumb>` cleanly without breaking existing component tests that render `MatrixSection` or `ChangePage` standalone.
- **Interfaces**:
  ```ts
  // frontend/src/features/requirements/api.ts
  export type MilestoneLink = { id: string; title: string };
  // frontend/src/features/requirements/RequirementsBreadcrumb.tsx
  export type CrumbLink = { label: string; to?: string; onClick?: () => void };
  export function RequirementsBreadcrumb({ items, current, currentTitle }: {
    items: readonly CrumbLink[];
    current: string;
    currentTitle?: string;
  }): React.JSX.Element;
  export function externalCrumbFor(project: string, origin: Origin | null): { label: string; to: string } | null;
  ```
- **Tests**:
  - `api.test.ts`: validates enriched `RequirementList`, `ChangeList`, and `ChangeContent` payloads and lenient defaulting when additive fields are omitted.
  - `filters.test.ts`: tests Matrix `milestone` (`m-1`, `NO_MILESTONE`), `assignee`, expanded `q` matching, and Changes `parseChangeFilters` / `withChangeFilters` / `matchingChanges`.
  - `RequirementsPage.test.tsx`: verifies `REQ-REQUIREMENTS-021` external origin preservation when landing on `?req=REQ-1` from `"tests"` or `"milestone"` without overwriting `origin`, remembering `"requirements"` origin when browsing Matrix/Changes list, and passing remembered Changes filters into `ChangePage`.

### Track 3: Frontend Matrix section redesign and sticky RequirementDetails side panel
- **Dependencies**: Tracks 1, 2
- **Requirements**: REQ-REQUIREMENTS-013, REQ-REQUIREMENTS-014, REQ-REQUIREMENTS-015, REQ-REQUIREMENTS-021
- **Files**:
  - Create `frontend/src/features/requirements/MatrixKpiStrip.tsx` (6 clickable status KPI cards with coverage percentage)
  - Modify `frontend/src/features/requirements/MatrixTable.tsx:1-70` (collapsible capability cards with progress bar, desktop `<Table>` + mobile `lg:hidden` card stack, `RequirementStatusBadge`, `SignoffBadge`, Milestone/Assignee chips `+N`, replace `text-14`)
  - Modify `frontend/src/features/requirements/RequirementDetails.tsx:1-199` (sticky `SIDE_PANEL` styling, top `<RequirementsBreadcrumb>`, semantic badges, `Given`/`When`/`Then` pills, Milestones/Assignees/Sign-off traceability, Beads with assignee, Cases with `ResultBadge` linking to `/tests/<project>/<id>`, replace `text-14`/`text-16`)
  - Modify `frontend/src/features/requirements/MatrixSection.tsx:1-128` (`MatrixKpiStrip`, `Milestone` & `Assignee` URL-synced selects, `Clear filters`, live match count, `snapshot_unavailable` notice, `lg:grid-cols-[minmax(0,1fr)_28rem] xl:grid-cols-[minmax(0,1fr)_32rem]` split layout when `?req=` is active)
  - Modify `frontend/src/features/requirements/MatrixSection.test.tsx`
  - Modify `frontend/src/features/requirements/RequirementDetails.test.tsx`
- **Provider role**: `frontend`
- **Model:** `sonnet`
- **Why:** bounded frontend redesign of Matrix and RequirementDetails building directly on Track 2's badges, filters, and breadcrumb component.
- **Acceptance criteria**:
  - Zero `text-14` / `text-16`, zero `uppercase`, zero middle dot `·`, and zero `style-guard.test.ts` violations across all Matrix & RequirementDetails files.
  - `REQ-REQUIREMENTS-013`, `REQ-REQUIREMENTS-014`, `REQ-REQUIREMENTS-015`, and `REQ-REQUIREMENTS-021` (Matrix detail breadcrumb) scenarios pass in Vitest.
  - `pnpm -C frontend typecheck`, `pnpm -C frontend lint`, and `pnpm -C frontend test --run src/features/requirements/MatrixSection.test.tsx src/features/requirements/RequirementDetails.test.tsx src/features/requirements/RequirementsPage.test.tsx` all exit 0.
  - Code review approved with no unresolved findings.
- **Estimated complexity**: medium
- **Decisions**:
  - **Clickable Status KPI Strip (`MatrixKpiStrip.tsx`)**: 6 cards (`Total`, `Covered`, `Failing`, `Untested`, `Building`, `Unknown`) over live (non-removed) requirements. `Covered` displays `<pct>% covered` when `total > 0`. Clicking a status toggles `filters.status`; clicking `Total` clears `filters.status`. Active card uses `aria-pressed={active}` and `--identity` ring.
  - **Collapsible capability cards (`MatrixTable.tsx`)**: Expanded by default so requirements remain immediately scannable; each card header is a `<button aria-expanded={...}>` with capability name (`text-base font-semibold`), requirement count, coverage count (`X/Y covered`), and a compact proportional status bar. Inside: desktop `<Table>` (`hidden lg:block`) + mobile card stack (`lg:hidden`) for zero horizontal scroll at `390px`.
  - **Milestone & Assignee filters (`MatrixSection.tsx`)**: All filter `<label>` wrappers use `min-w-0 max-w-full` so long milestone titles never overflow at `390px`. Offer `"No milestone"` (`NO_MILESTONE`) in the Milestone `<select>` only when `!data.snapshot_unavailable` and at least one requirement has empty `milestones` (or when `filters.milestone === NO_MILESTONE`).
  - **Sticky split panel (`MatrixSection.tsx` + `RequirementDetails.tsx`)**: When `selected !== null`, wrap the Matrix table and `<RequirementDetails>` in `grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_28rem] xl:grid-cols-[minmax(0,1fr)_32rem]` with `RequirementDetails` first in DOM order on mobile (`order-first lg:order-last`) and carrying `SIDE_PANEL` (`@/features/beads/side-panel`) so desktop stays sticky while scrolling the matrix!
  - **RequirementDetails top breadcrumb**: Render `<RequirementsBreadcrumb>` at top of `<aside>`:
    - If `externalCrumb` is present: `[externalCrumb, { label: "Matrix", onClick: onClose }]` + `current={id}`.
    - Else if `row` is defined: `[{ label: "Matrix", onClick: onClose }, { label: row.capability, onClick: () => onPickCapability(row.capability) }]` + `current={id}`.
    - Else (unknown req): `[{ label: "Matrix", onClick: onClose }]` + `current={id}`.
  - **Cases links in `RequirementDetails`**: Link each `c.id` to `caseHref(project, c.id)` (`@/features/qa/api`) and render `<ResultBadge result={c.effective_result} />` (`@/features/qa/badges`).
- **Interfaces**:
  - `MatrixSection({ project, list, retry, externalCrumb })` (optional `externalCrumb?: { label: string; to: string } | null`).
  - `RequirementDetails({ project, id, row, onClose, externalCrumb, onPickCapability })` (optional props keep standalone tests working cleanly).
- **Tests**:
  - `MatrixSection.test.tsx`: `renders 6 clickable KPI cards with coverage % and toggles status filter` (`REQ-REQUIREMENTS-013`), `renders collapsible capability cards with semantic badges and milestone/assignee chips`, `filters by milestone, __none__, assignee, and expanded q in URL` (`REQ-REQUIREMENTS-014`), `shows non-blocking snapshot_unavailable notice`, `renders sticky split panel with external origin breadcrumb` (`REQ-REQUIREMENTS-015`, `REQ-REQUIREMENTS-021`).
  - `RequirementDetails.test.tsx`: `renders internal Matrix > capability > REQ breadcrumb and filters capability on click` (`REQ-REQUIREMENTS-021`), `renders external Tests breadcrumb returning to Tests`, `renders Given/When/Then cues, milestones, assignees, bead assignee, and ResultBadge links to case pages` (`REQ-REQUIREMENTS-015`), `preserves scenarios-failed and unknown-requirement fallback states`.

### Track 4: Frontend Changes redesign, ChangePage breadcrumb, and Mockups two-column split
- **Dependencies**: Tracks 1, 2
- **Requirements**: REQ-REQUIREMENTS-016, REQ-REQUIREMENTS-017, REQ-REQUIREMENTS-018, REQ-REQUIREMENTS-021
- **Files**:
  - Modify `frontend/src/features/requirements/ChangesSection.tsx:1-78` (Open/Archived summary counts, URL-synced `Milestone`/`Assignee`/`Sign-off`/`q` filter bar, structured Open/Archived cards with status pill, `SignoffBadge`, `DiffCountBadges`, Milestone/Epic/Assignee links, `snapshot_unavailable` notice, replace `text-16`)
  - Modify `frontend/src/features/requirements/ChangePage.tsx:1-99` (top `<RequirementsBreadcrumb>` returning to Changes or external origin, metadata header card with status pill / `SignoffBadge` / Milestone / Epic / Assignee, clean document tabs, card-framed `<MarkdownView>`)
  - Modify `frontend/src/features/requirements/MockupsSection.tsx:1-107` (two-column split `lg:flex-row` with capability-grouped selector cards on left and live preview panel on right showing header, `REQ-*` pills, `"Open in a new tab"`, description, HTML tabs + sandboxed `<MockupFrame>`, images, replace `text-16`)
  - Modify `frontend/src/features/requirements/ChangesSection.test.tsx`
  - Modify `frontend/src/features/requirements/ChangePage.test.tsx`
  - Modify `frontend/src/features/requirements/MockupsSection.test.tsx`
- **Provider role**: `frontend`
- **Model:** `sonnet`
- **Why:** bounded frontend redesign of Changes, ChangePage, and Mockups completely disjoint from Track 3's Matrix files.
- **Acceptance criteria**:
  - Zero `text-14` / `text-16`, zero `uppercase`, zero middle dot `·`, and zero `style-guard.test.ts` violations across `ChangesSection.tsx`, `ChangePage.tsx`, and `MockupsSection.tsx`.
  - `REQ-REQUIREMENTS-016`, `REQ-REQUIREMENTS-017`, `REQ-REQUIREMENTS-018`, and `REQ-REQUIREMENTS-021` (ChangePage breadcrumb) scenarios pass in Vitest.
  - `pnpm -C frontend typecheck`, `pnpm -C frontend lint`, `pnpm -C frontend test --run src/features/requirements/ChangesSection.test.tsx src/features/requirements/ChangePage.test.tsx src/features/requirements/MockupsSection.test.tsx`, and `pnpm -C frontend build` all exit 0.
  - Code review approved with no unresolved findings.
- **Estimated complexity**: medium
- **Decisions**:
  - **Changes filters (`ChangesSection.tsx`)**: Use `parseChangeFilters` / `withChangeFilters` / `matchingChanges` from Track 2's `filters.ts` (all `<label>` wrappers with `min-w-0 max-w-full`). Keep `Open` and `Archived` summary pills at top; show `"No changes match"` + `"Clear filters"` when filters narrow to 0; preserve trace error notice (`list.data.error`) and add muted `snapshot_unavailable` notice.
  - **ChangePage breadcrumb (`ChangePage.tsx`)**:
    - Accept optional `externalCrumb?: { label: string; to: string } | null` and `changesHref?: string` (default `sectionHref("changes", project)`).
    - Top `<RequirementsBreadcrumb>`: `[externalCrumb ?? { label: "Requirements", to: sectionHref("matrix", project) }, { label: "Changes", to: changesHref }]` + `current={content.title}`.
    - Render a metadata header card (`rounded-lg border bg-card p-4`) with `text-2xl font-semibold` title, status pill (`Open` vs `Archived <date>`), `SignoffBadge` + actor/time, Milestone link (`/milestones/<project>/<id>`), Epic link (`/beads/<project>/<id>`), and Assignee chip.
    - Render `<MarkdownView>` inside a framed card (`rounded-lg border bg-card p-5`) keeping raw-HTML sanitization intact (`REQ-REQUIREMENTS-017`).
  - **Mockups two-column split (`MockupsSection.tsx`)**:
    - Container: `flex min-w-0 flex-col gap-4 lg:flex-row lg:items-start`.
    - Left selector column (`flex min-w-0 flex-col gap-4 lg:w-80 xl:w-96 lg:shrink-0`): capability-grouped cards (`text-base font-semibold` headers) with clickable mockup rows showing date, confirmation metadata, linked REQ count pill, and active `--identity` border/wash when selected.
    - Right preview column (`min-w-0 flex-1`): when a mockup is selected, renders header (`text-xl font-semibold`), confirmed-by badge, linked `REQ-*` pills to Matrix details, `"Open in a new tab"`, `<MarkdownView>` description, HTML switcher + `<MockupFrame>` (`sandbox="allow-scripts"`), and images; when none is selected, renders a concise card prompting the user to select a mockup from the list. Preserve unknown `?mockup=` `role="status"` notice.
- **Interfaces**:
  - `ChangePage({ project, folder, row, externalCrumb, changesHref })` (optional props keep standalone tests backwards-compatible).
- **Tests**:
  - `ChangesSection.test.tsx`: `renders Open/Archived cards with SignoffBadge, DiffCountBadges, and milestone/epic/assignee links` (`REQ-REQUIREMENTS-016`), `filters changes by milestone, assignee, signoff, and q in URL`, `shows snapshot_unavailable and trace-error notices cleanly`.
  - `ChangePage.test.tsx`: `renders top Requirements > Changes > title breadcrumb and preserves Changes filters` (`REQ-REQUIREMENTS-017`, `REQ-REQUIREMENTS-021`), `renders external origin breadcrumb when opened from outside Requirements`, `renders metadata header card with milestone, epic, assignee, status pill, and SignoffBadge`, `preserves missing-tab, XSS safety, and 404 tests`.
  - `MockupsSection.test.tsx`: `renders two-column split layout with active selector highlight, REQ pills, and live sandboxed preview` (`REQ-REQUIREMENTS-018`), `renders images-only preview without iframe`, `preserves not-found role=status notice`.

## Integration
- **Branch**: `feat/gin-console-xt0-requirements-ux-traceability-nav`
- **Merge strategy**: parallel-then-merge

## Validation
- [ ] `uv --directory backend run ruff check .` passes
- [ ] `uv --directory backend run mypy` passes
- [ ] `uv --directory backend run pytest` passes
- [ ] `pnpm -C frontend typecheck` passes
- [ ] `pnpm -C frontend lint` passes
- [ ] `pnpm -C frontend test --run` passes (with zero `style-guard.test.ts` violations across all touched files)
- [ ] `pnpm -C frontend build` passes
- [ ] Manual / live verification at `127.0.0.1:8700` (desktop `1280px` and mobile `390px`, zero horizontal scroll): Matrix KPI strip, collapsible capability cards, Milestone/Assignee filters, sticky `RequirementDetails` side panel & cross-page breadcrumbs, Changes cards & `ChangePage` breadcrumb, and Mockups two-column split

## Notes
- The user may override `Model:` before plan approval.
- Deliverable merge-holds apply exclusively to the Parent Bead (`gin-console-xt0`). Individual track beads must close upon passing tests and code review to unblock downstream dependent tracks.
