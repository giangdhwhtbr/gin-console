# Plan: Milestones Timeline fills its frame and opens at the active milestone's kick-off

Epic: gin-console-9ft

## Objective
The Timeline of the Milestones page fills its frame on every zoom when the project is shorter than the frame, keeps the zoom's day width when it is longer, and opens (and re-opens on a zoom change) with the active milestone's kick-off day at the left edge, falling back to today when no milestone is active: REQ-MILESTONE-UI-036 as modified in `02-spec-delta.md`.

## Route Rubric
- Choose the weakest model that can do the work.
- Raise the model for broad context or design judgement.
- Raise the effort for intrinsic difficulty: intricate logic, many edge cases, or long chains of steps.

| Kind of work | Model | Effort |
|---|---|---|
| Mechanical edits, documentation, boilerplate | weakest | `low` |
| Bounded implementation with a clear spec | middle | `medium` |
| Cross-module change, security, migration, concurrency | strongest | `high` |

Unclear requirements never raise the model or effort.

## Requirement Analysis
- Problem statement: the Timeline gives a day a fixed width (`DAY_WIDTH`: 24, 6, 2 px), so a project of about five months leaves the right of the frame blank on Months and Quarters; it opens with today at the left edge, hiding the running milestone's days before today.
- Success criteria: the scenarios of REQ-MILESTONE-UI-036 pass (unit and component tests for what jsdom can check, e2e for layout); `example` on Quarters at 1440px reaches the right edge of the frame and opens at 16 Nov.
- Constraints: frontend only; read-only console; Linux, macOS and Windows unaffected (no backend change); the page has no horizontal scroll at 390px; the milestone page's Gantt keeps its behaviour.
- Non-goals: no "Fit" zoom; no change to tick labels, bars shown, or the Gantt (REQ-MILESTONE-UI-011/-012); no API change.

