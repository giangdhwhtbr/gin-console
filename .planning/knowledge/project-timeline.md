# Project timeline on the Milestones page

**Context**
Epic `gin-console-rm-project-timeline` adds Timeline (default) and List views to the Milestones page: every milestone and epic of a project on one calendar axis from the chained forecast of `gin milestone list --all --json` (gin-workflow-6yoq, gin 3.5.3), the project finish in the header, and closed history behind "Show closed".

**Decision/Solution**
- Data: gin 3.5.3 already returned `forecast.milestones` (chained `start`, `finish`, `overflow_days`) and per-epic `title`, `status`, `lane`, `remaining_days` and `warnings` (`{code, days}`), but the console's models dropped them silently (no `extra="forbid"`). `milestones/models.py` now keeps them with defaults so older output still parses, and `closed_epics` comes from the Beads snapshot the route already reads (`with_history` after `with_epic_states`; `null` when the export cannot be read).
- Frontend: `features/milestones/timeline/axis.ts` holds the pure rules (group order, overrun, span, ticks, `DAY_WIDTH` 24/6/2 px for Weeks/Months/Quarters); `ProjectTimeline.tsx` renders them and copies the Gantt's colours because `LOOK` in `GanttChart.tsx` is not exported; the milestone Gantt is unchanged. A deadline before the span draws no line; tick labels that would overlap are left out.
- Fit and opening day (epic `gin-console-9ft`): `DAY_WIDTH` is a floor; `dayWidthOf(zoom, days, frame)` is `max(floor, frame / days)` with `frame` the scroller width minus the label column (`useWidth`, shared with the Gantt in `features/milestones/useWidth.ts`), so a short axis fills its frame and a long one keeps the zoom's width. Every x goes through `xOfDay(day, first, dayWidth)`. The opening scroll puts `openingDayOf(list)` (earliest `kickoff ?? start` of active milestones) at the left edge, else today 40 px in, on open, zoom change, Show closed, and the first measure of the frame; a later resize does not scroll.
- The URL keeps `view`, `closed` and `zoom`; the project redirect and the switcher write only `project` (`pathWith`), the switcher dropping `zoom` as REQ-UI-123 says.
- Adding required fields to the exported `ForecastEpic` type breaks the typecheck of tests that build its literals (`reports/status/EpicTable.test.tsx`, `summaryMarkdown.test.ts`): build them with the `forecastEpic` fixture of `milestoneFixtures.ts`.
- `formatDate` drops the year only inside the year of today, so a scenario text without a year needs today in the same year in its test.
- e2e: a Forecast stub needs a string `forecast.start` (`isForecast` refuses null); a scroll check needs an axis wider than the frame at the zoom's floor, or the axis fills the frame, nothing scrolls, and neither Today nor the kick-off can reach its offset. On Quarters that means more than frame/2 days (TC-MILESTONE-UI-145 runs an epic to 2028-06-30).
- A fill scenario must pick a span below frame / floor on every zoom it names: 150 days on Months is 900 px at the 6 px floor, wider than an 800 px frame (the 9ft spec delta moved to 120 days).

**Consequences**
- The Milestones page opens on the Timeline; old links without `view` open it too, and `view=list` keeps today's list.

**References**
- `docs/changes/archive/2026-11-27-gin-console-rm-project-timeline-project-timeline/`
- `backend/src/gin_console/milestones/{models,source,router}.py`, `frontend/src/features/milestones/timeline/`, `frontend/src/features/milestones/MilestonesPage.tsx`
- `docs/changes/gin-console-9ft-timeline-fit-kickoff/` (archived at ship)
- Beads: `gin-console-rm-project-timeline` (`.1` to `.4`), `gin-console-9ft` (`.1`, `.2`)

**Scope**
The milestones context, backend and frontend, and its gin-qa cases and e2e helpers.
