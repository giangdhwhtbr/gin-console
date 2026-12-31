# Spec Delta: Overall burndown

<!-- One block per requirement: "### REQ-<CAP>-<NNN>: <title>", one SHALL/MUST statement,
     and at least one "#### Scenario:" with "- GIVEN", "- WHEN", "- THEN" bullets.
     Get new IDs from `gin specs next-id <cap>`.
     MODIFIED and REMOVED blocks put an HTML comment "base: <hash>" on the line after the heading,
     the living block hash from `gin specs hash <REQ-ID>`; REMOVED blocks add "Reason: <why>".
     A RETIRED block is the heading and "Reason: <why>": an id that never reached a living spec and was dropped; it stays taken.
     A requirement taken from a confirmed input adds "Source:" after its statement, with backticked paths
     relative to the living spec.md, such as `assets/<YYYY-MM-DD>/mockup/index.html#<screen-id>`.
     Preferred sentence patterns (EARS): "WHEN <trigger>, the <system> SHALL <response>",
     "WHILE <state>, ...", "IF <unwanted condition>, THEN ...", "WHERE <feature>, ...".
     A requirement may add, right under its heading, `Type: functional | non-functional | business-rule`
     (default functional). A non-functional one adds `Category:` (performance, security, reliability,
     usability, compatibility, maintainability, portability, constraint) and either a scenario or `Measure:`
     with a measurable target; it needs no activity diagram. A business rule keeps a scenario; use cases
     cite it on `Requirements:`. -->

## ADDED

### REQ-REPORTS-045: Burndown report request
WHEN a client requests `GET /api/reports/burndown` with `project` (a configured project name), the server SHALL read every bead of the project from its `bd export` snapshot (REQ-BEADS-012) without starting a process, and SHALL return:
- `generated_at` and `today`, the server's local date;
- `project_start` and `project_end` (REQ-REPORTS-046), both `null` when the project has no dated milestone;
- `summary` and `series` (REQ-REPORTS-046);
- `milestones` (REQ-REPORTS-047);
- `undated_milestones`, the number of milestone beads left out because they lack ISO `metadata.start` or `metadata.end`;
- `unestimated_epics` and `unassigned_points` (REQ-REPORTS-046).

The server SHALL serve the same answer for the same `project` for 60 seconds unless `POST /api/refresh` dropped it. It SHALL respond 404 when `project` is missing, not configured, not visible to the requester, or `all`, and IF the snapshot cannot be read as in REQ-BEADS-005, THEN it SHALL respond 502 with an `error` and SHALL NOT keep the failure in the cache.

#### Scenario: Multi-milestone project
- GIVEN project `alpha` with dated milestones `m1`, `m2`, and `m3` totalling 100 points and one undated milestone
- WHEN a client requests `/api/reports/burndown?project=alpha`
- THEN the response is 200 with `project_start`, `project_end`, `summary`, `series`, three `milestones`, and `undated_milestones` 1

#### Scenario: No dated milestones
- GIVEN project `beta` with no milestone beads
- WHEN a client requests `/api/reports/burndown?project=beta`
- THEN the response is 200 with `project_start` and `project_end` `null`, `series` and `milestones` empty, and `summary.scope_points` 0

#### Scenario: No process and cache
- GIVEN the burndown report for `alpha` was answered 20 seconds ago
- WHEN a client requests it again, and then again after `POST /api/refresh`
- THEN no `gin` or `bd` process starts for the first, which returns the same `generated_at`, and the second returns a newer `generated_at`

#### Scenario: Unknown project
- GIVEN no project `nope`
- WHEN a client requests `/api/reports/burndown?project=nope` and `/api/reports/burndown?project=all`
- THEN both responses are 404

#### Scenario: Unreadable snapshot
- GIVEN the snapshot of `alpha` cannot be read as in REQ-BEADS-005
- WHEN a client requests `/api/reports/burndown?project=alpha` twice
- THEN both responses are 502 with an `error` and the failure is not cached

### REQ-REPORTS-046: Overall burndown series and burn rate
Type: business-rule
For a project with at least one dated milestone (listed as in REQ-REPORTS-008, sorted by `start` then `id`), the server SHALL set:
- `project_start`: the earliest first day (`metadata.kickoff` date if present, else `metadata.start`) among listed milestones;
- `project_end`: the latest `metadata.end` among listed milestones;
- `last_day`: when every listed milestone is `closed`, the latest `closed_on` (fallback `end`) among them; otherwise `today`.