## Approach Options
### Option 1: Day width as a value computed from the measured frame
- Summary: `dayWidthOf(zoom, days, frame) = max(DAY_WIDTH[zoom], frame / days)`; every x on the axis uses that one value; the frame is measured with a `ResizeObserver` (the Gantt's `useWidth`, moved to a shared hook).
- Pros: one source of truth for every x; pure, unit-testable; long projects unchanged.
- Cons: `xOfDay` changes signature, so its callers and tests change.

### Option 2: Scale the inner element with CSS (`min-width: 100%` plus percentages)
- Summary: lay the axis out in percentages of a container at least as wide as the frame.
- Pros: no measuring.
- Cons: every bar, tick, line and label-collision check is in pixels today; rewriting them all in percentages is larger and the tick-label fitting needs pixels anyway.

### Recommended Approach
- Selected option: Option 1.
- Rationale: smallest change that keeps every position in pixels from one function; the Gantt already measures its frame the same way.

## Scope
- In scope: `frontend/src/features/milestones/timeline/` (axis math, header, chart, opening scroll), a shared `useWidth` hook used by the Gantt and the Timeline, their unit/component tests, the four stale QA cases of REQ-MILESTONE-UI-036 and new cases for the three new scenarios.
- Out of scope: backend, the Gantt's zoom and opening day, the List view.

## Execution Strategy

```yaml
execution_strategy:
  mode: direct
  workers:
    mode: sequential
  rationale: Track 2 builds e2e specs against the behaviour Track 1 commits, so they run one after the other.
```

## Tasks

### Track 1: Fit the Timeline's day width to its frame and open at the active kick-off
- **Dependencies**: none
- **Requirements**: REQ-MILESTONE-UI-036
- **Files**:
  - Create `frontend/src/features/milestones/useWidth.ts` (the `useWidth` hook moved out of `GanttChart.tsx`)
  - Modify `frontend/src/features/milestones/GanttChart.tsx:108-121` (remove the local `useWidth`, import it from `./useWidth`; behaviour unchanged)
  - Modify `frontend/src/features/milestones/timeline/axis.ts:9-10` (keep `DAY_WIDTH` as the floor, add `dayWidthOf`), `:210-211` (`xOfDay` takes the day width), and add `openingDayOf` after `spanOf` (`:159-171`)
  - Modify `frontend/src/features/milestones/timeline/AxisHeader.tsx:9-31` (prop `dayWidth`; `fittingTicks` and the width use it)
  - Modify `frontend/src/features/milestones/timeline/ProjectTimeline.tsx:72-111` (measure the frame, compute `dayWidth`, opening scroll), `:114-125` (`Backdrop` takes `dayWidth`), `:128` and `:168-171` (`RowProps` and `blockOf` take `dayWidth` instead of `zoom` for positions)
  - Test `frontend/src/features/milestones/timeline/axis.test.ts`
  - Test `frontend/src/features/milestones/timeline/ProjectTimeline.test.tsx`
- **Provider role**: `frontend`
- **Model:** `sonnet`
- **Why:** bounded change in one feature folder with a written spec and design; the edge cases (unknown frame, no active milestone, several active, missing kickoff) are listed below.
- **Acceptance criteria**:
  - The tests below pass; `pnpm -C frontend typecheck`, `lint`, `test --run` and `build` are clean.
  - `GanttChart.test.tsx` passes unchanged.
  - Independent review approves the diff against `02-spec-delta.md`.
- **Estimated complexity**: medium
- **Decisions**:
  - `DAY_WIDTH` keeps its values and becomes the floor; the frame is the scroller's `clientWidth` minus the label column (`useLabelWidth()`).
  - `useWidth(ref, fallback)` returns `fallback` until the first measure (and always in jsdom). The Gantt keeps `fallback` = 960 (its `DEFAULT_WIDTH`); the Timeline passes `fallback = 0`, so `frame = max(0, width - label)` is 0 until measured and `dayWidthOf` returns the floor.
  - `dayWidthOf` does not round: the day width may be fractional; bars keep their `Math.max(2, …)` minimum width.
  - `ticksOf(zoom, first, last)` keeps the zoom: it chooses the labels, not the positions.
  - Opening scroll: run on open, zoom change and Show closed (the existing `useLayoutEffect` deps `[zoom, showClosed]`); also once when the frame is first measured (width goes from 0 to a value), because the kick-off x depends on the day width; a later resize does not scroll.
  - With an opening day: `scrollLeft = clamp(xOfDay(openingDay, first, dayWidth), 0, maxLeft)` (no margin, the kick-off is at the left edge). Without: `max(0, todayX - TODAY_MARGIN)` as today.
  - The active milestone is `status === "active"` in `list.milestones`; its day is `kickoff ?? start`; the earliest across active milestones; none with a day gives `null`.
  - Remove the `DAY_WIDTH` and `zoom` position uses that this makes unused; no other refactor.
- **Interfaces**:
  - Consumes: `MilestoneList`, `MilestoneEntry` (`../api`), `dayOf` (`../gantt`), `useLabelWidth`, `usePan`.
  - Produces:
    ```ts
    // useWidth.ts
    export function useWidth(ref: RefObject<HTMLElement | null>, fallback?: number): number; // fallback defaults to 960
    // timeline/axis.ts
    export function dayWidthOf(zoom: Zoom, days: number, frame: number): number; // max(DAY_WIDTH[zoom], frame / days); the floor when frame <= 0
    export function openingDayOf(list: MilestoneList): number | null;
    export const xOfDay: (day: number, first: number, dayWidth: number) => number; // (day - first) * dayWidth
    // AxisHeader props: `dayWidth: number` added; `zoom` kept for the tick labels
    ```
- **Tests**:
  - `axis.test.ts` "REQ-MILESTONE-UI-036 dayWidthOf: a short project fills the frame on Quarters and Months" — 120 days, frame 800 → 800/120 for both (150 days on Months is 900px at the 6px floor, wider than the frame).
  - `axis.test.ts` "REQ-MILESTONE-UI-036 dayWidthOf: a long project keeps the zoom's day width" — 400 days, frame 800, Months → 6.
  - `axis.test.ts` "REQ-MILESTONE-UI-036 dayWidthOf: an unknown frame keeps the floor" — frame 0 → 24, 6, 2.
  - `axis.test.ts` "REQ-MILESTONE-UI-036 openingDayOf" — active with kickoff → kickoff; active without kickoff → start; two active → earliest; none active → null.
  - `axis.test.ts` existing "xOfDay" test updated to pass the day width.
  - `ProjectTimeline.test.tsx` "REQ-MILESTONE-UI-036 opens at the active milestone's kick-off, and again on zoom change" — scrollLeft equals the kick-off x on Months, then on Quarters after rerender.
  - `ProjectTimeline.test.tsx` existing "lines and chips for today and the deadline; opens with today near the left edge" — fixture has no active milestone, so it still expects `10 * 6 - 40`; rename to say "without an active milestone".
  - `ProjectTimeline.test.tsx` existing Zoom and Quarters tests stay green (jsdom frame 0, so the floor applies).

### Track 2: QA cases and e2e specs for REQ-MILESTONE-UI-036
- **Dependencies**: Track 1
- **Requirements**: REQ-MILESTONE-UI-036
- **Files**:
  - Modify `qa/cases/milestone-ui/TC-MILESTONE-UI-128-zoom-changes-the-day-width.e2e.md` ("a day is at least 2px wide"), `TC-MILESTONE-UI-129-weeks-across-a-year-end.e2e.md`, `TC-MILESTONE-UI-130-today-and-deadline-lines.e2e.md` (without an active milestone), `TC-MILESTONE-UI-131-timeline-on-a-phone.e2e.md`: update to the modified scenarios and pin to the new hash
  - Modify `qa/e2e/milestone-ui/tc-milestone-ui-128.spec.ts`, `tc-milestone-ui-129.spec.ts`, `tc-milestone-ui-130.spec.ts`, `tc-milestone-ui-131.spec.ts` where the changed scenarios need it
  - Create `qa/cases/milestone-ui/TC-MILESTONE-UI-*-*.e2e.md` (numbers from `gin-qa cases next-id milestone-ui`), one each for "A short project fills the frame", "A long project keeps the zoom's day width", "Opens at the active milestone's kick-off"
  - Create `qa/e2e/milestone-ui/tc-milestone-ui-*.spec.ts`, one per new case
  - Modify `docs/changes/gin-console-9ft-timeline-fit-kickoff/05-tests.md` (TC-1 and TC-2 point to the e2e cases that cover them)
- **Provider role**: `general`
- **Model:** `sonnet`
- **Why:** QA work in the project's gin-qa conventions (`qa-track`, `gin-console-qa` skills), bounded by written scenarios; layout needs a real browser; e2e writing runs on sonnet per the user's standing preference.
- **Acceptance criteria**:
  - `gin-qa cases check --change gin-console-9ft` prints `ok`; `gin-qa cases plan --change gin-console-9ft` lists nothing missing or stale.
  - The new and updated e2e specs pass on Chromium.
- **Estimated complexity**: medium
- **Decisions**:
  - Specs set `localStorage gin-console.email` with `page.addInitScript` (login gate), as `tc-milestone-ui-041.spec.ts` does.
  - Frame-fill checks measure with `boundingBox()`: the axis header's right edge is within 2px of the scroller's right edge, and `scrollWidth === clientWidth`.
- **Interfaces**:
  - Consumes: the behaviour committed by Track 1; `qa/e2e/support/`, `qa/e2e/gin-console.yaml`; `gin-qa cases next-id`, `cases new`, `cases pin`, `e2e run`, `e2e check`.
  - Produces: cases traced to every scenario of REQ-MILESTONE-UI-036; passing e2e specs.
- **Tests**:
  - The seven scenario cases of REQ-MILESTONE-UI-036 (four updated, three new), each with a passing e2e spec.

## Integration
- **Branch**: `feat/timeline-fit-kickoff`
- **Merge strategy**: sequential (Track 1, then Track 2 on the same branch)

## Validation
- [ ] `pnpm -C frontend test --run`, `typecheck`, `lint`, `build` pass
- [ ] `gin specs lint --change gin-console-9ft --against master` exits 0 and `gin specs trace --change gin-console-9ft` has no missing REQ
- [ ] `gin-qa cases check --change gin-console-9ft` prints `ok`; the e2e specs pass
- [ ] Manual: on the running app, `example` Timeline at 1440px on Quarters and Months reaches the right edge and opens at 16 Nov; at 390px no page scroll

## Notes
- The user may override `Model:` and `Effort:` before plan approval.
- Track beads close on passing tests and review; only the epic waits for ship.
