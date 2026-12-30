# Tests UX, traceability, and trends

Epic: gin-console-twg
Kind: capability
Points: 5 (3 added and 9 modified REQs across qa and ui, 5 stories: backend traceability join, Cases table and filters, Case detail breadcrumb, Trends KPI and volume; larger than gin-console-rm-test-trends = 3, smaller than gin-console-rm-test-coverage = 8)
Date: 2026-12-30

## Why

The Tests pages (`/tests` and `/tests/<project>/<id>`) currently look flat and hard to scan: several headings use undefined utility classes (`text-14`, `text-16`) that fall back to 14px body text, test results and priorities render in plain black foreground text with no semantic color or badges, and two stacked breakdown tables push the flat bullet list of test cases below the fold. Readers also have no way to see which milestone, epic/bead, or assignee each test case belongs to, no top breadcrumb to navigate back from a case page while keeping filters, and a Trends tab that plots unlabeled pass-rate lines without summary metrics, run volume, milestone scoping, or plain-English explanations.

User decisions 2026-12-30:
- **Scope split:** Split the wider Tests / Requirements / Member KPIs request into three capability epics; this first epic covers Tests (QA) UX, traceability, and Trends (Requirements UX and Tester/BA Member KPIs will follow as separate epics).
- **Traceability resolution:** Derive Milestone, Epic, linked Bead(s), and Assignee(s) server-side via `Case -> reqs -> gin specs trace (changes[].epic + beads[]) -> .beads/issues.jsonl (milestone_of, assignee, status)` with graceful degradation when trace or snapshot is unavailable; show compact links (`+N` if multiple) in the Cases table, the full list on Case Detail, and filters for Milestone and Assignee.
- **Cases tab layout:** Compact clickable status KPI strip at top + collapsible tabbed breakdown (`By capability` | `By type` | `By milestone`) + structured Cases table with colored badges and Milestone/Bead/Assignee columns.
- **Trends tab:** Headline KPI strip (pass rate, runs executed, flaky cases, median time to fix, still failing) + daily passed/failed run-volume bar chart + pass-rate chart legend and rich `passed/total` tooltips + plain-English section descriptions + Milestone filter.

Assumptions:
- No changes to `gin-qa` or `gin` CLIs; all traceability is computed strictly read-only from existing `gin-qa`, `gin specs trace`, and `.beads/issues.jsonl` sources.
- Cases without a linked milestone are grouped under `"No milestone"` in `counts.by_milestone` (omitted when empty) so totals match the case list.
- When `gin specs trace` or the Beads snapshot is unavailable, QA endpoints still succeed (`200`) with empty traceability lists and `trace_unavailable: true` instead of failing the Tests page.
- Visual improvements stay within the existing design system (`REQ-UI-137` 7-size typography scale, `REQ-UI-139` plain-text style, and semantic color tokens in `frontend/src/index.css`).

## What Changes

- **Backend (`qa` context):**
  - Add pure `qa/traceability.py` to join `CaseExport` with cached `gin specs trace` and the in-memory Beads `SnapshotStore`, attaching `milestones`, `epics`, `beads`, and `assignees` to each case and adding `counts.by_milestone` plus `trace_unavailable` to `GET /api/qa/cases` and `GET /api/qa/cases/{project}/{id}`.
  - Run `gin-qa cases export` and `gin specs trace` concurrently on cold cache, degrading gracefully (`trace_unavailable: true`) on trace/snapshot failure.
  - Extend `GET /api/qa/trends/{project}` with optional `milestone=<id>` filtering, headline `summary`, daily `volume` (`passed`/`failed`), available `milestones`, and `trace_unavailable`.
- **Frontend (`qa` and `ui` contexts):**
  - Fix undefined `text-14`/`text-16` headings and add shared semantic `ResultBadge` and `PriorityBadge` components (non-color marks + semantic tokens).
  - Redesign the Cases tab with a clickable status KPI strip, collapsible tabbed breakdown (`By capability` | `By type` | `By milestone`), `Milestone` and `Assignee` filters kept in the URL, and a structured Cases table (card stack at 390px).
  - Add `"tests"` to remembered navigation origins (`origin.ts`, `Breadcrumb.tsx`) and render a top context-aware breadcrumb on `CasePage` that preserves active Tests filters/tab or returns to Milestone/Requirements/Overview origins, plus a structured Traceability panel and upgraded Latest Run styling.
  - Redesign the Trends tab with a 5-card headline KPI strip, daily passed/failed run-volume bar chart, pass-rate chart legend and rich tooltips, Milestone filter, and plain-English descriptions across every section.

## User Stories

### US-1: Scan test cases with clear visual hierarchy and traceability
As a QA engineer or lead, I want the Tests Cases tab to show color-coded status KPIs, a compact tabbed breakdown, and a structured table with each case's milestone, bead, and assignee, so that I can immediately spot failures and see who owns the work.
REQ: REQ-QA-001, REQ-QA-010, REQ-QA-020

Acceptance criteria:
- The Cases tab displays a top clickable status KPI strip (`Total`, `Passed`, `Failed`, `Blocked`, `Outdated`, `Not run`) that toggles the `result` filter.
- The breakdown tables (`By capability`, `By type`, `By milestone`) sit inside a collapsible tabbed section with clickable counts.
- Each case row displays a semantic result badge, priority badge, milestone link(s), linked epic/bead link(s), and assignee(s) (`+N` when multiple), and filters by `capability`, `type`, `result`, `milestone`, `assignee`, and `q` in the URL.
- When `gin specs trace` or Beads snapshot fails, the Cases tab still loads with a non-blocking traceability-unavailable note.
- No horizontal page scroll occurs at 390px.