The server SHALL build `series`: one entry per working day (Monday to Friday) from `project_start` to `last_day` (empty while `today` is before `project_start` and at least one milestone is open), each with `day` and, over all epics whose milestone on `day` (REQ-REPORTS-021) is one of the listed milestones:
- `scope_points`: sum of `points_on` (REQ-REPORTS-021) on `day`;
- `burned_points`: sum of `points_on × done_share` on `day`, using the track-level `done_share` of REQ-REPORTS-022 (excluding prep tasks and merge gates);
- `remaining_points`: `scope_points − burned_points`.

All three point values SHALL be rounded to one decimal.

The server SHALL return `summary` with:
- `scope_points`, `burned_points`, `remaining_points`: from the last entry of `series`, or, when `series` is empty, computed on `today` over epics belonging to listed milestones today;
- `scope_at_start`: `scope_points` of the first entry of `series`, or `summary.scope_points` when `series` is empty;
- `working_days`: working days from `project_start` to `project_end` (both included; 0 when no listed milestones);
- `elapsed_days`: `len(series)` (0 when `series` is empty);
- `days_left`: working days after `today` up to `project_end`, or 0 when `today` is on or after `project_end` or every listed milestone is closed;
- `burn_rate`: `burned_points ÷ elapsed_days` rounded to two decimals when `elapsed_days` is above 0, else `null`;
- `needed_rate`: `remaining_points ÷ days_left` rounded to two decimals when `days_left` is above 0, `remaining_points` is above 0, and not all listed milestones are closed, else `null`;
- `forecast_finish`: `last_day` when `remaining_points` is 0 and `scope_points` is above 0; else `today` plus `ceil(remaining_points ÷ burn_rate)` working days when `burn_rate` is above 0; else `null`;
- `overflow_days`: working days after `project_end` up to `forecast_finish` when `forecast_finish` is after `project_end`, else 0.

The server SHALL also return `unestimated_epics` (the open epics belonging to any listed milestone today without points) and `unassigned_points` (sum of current points of epics whose milestone today is not one of the listed milestones, rounded to one decimal).

#### Scenario: Track-level partial burn and scope addition
- GIVEN milestones `m1` (2026-11-02 to 2026-11-13) and `m2` (2026-11-16 to 2026-11-27), `today` 2026-11-11, epic `e-1` (8 points in `m1`) with 4 tracks of which 2 closed by 2026-11-10, and epic `e-2` (13 points) moved into `m2` on 2026-11-11
- WHEN the burndown report is built
- THEN on 2026-11-10 `scope_points` is 8, `burned_points` is 4 and `remaining_points` is 4, and on 2026-11-11 `scope_points` is 21, `burned_points` is 4 and `remaining_points` is 17

#### Scenario: Burn rate and forecast finish
- GIVEN `project_start` Monday 2026-11-02, `project_end` Friday 2026-11-27, `today` Friday 2026-11-13 (`elapsed_days` 10, `days_left` 10), `scope_points` 40, and `burned_points` 15
- WHEN the burndown report is built
- THEN `burn_rate` is 1.5, `needed_rate` is 2.5, `forecast_finish` is 2026-12-08 (17 working days after 2026-11-13), and `overflow_days` is 7

#### Scenario: Zero burn rate
- GIVEN an active project with `elapsed_days` 5, `scope_points` 20, and `burned_points` 0
- WHEN the burndown report is built
- THEN `burn_rate` is 0, `forecast_finish` is `null`, and `overflow_days` is 0

#### Scenario: All milestones closed
- GIVEN two milestones both closed, the latest `closed_on` Tuesday 2026-11-17, and `today` 2026-11-25
- WHEN the burndown report is built
- THEN `series` ends on 2026-11-17, `days_left` is 0, and `needed_rate` is `null`

#### Scenario: Before project start
- GIVEN planned milestone `m1` starting 2026-12-07 with 20 points and `today` 2026-11-25
- WHEN the burndown report is built
- THEN `series` is empty, `summary.scope_points` is 20, `summary.burned_points` is 0, `summary.elapsed_days` is 0, and `summary.burn_rate` and `summary.forecast_finish` are `null`

#### Scenario: Unestimated and unassigned counts
- GIVEN dated milestone `m1` with one open unestimated epic and one 5-point epic, plus an unassigned epic with 8 points
- WHEN the burndown report is built
- THEN `unestimated_epics` is 1 and `unassigned_points` is 8

