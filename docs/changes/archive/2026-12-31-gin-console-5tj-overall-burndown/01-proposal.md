# Overall burndown

Epic: gin-console-5tj
Kind: capability
Points: 3 (1 endpoint, 1 reports tab, burndown chart and milestone forecast table; same size as gin-console-rm-bugs-view = 3)
Date: 2026-12-31

<!-- Kind is capability, technical, or parity; for technical epics see technical-design.md. -->

## Why

Managers currently have a single-milestone burn-up on `/reports/status` and per-milestone velocity metrics on `/reports/velocity`, but no single view showing how many story points the whole project has burned across all its milestones up to today or what the current burn rate predicts for upcoming milestones.

## What Changes

- Add `GET /api/reports/burndown?project=<name>`, reading the project's `bd export` snapshot (no CLI subprocess, 60s cached) to build a working-day project burndown series across all dated milestones, compute actual vs. needed burn rate and projected finish date, and project burned/remaining points for each milestone.
- Add a new `Burndown` tab (`/reports/burndown`) to Reports, placed after `Velocity`, with a 5-figure summary row, an interactive calendar-timeline burndown chart (`Remaining`, `Ideal pace`, `Forecast`, `Today`, milestone end markers, and overflow wash), transparency notes (undated milestones, unestimated open epics, unassigned points), and a milestones & forecast table.
- Wire `Burndown` into Report section navigation, sidebar links, section headlines, and scope-bar milestone highlighting.

## User Stories

### US-1: Track overall points burned across all milestones
As a manager, I want to see a project-wide burndown chart across all milestones up to today, so that I know at a glance how many points are burned and how many remain out of total scope.
REQ: REQ-REPORTS-045, REQ-REPORTS-046, REQ-REPORTS-048, REQ-REPORTS-049, REQ-REPORTS-050, REQ-UI-088, REQ-UI-095

Acceptance criteria:
- Opening `/reports/burndown?project=<name>` shows summary figures for Total scope, Burned, Remaining, Burn rate, and Projected finish.
- The chart plots remaining points across working days from the first milestone's start to today (or last close when all milestones are closed), using track-level progress for open epics so mid-milestone movement is visible.
- Hovering or focusing a day shows Date, Remaining, Burned, and Total scope so mid-project scope additions are transparent.
- Notes warn when undated milestones, unestimated open epics, or unassigned epic points exist outside the dated milestones.

### US-2: Forecast upcoming milestones from actual burn rate
As a manager, I want to see a burn-rate forecast line and a milestone-by-milestone projection table, so that I can tell whether the team will finish on time and how much work each upcoming milestone is likely to burn.
REQ: REQ-REPORTS-046, REQ-REPORTS-047, REQ-REPORTS-048, REQ-REPORTS-049, REQ-REPORTS-033

Acceptance criteria:
- The chart draws an Ideal pace line from total scope on project start to 0 on the last milestone's end, and a dotted Forecast line from today's remaining points to 0 at the projected finish date (with a warning wash when projecting past the last milestone's end).
- Vertical markers mark `Today` and each milestone's end date, emphasizing whichever milestone is selected in the top scope picker.
- A table lists every dated milestone with its scope, burned, remaining, projected burn, and projected project remaining at that milestone's end date, highlighting the selected scope milestone.

## Capabilities Affected

| Capability | Requirements | Assets | Diagrams | Use Cases |
|---|---|---|---|---|
| reports | REQ-REPORTS-033, REQ-REPORTS-045, REQ-REPORTS-046, REQ-REPORTS-047, REQ-REPORTS-048, REQ-REPORTS-049, REQ-REPORTS-050 | — | `docs/specs/reports/diagrams/burndown-section-activity.md` | `docs/specs/reports/use-cases/track-project-burndown.md` |
| ui | REQ-UI-088, REQ-UI-095 | — | — | — |

## Non-goals

- Interactive what-if burn-rate sliders, rolling-window toggles, or optimistic/pessimistic forecast cones (can be layered on later if needed).
- Re-running or replacing `gin milestone list` schedule/Gantt forecasting; this view uses snapshot-backed actual burn rate only.
- Including unassigned epics or undated milestones in the burndown series itself (they are surfaced as transparency notes only).
- Adding a new scope option ("All milestones") to the shared scope picker.

## Success Criteria

- A manager viewing a multi-milestone project (e.g. 5 milestones, 200 points) can open `/reports/burndown` and immediately read total scope, points burned to date, remaining points, actual vs. needed burn rate, projected finish date, and projected remaining points at each upcoming milestone boundary.
- `GET /api/reports/burndown` runs without spawning `gin` or `bd`, caches for 60s, invalidates on `POST /api/refresh`, and returns 404/502 on invalid project or unreadable snapshot.
- All backend (`pytest`, `ruff`, `mypy`) and frontend (`vitest`, `typecheck`, `lint`, `build`) checks pass, and `gin specs lint` exits 0.
