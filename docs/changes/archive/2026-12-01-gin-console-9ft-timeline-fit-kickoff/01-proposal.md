# Milestones Timeline fills its frame and opens at the active milestone's kick-off

Epic: gin-console-9ft
Kind: capability
Points: 2 (1 story on 1 modified REQ of the Milestones Timeline, frontend only: day width fitted to the frame, opening scroll)
Date: 2026-12-01

<!-- Kind is capability, technical, or parity; for technical epics see technical-design.md. -->

## Why

The Timeline of the Milestones page gives a day a fixed width (6px on Months, 2px on Quarters), so a project of about five months fills part of the frame on Months and less than two thirds on Quarters: the bars are short and the rest of the frame is blank. It also opens with today at the left edge, which pushes the days from the active milestone's kick-off to today out of view, so the work done in the running sprint is not on screen.

## What Changes

- REQ-MILESTONE-UI-036: a day is at least the zoom's width, and wider when the axis would be narrower than its frame, so the axis always fills the frame; a long project still scrolls at the zoom's width.
- REQ-MILESTONE-UI-036: when the Timeline opens or the zoom changes, the kick-off day of the active milestone is at the left edge; with no active milestone, today stays near the left edge as before.

## User Stories

### US-1: See the running sprint across the whole Timeline
As a PM, I want the Timeline to fill its frame and open at the kick-off of the active milestone, so that the bars are readable and the sprint's work from its first day is on screen.
REQ: REQ-MILESTONE-UI-036

Acceptance criteria:
- A project whose axis is shorter than the frame fills it on every zoom, with no blank space on the right and nothing to scroll.
- A project whose axis is longer than the frame keeps the zoom's day width and scrolls as before.
- On open and on each zoom change, the active milestone's kick-off day is at the left edge; the Today line is still drawn at today.
- Without an active milestone, the Timeline opens with today near the left edge, as before.
- At 390px the page still has no horizontal scroll.

## Capabilities Affected

| Capability | REQ-IDs | Diagrams and use cases | Assets |
|---|---|---|---|
| milestone-ui | REQ-MILESTONE-UI-036 (modified) | `docs/specs/milestone-ui/diagrams/project-timeline-activity.md` and `docs/specs/milestone-ui/use-cases/see-project-timeline.md`, unchanged: neither names the day width or the opening scroll | none |

## Non-goals

- The milestone page's Gantt (REQ-MILESTONE-UI-011/-012) keeps its zooms and opening day.
- No new zoom ("Fit") and no change to the tick labels or to which bars are shown.
- No backend or API change.

## Success Criteria

- The scenarios of REQ-MILESTONE-UI-036 pass in automated tests where jsdom can check them, and the layout ones in the running app (`05-tests.md`).
- On the running app, `example` on Quarters at 1440px shows the axis reaching the right edge of the frame and opens at 16 Nov.