### REQ-REPORTS-047: Per-milestone burndown and upcoming forecast
Type: business-rule
The burndown report SHALL hold `milestones`, one row per listed milestone in `(start, id)` order, each with:
- `id`, `title`, `status`, `start`, `end` and `closed_on` (as in REQ-REPORTS-008);
- `scope_points`, `burned_points` and `remaining_points`: computed on `last_day` (or `today` when `series` is empty) for the epics belonging to that milestone on that day (REQ-REPORTS-021, REQ-REPORTS-022), rounded to one decimal;
- `unestimated_epics`: open epics belonging to that milestone today without points;
- `projected_burn`: when `end` is after `today` and `summary.burn_rate` is above 0 and `summary.remaining_points` is above 0, `min(summary.remaining_points, burn_rate × working_days(max(today + 1d, start), end))` rounded to one decimal; else `null`;
- `projected_remaining_at_end`:
  - when `end` is on or before `today` (or every listed milestone is closed) and `series` is non-empty: the project's actual `remaining_points` on the last entry of `series` dated on or before `end` (or `null` when `end` is before `project_start`);
  - when `end` is after `today` and not every listed milestone is closed and `summary.burn_rate` is above 0: `max(0.0, summary.remaining_points − burn_rate × working_days(today + 1d, end))` rounded to one decimal;
  - otherwise `null`.

#### Scenario: Past, active, and upcoming milestones
- GIVEN `today` Friday 2026-11-13 with `summary.remaining_points` 30 and `summary.burn_rate` 2.0, closed `m1` ending 2026-11-06 (when project remaining was 44), active `m2` (2026-11-09 to 2026-11-20, 5 working days left), and planned `m3` (2026-11-23 to 2026-12-04, 10 working days)
- WHEN the burndown report is built
- THEN `m1` has `projected_burn` `null` and `projected_remaining_at_end` 44, `m2` has `projected_burn` 10 and `projected_remaining_at_end` 20, and `m3` has `projected_burn` 20 and `projected_remaining_at_end` 0

#### Scenario: Upcoming milestone with zero burn rate
- GIVEN `today` 2026-11-13 with `summary.burn_rate` 0 and upcoming milestone `m2` ending 2026-11-27
- WHEN the burndown report is built
- THEN `m2` has `projected_burn` `null` and `projected_remaining_at_end` `null`

### REQ-REPORTS-048: Burndown section
WHEN `/reports/burndown` is shown, the frontend SHALL display the burndown report of REQ-REPORTS-045 (reusing the report loaded by the Reports page per REQ-UI-095) and SHALL show, in order:
- the scope choice of REQ-REPORTS-033;
- five figures in a row (5 across from `lg`, 2 below, 1 below 640px), each with a tooltip (REQ-UI-132) stating its rule:
  - Total scope: `<scope_points> pts`, and `+<delta> since start` in the warning colour when `scope_points` grew above `scope_at_start`, `−<delta> since start` when it shrank, or `unchanged since start`;
  - Burned: `<burned_points> pts`, and `<pct>% of scope` (or `—` when `scope_points` is 0);
  - Remaining: `<remaining_points> pts`, and `<open_count> open milestones` (`1 open milestone`, or `all milestones closed`);
  - Burn rate: `<burn_rate> pts/day` (or `—` when `null`), and `needs <needed_rate> to end on <project_end>` in the warning colour when `needed_rate` is above `burn_rate` (or `null` change line when `needed_rate` is `null`);
  - Projected finish: `<forecast_finish>` (REQ-UI-131), with `<overflow_days> working days late` in the warning colour when `overflow_days` is above 0, else `on track` (or `—` with `needs burned points` when `forecast_finish` is `null`);
- transparency notes, each shown only when its count is above 0:
  - `<undated_milestones> milestones without start and end dates are not included`;
  - `<unestimated_epics> open epics have no story points`;
  - `<unassigned_points> points on epics outside dated milestones are not included`;
- the overall burndown chart of REQ-REPORTS-049;
- a table titled "Milestones & forecast" with one row per entry of `milestones` and columns Milestone (title linking to the milestone page), Dates (`<start> – <end>`), Status (glyph and word per REQ-UI-064), Scope, Burned, Remaining, Projected burn (`—` when `null`), and Projected remaining (`—` when `null`). WHEN the scope of REQ-REPORTS-033 names one of those milestones, its row SHALL be highlighted and marked `aria-current="true"`. Below the `md` width the table SHALL scroll sideways inside its panel and the page SHALL NOT.