### US-2: Inspect full case traceability and details cleanly
As a QA engineer or developer, I want the Case detail page to clearly separate metadata, traceability links, test steps, and latest run results with semantic status badges, so that I can trace a failing test straight to its milestone, epic, beads, assignees, requirements, and bug.
REQ: REQ-QA-004, REQ-QA-011, REQ-QA-020

Acceptance criteria:
- The case header shows semantic result and priority badges above or beside a clear 28px title and monospace case ID.
- A Traceability card lists all linked milestones, epics/beads (with status and assignee), assignees, requirements, and a highlighted bug callout when present.
- Preconditions, Steps, Expected results, and Latest run use distinct section headings (`16px`) and semantic status badges on the run and each step.

### US-3: Navigate back from a test case or linked bead via breadcrumbs
As a user inspecting a test case or a bead opened from Tests, I want a top context-aware breadcrumb that remembers my previous page and active filters, so that I can jump back without losing my place.
REQ: REQ-QA-021, REQ-UI-057, REQ-UI-072, REQ-UI-073

Acceptance criteria:
- Opening a case from `/tests?...` displays a top `"Breadcrumb"` nav whose first link returns to `/tests?...` with the remembered tab and filters, followed by the capability link (at `>=640px`) and the current case ID with `aria-current="page"`.
- Opening a case from a Milestone, Requirements, or Overview page shows that remembered origin as the first breadcrumb link; opening directly by URL defaults the first link to `Tests` (`/tests?project=<project>`).
- Opening a linked bead or bug from Tests shows `"Tests"` (with filter count or `Trends` label) in the bead page's breadcrumb and marks `Tests` (or `More` on `<768px`) as the active navigation destination.

### US-4: Understand test quality at a glance on the Trends tab
As a QA engineer or lead, I want the Trends tab to open with clear summary KPIs, daily passed/failed run volume, a legend with exact counts on pass-rate tooltips, and plain-English descriptions, so that trends are immediately meaningful to any reader.
REQ: REQ-QA-014, REQ-QA-018, REQ-QA-022

Acceptance criteria:
- The Trends tab shows 5 headline KPI cards (Pass rate, Runs executed, Flaky cases, Median time to fix, Still failing) with short plain-English descriptions.
- The Pass rate chart shows a visible legend and tooltips with `<rate>% (<passed>/<total>)`, paired with a daily stacked Passed/Failed run-volume bar chart.
- Flaky cases, Time to fix, and Still failing sections include plain-English explanations and semantic result badges.

### US-5: Scope Trends to a specific milestone
As a release lead, I want to filter the Trends tab by milestone, so that I can inspect pass rates, run volume, flakiness, and time to fix for a specific release slice.
REQ: REQ-QA-014, REQ-QA-018, REQ-QA-020, REQ-QA-022

Acceptance criteria:
- The Trends filter bar offers a `Milestone` selector shared with the Cases tab in the URL (`?milestone=<id>`).
- Selecting a milestone scopes `pass_rate`, `volume`, `summary`, `flaky`, `time_to_fix`, and `still_failing` to runs of cases linked to that milestone.
- Changing the window or milestone keeps `days`, `capability`, and `milestone` in the URL and stays readable without horizontal scroll at 390px.

## Capabilities Affected

| Capability | REQs | Assets / Diagrams / Use Cases |
|---|---|---|
| `qa` (`docs/specs/qa/spec.md`) | `ADDED`: `REQ-QA-020`, `REQ-QA-021`, `REQ-QA-022`<br>`MODIFIED`: `REQ-QA-001`, `REQ-QA-004`, `REQ-QA-010`, `REQ-QA-011`, `REQ-QA-014`, `REQ-QA-018` | `docs/specs/qa/diagrams/case-run-activity.md`<br>`docs/specs/qa/diagrams/trends-activity.md`<br>`docs/specs/qa/use-cases/review-test-results.md`<br>`docs/specs/qa/use-cases/review-test-trends.md` |
| `ui` (`docs/specs/ui/spec.md`) | `MODIFIED`: `REQ-UI-057`, `REQ-UI-072`, `REQ-UI-073` | *(uses existing `Breadcrumb` and `Main` navigation specs)* |

## Non-goals

- Requirements page visual redesign or Requirements breadcrumbs (tracked as Sub-project 2).
- Per-person Tester KPIs (cases created by person/date/milestone) and BA KPIs (tracked as Sub-project 3).
- Modifying `gin-qa` or `gin-workflow` CLI output formats or reading `git log` for test case authorship.
- Running tests or mutating test cases or Beads from the console.

## Success Criteria

- Zero undefined typography classes (`text-14`, `text-16`) remain in `frontend/src/features/qa/`, and `style-guard.test.ts` passes with zero violations on all touched files.
- Cases and Case detail show derived milestones, epics/beads, and assignees, filterable via URL query params, and degrade cleanly when trace or snapshot is unavailable.
- Case detail shows a top context-aware breadcrumb returning to remembered filters/origins; Beads opened from Tests show `"Tests"` in their breadcrumb and active navigation.
- Trends displays headline KPIs, daily run volume, pass-rate legend and count tooltips, plain-English explanations, and milestone filtering with zero horizontal scroll at 390px.
- `uv --directory backend run ruff check .`, `uv --directory backend run mypy`, `uv --directory backend run pytest`, `pnpm -C frontend typecheck`, `pnpm -C frontend lint`, `pnpm -C frontend test --run`, and `pnpm -C frontend build` all pass.
