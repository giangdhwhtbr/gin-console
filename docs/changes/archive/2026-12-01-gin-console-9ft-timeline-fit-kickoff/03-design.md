# Design: Milestones Timeline fills its frame and opens at the active milestone's kick-off

Epic: gin-console-9ft

## Architecture

Frontend only, inside `frontend/src/features/milestones/timeline/`; no endpoint or model change.

- `axis.ts`: `DAY_WIDTH[zoom]` stays the floor. A new pure `dayWidthOf(zoom, days, frame)` returns `max(DAY_WIDTH[zoom], frame / days)` (the floor when `frame` is not known yet). `xOfDay` and `ticksOf`/`AxisHeader`, which today read `DAY_WIDTH[zoom]`, take the day width as an argument instead of the zoom.
- A new pure `openingDayOf(list)` in `axis.ts` returns the kick-off day of the active milestone (`status` `active`; its `kickoff`, else its `start`; the earliest when several), or `null`.
- `ProjectTimeline.tsx`: measures the scroller's width with a `ResizeObserver`, as `useWidth` in `GanttChart.tsx` does (moved to a shared hook `useWidth.ts` in `milestones/` so both use one), and passes `width − label` as `frame`. The opening scroll (`scrollToToday`, run on open, zoom change and Show closed) scrolls to `xOfDay(openingDay)` when `openingDayOf` gives one, else keeps `todayX − TODAY_MARGIN`. A resize alone does not scroll again.
- The Backdrop, bars, Today and Deadline lines all read the same day width, so they stay aligned.

## Data Flow

`GET /api/milestones?project=` (unchanged) → `timelineGroups` → `spanOf` gives `first`/`last` → `dayWidthOf(zoom, last − first + 1, frame)` → axis, rows and lines; `openingDayOf(list)` → opening scroll. The flow of `docs/specs/milestone-ui/diagrams/project-timeline-activity.md` is unchanged.

## Error Handling

No new failure. Before the first measure (and in jsdom, which has no layout) `frame` is unknown and the zoom's floor applies, as today. An active milestone without `kickoff` and `start` gives no opening day, so the Timeline falls back to today. An opening day before the axis' first day cannot happen, since the active milestone's bar is on the axis; the scroll is clamped at 0 anyway.

## Testing

- `axis.test.ts`: REQ-MILESTONE-UI-036 `dayWidthOf` (short project fills the frame on Quarters and Months, long project keeps 6px, unknown frame keeps the floor) and `openingDayOf` (kickoff, start fallback, earliest of several, none).
- `ProjectTimeline.test.tsx`: opens at the active milestone's kick-off and again on zoom change (scrollLeft set on the scroller); without an active milestone it opens at today; Zoom scenario still holds.
- `GanttChart.test.tsx` stays green after `useWidth` moves.
- Layout in the running app (`05-tests.md`): `example` on Quarters and Months at 1440px reaches the right edge; phone 390px has no page scroll.

## Open Technical Questions