#### Scenario: Active project with five milestones
- GIVEN a burndown report for `alpha` with 5 milestones, `scope_points` 200 (`scope_at_start` 180), `burned_points` 70, `remaining_points` 130, `burn_rate` 2.0, `needed_rate` 2.6, `forecast_finish` 2027-02-10, `overflow_days` 12, and scope `milestone=m2`
- WHEN `/reports/burndown?project=alpha&milestone=m2` is shown
- THEN the figures show "200 pts" with "+20 since start" in the warning colour, "70 pts" with "35% of scope", "130 pts", "2.0 pts/day" with "needs 2.6 to end on ...", and "10 Feb 2027" with "12 working days late" in the warning colour, and `m2`'s row has `aria-current="true"`

#### Scenario: Transparency notes
- GIVEN a burndown report with `undated_milestones` 1, `unestimated_epics` 3, and `unassigned_points` 13
- WHEN `/reports/burndown` is shown
- THEN all three notes are shown with those counts

#### Scenario: Narrow phone viewport
- GIVEN a 390px wide window and a milestone with a long title
- WHEN `/reports/burndown` is shown
- THEN the figures stack 1 per row, the table scrolls inside its panel, and the page has no horizontal scroll

### REQ-REPORTS-049: Overall burndown chart
The Burndown section SHALL draw `series` as a line chart titled "Overall burndown" with the subtitle "Remaining points across all dated milestones, with ideal pace and burn-rate forecast." and:
- a solid Remaining line from `remaining_points` over the working days in `series`;
- a dashed Ideal pace line from `summary.scope_points` on `project_start` to `0` on `project_end`;
- a dotted Forecast line from `summary.remaining_points` on the forecast start day (`today` if within range, else last day of `series`) to `0` on `summary.forecast_finish`, omitted when `forecast_finish` is `null` or `summary.remaining_points` is 0;
- a `Today` reference line in the identity colour while the axis holds `today`;
- a vertical reference line at each milestone's `end` date labelled with its title (emphasizing the milestone selected in the scope picker of REQ-REPORTS-033, when it matches);
- a warning wash over working days after `project_end` up to `forecast_finish` when `forecast_finish` is after `project_end`;
- a day axis from `project_start` to the latest of `project_end`, `today`, the last `series` day, and `forecast_finish`, and a points axis from 0;
- a legend naming Remaining, Ideal pace, and Forecast, and, on hover and on focus of a day, a tooltip showing its date, Remaining points, Burned points, Total scope, and Forecast or Ideal remaining when present.

The chart SHALL carry the accessible name `"Overall burndown: <burned> of <scope> points burned; <remaining> points remaining"`.

#### Scenario: Lines, markers, and overflow wash
- GIVEN `series` from 2026-11-02 to 2026-11-13 ending at 200 scope, 70 burned, 130 remaining, `project_end` 2026-12-18, `forecast_finish` 2027-01-05, and milestones `m1`..`m3`
- WHEN the chart renders
- THEN it draws Remaining, Ideal pace to 0 on 18 Dec, Forecast to 0 on 5 Jan 2027, a Today line on 13 Nov, end markers for `m1`..`m3`, and a warning wash after 18 Dec

#### Scenario: Tooltip shows scope alongside remaining
- GIVEN the chart on 2026-11-11 where `scope_points` is 21, `burned_points` is 4, and `remaining_points` is 17
- WHEN the user hovers or focuses 2026-11-11
- THEN the tooltip displays "11 Nov", "Remaining 17 pts", "Burned 4 pts", and "Total scope 21 pts"

### REQ-REPORTS-050: Burndown section states
The Burndown section SHALL handle these states:
- show a loading state while `/api/reports/burndown` loads, an error message with a Retry button IF the request fails (REQ-UI-093), and never display a stale answer for a project that is no longer selected;
- WHEN `milestones` is empty, show `<project> has no milestones yet`, one sentence explaining milestones, and a copyable `gin milestone create` command in place of the figures, chart, and table;
- WHEN `series` is empty and `milestones` is non-empty, show `Starts <project_start>` in place of the chart while still showing the figures and table;
- WHEN `summary.scope_points` is 0 and `milestones` is non-empty, show `No estimated points yet` in place of the chart while still showing the figures and table.

