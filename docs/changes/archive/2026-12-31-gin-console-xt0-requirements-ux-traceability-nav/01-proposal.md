# Requirements UX, traceability, and navigation

Epic: gin-console-xt0
Kind: capability
Points: 5 (2 added and 9 modified REQs in requirements, 4 stories: in-memory snapshot enrichment, Matrix KPI strip and sticky detail panel with breadcrumb, Changes cards and ChangePage breadcrumb, Mockups two-column live-preview split; same size as gin-console-twg = 5)
Date: 2026-12-30

## Why

The Requirements pages (`/requirements/matrix`, `/requirements/changes`, `/requirements/changes/<folder>`, `/requirements/mockups`) currently look flat and hard to scan: seven headings use undefined utility classes (`text-14`, `text-16`) that fall back to 14px body text, requirement statuses, sign-offs, change diff counts, and linked test results render in plain black foreground text with no semantic color or badges, and selecting a requirement pushes all capability tables down the page by slamming `RequirementDetails` inline above them. `ChangePage` lacks any top breadcrumb or back link once loaded, `MockupsSection` places the selected preview at the bottom below all capability cards, and neither Requirements nor Changes surface Milestone or Assignee traceability from Beads.

User decisions 2026-12-30:
- **Requirement details & breadcrumbs:** Sticky split side-panel on desktop (`lg+`, matching Beads List view's `SIDE_PANEL` and keeping `?req=<id>` URL compatibility) with a top context-aware breadcrumb inside the panel (returning to Tests / Milestone Readiness / Matrix), plus a top context-aware breadcrumb on `ChangePage`.
- **Traceability scope:** Pass the existing in-memory Beads `SnapshotStore` into `build_requirements_router` (zero extra CLI calls) to enrich Requirements and Changes with Milestones and Assignees, degrading gracefully (`snapshot_unavailable: true`) when `.beads/issues.jsonl` cannot be read.
- **Section organization:** Upgrade all three tabs — Matrix (clickable status KPI strip, collapsible capability cards, Milestone & Assignee filters, sticky detail panel), Changes (Open/Archived cards with sign-off and `+`/`~`/`-` diff pills, Milestone/Assignee/Sign-off/search filters, `ChangePage` breadcrumb and metadata card), and Mockups (two-column live-preview split on desktop).

Assumptions:
- Strictly read-only; no new CLIs, no changes to `gin-workflow`, and no changes to `docs/specs/ui/spec.md` (`REQ-UI-072`/`REQ-UI-073` `"Requirements"` origin behavior stays intact).
- Existing routes (`/requirements/matrix?req=`, `/requirements/changes/<folder>`, `/requirements/mockups?mockup=`) stay backwards-compatible so Global Search, Tests, and Milestone Readiness deep links work without modification.
- Visual hierarchy strictly obeys `frontend/src/app/style-guard.test.ts` (`REQ-UI-137` 7-size typography scale, `REQ-UI-139` no `uppercase`, no `·`, no non-dotted `underline`).

## What Changes

- **Backend (`requirements` context):**
  - Inject `snapshots: SnapshotStore` into `build_requirements_router` (`app.py`, `requirements/router.py`).
  - Add pure `requirements/traceability.py` reusing `beads.milestones.milestone_of` and `beads.definitions.person_key` to enrich `RequirementRow` (`milestones`, `assignees`, per-bead `assignee`) and `ChangeRow`/`ChangeContent` (`milestone`, `assignee`), with `snapshot_unavailable: bool` graceful fallback when `.beads/issues.jsonl` cannot be read.
- **Frontend (`requirements` context):**
  - Replace all undefined `text-14`/`text-16` headings and add semantic badges (`RequirementStatusBadge`, `SignoffBadge`, `DiffCountBadges`), reusing `ResultBadge` from `features/qa/badges.tsx` on linked test cases.
  - Redesign `MatrixSection` and `MatrixTable` with a 6-card clickable status KPI strip (with coverage `%`), `Milestone` and `Assignee` URL-synced filters, collapsible capability cards with progress bars, and responsive `390px` stacked cards.
  - Upgrade `RequirementDetails` to a sticky right split side-panel at `lg+` (`SIDE_PANEL`) with a top context-aware `<RequirementsBreadcrumb>` (preserving external origins like Tests or Milestone Readiness without clobbering `origin.ts`), `Given`/`When`/`Then` scenario pills, and traceable Milestone/Assignee/Bead/Case links.
  - Redesign `ChangesSection` with summary counts, filter bar (`Milestone`, `Assignee`, `Sign-off`, `q`), and structured Open/Archived cards with `SignoffBadge`, `DiffCountBadges`, and Milestone/Epic/Assignee links; add top context-aware breadcrumb and metadata header card to `ChangePage`.
  - Redesign `MockupsSection` into a two-column split (`lg+`) with capability-grouped selector cards on the left and live sandboxed preview + description + linked `REQ-*` pills on the right.

## User Stories

### US-1: Scan requirements with clear visual hierarchy, KPIs, and Milestone/Assignee traceability
As a BA, lead, or developer, I want the Matrix section to show clickable color-coded status KPIs, collapsible capability cards, semantic status and sign-off badges, and Milestone/Assignee filters, so that I can immediately spot gaps and see who owns each requirement.
REQ: REQ-REQUIREMENTS-001, REQ-REQUIREMENTS-013, REQ-REQUIREMENTS-014, REQ-REQUIREMENTS-020

Acceptance criteria:
- `GET /api/requirements` enriches each requirement with `milestones`, `assignees`, per-bead `assignee`, and `snapshot_unavailable` from the in-memory Beads snapshot without invoking any extra CLI.
- The Matrix section shows 6 clickable status KPI cards (`Total`, `Covered` with `%`, `Failing`, `Untested`, `Building`, `Unknown`) that toggle the `status` filter.
- Capabilities render in collapsible cards with progress summaries, colored `Status` and `Sign-off` badges, Milestone/Assignee chips, and URL-synced `milestone` and `assignee` filters (with a non-blocking notice when `snapshot_unavailable` is true).
- No horizontal page scroll occurs at 390px.

### US-2: Inspect requirement details in a sticky side panel with context-aware breadcrumbs
As a user opening a requirement from the Matrix, Tests, or Milestone Readiness, I want a sticky right-hand detail panel with a top breadcrumb back to where I came from and readable scenarios and links, so that I can review a requirement without losing my place.
REQ: REQ-REQUIREMENTS-015, REQ-REQUIREMENTS-020, REQ-REQUIREMENTS-021

Acceptance criteria:
- Selecting a requirement (`?req=<id>`) on `>=1024px` opens `RequirementDetails` as a sticky right split panel alongside the matrix; on `<1024px` it renders cleanly above the matrix without horizontal overflow.
- A top `"Breadcrumb"` nav inside the panel shows `<Origin> › Matrix › <REQ-ID>` when opened from outside Requirements (e.g. Tests or Milestone Readiness) or `Matrix › <capability> › <REQ-ID>` when opened within Matrix.
- Scenarios highlight `Given`/`When`/`Then` clearly; linked Beads show status and assignee; linked Test Cases show semantic result badges and link to `/tests/<project>/<id>`.

### US-3: Browse and read Changes with diff pills, traceability, and top breadcrumbs
As a BA or reviewer, I want Changes cards to clearly separate Open vs Archived changes with sign-off badges, `+`/`~`/`-` requirement diff pills, and Milestone/Assignee links, and I want `ChangePage` to have a top breadcrumb back to Changes, so that navigating specs is effortless.
REQ: REQ-REQUIREMENTS-007, REQ-REQUIREMENTS-008, REQ-REQUIREMENTS-016, REQ-REQUIREMENTS-017, REQ-REQUIREMENTS-020, REQ-REQUIREMENTS-021

Acceptance criteria:
- `GET /api/requirements/changes` and `GET /api/requirements/changes/{project}/{change}` include `milestone` and `assignee` resolved from `epic` (plus `snapshot_unavailable` on the list), degrading cleanly when `.beads/issues.jsonl` cannot be read.
- `ChangesSection` provides `Milestone`, `Assignee`, `Sign-off`, and search filters in the URL and renders Open/Archived cards with semantic sign-off and `+`/`~`/`-` diff badges.
- `ChangePage` displays a top `"Breadcrumb"` nav (`Requirements › Changes › <title>` or `<Origin> › Changes › <title>`) above a metadata card and document tabs (`Proposal`, `Spec delta`, `Design`, `Plan`, `Tests`).

### US-4: Inspect confirmed Mockups side-by-side without scrolling to the bottom
As a BA or designer, I want the Mockups section to display the capability list beside the live preview on desktop, so that switching between mockups feels immediate and organized.
REQ: REQ-REQUIREMENTS-018

Acceptance criteria:
- At `>=1024px`, `MockupsSection` renders a two-column split with capability-grouped confirmed mockup cards on the left (active card highlighted) and the selected mockup's header, `REQ-*` pills, description, HTML file switcher, sandboxed iframe (`REQ-REQUIREMENTS-011`), new-tab link, and images on the right.
- Below `1024px`, the layout stacks cleanly with zero horizontal scroll at 390px and preserves not-found `role="status"` handling for unknown `?mockup=`.

## Capabilities Affected

| Capability | REQs | Assets / Diagrams / Use Cases |
|---|---|---|
| `requirements` (`docs/specs/requirements/spec.md`) | `ADDED`: `REQ-REQUIREMENTS-020`, `REQ-REQUIREMENTS-021`<br>`MODIFIED`: `REQ-REQUIREMENTS-001`, `REQ-REQUIREMENTS-007`, `REQ-REQUIREMENTS-008`, `REQ-REQUIREMENTS-013`, `REQ-REQUIREMENTS-014`, `REQ-REQUIREMENTS-015`, `REQ-REQUIREMENTS-016`, `REQ-REQUIREMENTS-017`, `REQ-REQUIREMENTS-018` | `docs/specs/requirements/diagrams/matrix-activity.md`<br>`docs/specs/requirements/diagrams/changes-activity.md`<br>`docs/specs/requirements/use-cases/trace-a-requirement.md`<br>`docs/specs/requirements/use-cases/read-a-change.md` |

## Non-goals

- BA or Tester per-person KPI dashboards (tracked as Sub-project 3).
- Modifying `gin-workflow` CLI output formats or reading `git log`.
- Editing requirements, sign-offs, changes, or mockups from the console (strictly read-only).
- Changing `REQ-REQUIREMENTS-010` / `REQ-REQUIREMENTS-011` mockup security or CSP isolation rules.

## Success Criteria

- Zero undefined typography classes (`text-14`, `text-16`) remain in `frontend/src/features/requirements/`, and `style-guard.test.ts` reports zero violations across all touched files.
- Requirements Matrix and Changes show derived milestones and assignees from the in-memory Beads snapshot with graceful `snapshot_unavailable` fallback and zero extra CLI calls.
- Matrix opens RequirementDetails in a sticky right split panel (`lg+`) with a top context-aware breadcrumb; `ChangePage` renders a top context-aware breadcrumb; Mockups renders a two-column split (`lg+`).
- `uv --directory backend run ruff check .`, `uv --directory backend run mypy`, `uv --directory backend run pytest`, `pnpm -C frontend typecheck`, `pnpm -C frontend lint`, `pnpm -C frontend test --run`, and `pnpm -C frontend build` all pass.