#### Scenario: No milestones
- GIVEN project `beta` whose burndown report has `milestones` empty
- WHEN `/reports/burndown?project=beta` is shown
- THEN the page shows "beta has no milestones yet" and a copy button for `gin milestone create`

#### Scenario: Not started yet
- GIVEN project `alpha` whose earliest milestone starts 2027-01-11 with 40 points, on 2026-12-31
- WHEN `/reports/burndown?project=alpha` is shown
- THEN the chart area reads "Starts 11 Jan 2027" while the figures and milestone table remain visible

#### Scenario: Failure and retry
- GIVEN `/api/reports/burndown?project=alpha` returns 502 and then returns 200 on retry
- WHEN the user clicks Retry
- THEN the Burndown section renders the loaded report

#### Scenario: Late response ignored
- GIVEN `/api/reports/burndown?project=alpha` is loading and the user switches to `beta`
- WHEN `alpha`'s answer arrives after `beta`'s
- THEN the section keeps `beta`'s report

## MODIFIED

### REQ-REPORTS-033: One scope for every report section
<!-- base: 9dc9dc7e360a29e20e5bb9f5850e4754cd2c9268aa06049d45bfd9894e1cf2f9 -->
Every report section SHALL show, at its top, "Every report uses" and one select, listing the milestones of the team report (REQ-REPORTS-008) in the groups Active (`active`), Planned (`scheduled` and `planned`, by `start`) and Closed (latest `end` first), then "Last 7 days", "Last 30 days" and "Last 90 days". The page SHALL request the team report whatever the section. The URL SHALL hold the scope as `milestone=<id>` or as `days=<7|30|90>`, and the frontend SHALL, without adding a history entry:
- drop `days` WHEN both are given;
- write the team report's `milestone` WHEN neither is given, or WHEN `milestone` differs from it, or `days=30` WHEN `milestones` is empty;
- drop `sprint`.

Choosing an option SHALL replace the other key, add a history entry, and clear `member` and `status`. The scope SHALL stay when the section changes. Status, Team, Delivery, Rework and Bugs SHALL request their reports for the scope (REQ-REPORTS-020, REQ-REPORTS-008, REQ-REPORTS-001, REQ-REPORTS-039), and Velocity and Burndown SHALL mark the selected milestone (REQ-REPORTS-018, REQ-REPORTS-048). The select SHALL be no wider than the panel, a long option cut short with its full text as its `title`.
Source: `../ui/assets/2026-11-22/index.html#reports`

#### Scenario: Scope kept across sections
- GIVEN `/reports/team?project=alpha&milestone=m1`
- WHEN the user opens Delivery
- THEN the URL is `/reports/delivery?project=alpha&milestone=m1` and the report for `m1` is requested

#### Scenario: Burndown marks selected milestone
- GIVEN `/reports/burndown?project=alpha&milestone=m2`
- WHEN the Burndown section renders
- THEN `m2` is highlighted on the chart and marked `aria-current="true"` in the table

#### Scenario: Pick a period
- GIVEN `/reports/delivery?project=alpha&milestone=m1`
- WHEN the user picks "Last 7 days"
- THEN the URL becomes `/reports/delivery?project=alpha&days=7`, with a history entry, and the report for 7 days is requested

#### Scenario: Default scope in the URL
- GIVEN `/reports/status?project=alpha`, whose team report selects `m2`
- WHEN the page loads
- THEN the URL becomes `/reports/status?project=alpha&milestone=m2` without a history entry

#### Scenario: Old link with a sprint and both keys
- GIVEN `/reports/delivery?project=alpha&days=7&milestone=m1&sprint=s7`
- WHEN the page loads
- THEN the URL becomes `/reports/delivery?project=alpha&milestone=m1` without a history entry

#### Scenario: No milestones
- GIVEN project `beta` without milestones
- WHEN `/reports/team?project=beta` loads
- THEN the URL becomes `/reports/team?project=beta&days=30` and the select lists only the three periods

#### Scenario: Picking clears the member
- GIVEN `/reports/team?project=alpha&milestone=m2&member=ann&status=closed`
- WHEN the user picks `m1`
- THEN the URL becomes `/reports/team?project=alpha&milestone=m1`

### REQ-UI-088: Reports page
<!-- base: e23f9c54c433b4f85b6a973f820b667bacb192805b37448eb02414211d78c0e4 -->
The frontend SHALL show the Reports page at `/reports/<section>` (REQ-UI-095), loaded as its own chunk. The page SHALL show the report of the current project (REQ-UI-124), SHALL hold no project choice of its own (the switcher of REQ-UI-123 changes the project), and WHEN the URL has `project=all` (the retired choice "All projects"), SHALL replace it with the current project without adding a history entry. Every section SHALL use the one scope of REQ-REPORTS-033. The page SHALL keep the section in the path and the choices in the URL query, so that a reload, the back button and a shared link show the same report. Each section SHALL open with its own row of figures (REQ-REPORTS-028, REQ-REPORTS-013, REQ-UI-090, REQ-REPORTS-018, REQ-REPORTS-048, REQ-UI-091). The page SHALL show no tokens, cost, budget or `gin usage` command.

#### Scenario: shared link
- GIVEN the URL `/reports/delivery?project=alpha&days=7`
- WHEN the page loads
- THEN "Last 7 days" is selected and the report for `alpha` and 7 days is requested

#### Scenario: Old link for all projects
- GIVEN the current project is `alpha` and the URL `/reports/delivery?project=all&days=7`
- WHEN the page loads
- THEN the URL becomes `/reports/delivery?project=alpha&days=7`, "Last 7 days" is selected, and only the report for `alpha` is requested

#### Scenario: change scope
- GIVEN the Reports page for `alpha`, 30 days and the Delivery section
- WHEN the user picks "Last 90 days"
- THEN the URL becomes `/reports/delivery?project=alpha&days=90` without a reload and the report is requested again

#### Scenario: scope kept across sections
- GIVEN the Reports page for `alpha` with "Last 7 days" picked on the Delivery section
- WHEN the user opens Team and then Rework
- THEN "Last 7 days" is selected in the Rework section

### REQ-UI-095: Report tabs
<!-- base: 3fd9927efb4bc95d46b19b3781223208f6e9e75c6a09ecdddad8977ffc360554 -->
The Reports page SHALL have the sections Status, Team, Delivery, Velocity, Burndown, Rework and Bugs, in that order, each at its own path: `/reports/status`, `/reports/team`, `/reports/delivery`, `/reports/velocity`, `/reports/burndown`, `/reports/rework` and `/reports/bugs`. WHILE the sections are not listed in the sidebar (REQ-UI-129), the page SHALL show them as a row of links labelled "Report sections", the current one marked `aria-current="page"`, each link going to its path with the same query. Under each section name it SHALL show a headline:
- Status: the verdict of REQ-REPORTS-027, with a warning icon for "At risk", "Late" and "Finished <n> d late"; no headline for a period.
- Team, from the team report:
  - for a milestone: "Finished on time", or "Finished <n> d late" with a warning icon, for a closed milestone; "Starts <start>" before its start; "<closed> of <scope> done, late" with a warning icon when the milestone is late (REQ-MILESTONE-UI-023); otherwise "<closed> of <scope> done, on pace", or ", behind pace" with a warning icon when `pace_needed` is above `pace`;
  - for a period: "<n> members", counting `members` without `Unassigned`.
- Delivery: "<closed> beads closed", where `<closed>` is `totals.closed`.
- Velocity: "<x> days per point" from the selected project's `days_per_point` (REQ-REPORTS-018), with "assumed" when it is assumed, once the Milestones list has loaded; no headline when `days_per_point` is `null`.
- Burndown, from the burndown report (REQ-REPORTS-045): "<remaining> of <scope> pts left" (with a warning icon when `summary.overflow_days` is above 0, or when `summary.remaining_points` is above 0 and `today` is after `project_end`), or "All <scope> pts burned" when `summary.remaining_points` is 0 and `summary.scope_points` is above 0; no headline when `milestones` is empty or `summary.scope_points` is 0.
- Rework: "<rate> rework", with "—" in place of `<rate>` when `totals.rework_rate` is absent.
- Bugs, from the bugs report (REQ-REPORTS-039): "<n> open bugs" ("1 open bug"), where `<n>` is `figures.open_now`, or "No open bugs" when it is 0.

The page SHALL request the team report, the status report, the bugs report, the burndown report (REQ-REPORTS-045, at most once per project and refresh) and the Milestones list (REQ-MILESTONE-UI-008, for the forecast `finish` of REQ-MILESTONE-UI-023 and for the Velocity section) whatever the section, and SHALL request the Milestones list at most once per project and refresh. WHILE the Milestones list is loading or after it failed, the Status and Team headlines SHALL apply REQ-MILESTONE-UI-023 without the forecast. It SHALL show no headline for a section while its report loads or after it failed to load. WHEN the path is `/reports`, the page SHALL go to `/reports/status`, and WHEN the URL has `tab`, to the section it names, `quality` naming Rework and any other value, the retired `usage` and `coverage` included, naming Status, in both cases dropping `tab`, keeping the rest of the query and adding no history entry. A path under `/reports/` naming no section SHALL show the page of REQ-UI-125. Changing the section SHALL keep the project, the scope, the member and the status. WHILE the window is narrower than the row of links, the row SHALL scroll sideways instead of widening the page and SHALL fade its edge on each side that has hidden links.
Source: `assets/2026-11-12/mockup/index.html`, `../ui/assets/2026-11-22/index.html#reports`

#### Scenario: shared link
- GIVEN the URL `/reports/rework?project=alpha&days=7`
- WHEN the page loads
- THEN Rework is marked current and its panel shows the report for `alpha` and 7 days

#### Scenario: old tab links
- GIVEN the URLs `/reports?project=alpha&days=7&tab=quality`, `/reports?project=alpha&tab=coverage` and `/reports?project=alpha`
- WHEN each page loads
- THEN the URLs become `/reports/rework?project=alpha&days=7`, `/reports/status?project=alpha` and `/reports/status?project=alpha`, without a history entry

#### Scenario: unknown section
- GIVEN the URL `/reports/nope?project=alpha`
- WHEN the page loads
- THEN the page of REQ-UI-125 is shown

#### Scenario: change section
- GIVEN the Reports page for `alpha`, 90 days and the Delivery section
- WHEN the user opens Rework
- THEN the URL becomes `/reports/rework?project=alpha&days=90` without a reload and no new report is requested

#### Scenario: velocity section
- GIVEN the Reports page for `alpha` on the Delivery section, whose milestones list has `days_per_point: {value: 1.4, measured_epics: 6, assumed: false}`
- WHEN the user opens Velocity
- THEN the path is `/reports/velocity`, `GET /api/milestones?project=alpha` has been requested once, and the Velocity headline reads "1.4 days per point"

#### Scenario: burndown section and headline
- GIVEN `/reports/velocity?project=alpha&milestone=m2` with a burndown report whose `summary` has `scope_points` 200, `remaining_points` 130, and `overflow_days` 12
- WHEN the user opens Burndown
- THEN the URL becomes `/reports/burndown?project=alpha&milestone=m2`, `GET /api/reports/burndown?project=alpha` has been requested once, and the Burndown headline reads "130 of 200 pts left" with a warning icon

#### Scenario: headlines
- GIVEN a report with 41 closed beads and rework rate 0.09, and a status report whose verdict is "At risk"
- WHEN the page is shown for a milestone
- THEN the headlines read "At risk" with a warning icon, "41 beads closed" and "9% rework", and no section is named Quality, AI usage or Data coverage

#### Scenario: team headline
- GIVEN the team report of an open milestone with 27 of 64 beads closed, `pace` 3.6 and `pace_needed` 3.4, whose forecast `finish` is before its `end`
- WHEN the page is shown on the Delivery section
- THEN the Team headline reads "27 of 64 done, on pace" without a warning icon

#### Scenario: late milestone headline
- GIVEN the team report of an open milestone with 27 of 64 beads closed whose forecast `finish` is after its `end`
- WHEN the page is shown
- THEN the Team headline reads "27 of 64 done, late" with a warning icon

#### Scenario: period headlines
- GIVEN `/reports/delivery?project=alpha&days=30` with a team report of members `ann`, `bao` and `Unassigned`
- WHEN the page is shown
- THEN Status has no headline and Team reads "2 members"

#### Scenario: bugs section and headline
- GIVEN `/reports/rework?project=alpha&days=30` with a bugs report whose `figures.open_now` is 25
- WHEN the user opens Bugs
- THEN the URL becomes `/reports/bugs?project=alpha&days=30`, no new report is requested, and the Bugs headline reads "25 open bugs" without a warning icon

#### Scenario: Hidden links are hinted
- GIVEN the Reports page at a window 360px wide where Bugs does not fit
- WHEN the page is shown
- THEN the right edge of the row fades, and scrolling it to the end removes the right fade and shows a left one

## REMOVED

## RETIRED
