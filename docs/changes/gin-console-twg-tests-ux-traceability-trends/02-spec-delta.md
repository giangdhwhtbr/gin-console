# Spec Delta: Tests ux traceability trends

## ADDED

### REQ-QA-020: Case traceability enrichment
Type: business-rule
WHEN the server builds the case list (REQ-QA-001), a case detail (REQ-QA-004), or milestone-scoped trends (REQ-QA-014) for a project, the server SHALL derive each case's traceability from the project's cached `gin specs trace --all --format json` output and its Beads export snapshot (REQ-BEADS-012): for every requirement ID in the case's `reqs`, collecting unique `epic` IDs from trace changes whose `op` is `added` or `modified` (enriched with `title`, `status`, and `assignee` from the snapshot), unique linked `beads` from the trace requirement (enriched with `title`, `status`, `issue_type`, and `assignee` from the snapshot), unique ancestor milestones of those epics and beads via nearest milestone parent (`id` and `title`, sorted by `title` then `id`), and deduplicated sorted non-empty `assignees` across the linked beads and epics. IF `gin specs trace` or the Beads snapshot cannot be read, THEN the server SHALL still answer 200 with empty traceability lists for every case and `trace_unavailable: true` instead of failing the QA endpoint.

#### Scenario: Multi-requirement traceability join
- GIVEN case `TC-UI-001` linked to `REQ-UI-010`, where `gin specs trace` maps `REQ-UI-010` to change epic `e-1` (under milestone `m-1` "Release 1", assignee `alice`) and track bead `e-1.1` (assignee `bob`, status `in_progress`)
- WHEN the server enriches `TC-UI-001`
- THEN `TC-UI-001` has `milestones` `[{id: "m-1", title: "Release 1"}]`, `epics` `[{id: "e-1", title: …, status: …, assignee: "alice"}]`, `beads` `[{id: "e-1.1", title: …, status: "in_progress", issue_type: …, assignee: "bob"}]`, `assignees` `["alice", "bob"]`, and `trace_unavailable` is `false`

#### Scenario: Unlinked case
- GIVEN case `TC-QA-099` with an empty `reqs` list
- WHEN the server enriches `TC-QA-099`
- THEN `milestones`, `epics`, `beads`, and `assignees` are empty lists and the case counts under `"No milestone"` in `counts.by_milestone`

#### Scenario: Graceful degradation when trace fails
- GIVEN `gin-qa cases export` succeeds for `alpha` while `gin specs trace` exits non-zero
- WHEN a client requests `/api/qa/cases?project=alpha`
- THEN the response is 200 with all exported cases, empty `milestones`/`epics`/`beads`/`assignees`, and `trace_unavailable: true`

### REQ-QA-021: Case page breadcrumb
WHEN a test case is shown at `/tests/<project>/<id>`, the frontend SHALL display a top navigation landmark labelled `"Breadcrumb"` containing an ordered list of: first, a link to the remembered place (REQ-UI-073) when it is the Overview page or of the case's project — labelled `"Tests"` (with `" › Trends"` when `tab=trends` or `", N filters"` when Cases filters are active), the milestone's title for a milestone page, `"Requirements"`, `"Overview"`, `"Reports"`, `"My work"`, or `"Beads"` — defaulting to `"Tests"` (`/tests?project=<project>`) when no matching place is remembered; second, on viewports 640px and wider, the case's capability linking to `/tests?project=<project>&capability=<capability>`; and last, the current case ID marked `aria-current="page"` with its full `<id> <title>` in `title`. Below 640px, the breadcrumb SHALL show only the first link.

#### Scenario: Return to filtered Tests page
- GIVEN the user opened `/tests?project=alpha&milestone=m-1&result=failed` and then clicked `TC-UI-001`
- WHEN `/tests/alpha/TC-UI-001` is shown on a 1280px viewport
- THEN the `"Breadcrumb"` nav shows `"Tests, 2 filters"` linking to `/tests?project=alpha&milestone=m-1&result=failed`, `"ui"` linking to `/tests?project=alpha&capability=ui`, and `"TC-UI-001"` with `aria-current="page"`

#### Scenario: Opened from Milestone Readiness
- GIVEN the user was on `/milestones/alpha/m-1?tab=readiness` ("Release 1") and opened `TC-UI-001`
- WHEN `/tests/alpha/TC-UI-001` is shown
- THEN the first breadcrumb link reads `"Release 1"` and links to `/milestones/alpha/m-1?tab=readiness`

#### Scenario: Direct URL visit on phone
- GIVEN no place is remembered in this browser tab and the viewport is 390px wide
- WHEN the user opens `/tests/alpha/TC-UI-001` directly
- THEN the `"Breadcrumb"` nav shows only `"Tests"` linking to `/tests?project=alpha`

### REQ-QA-022: Trends summary and run volume
The trends response (REQ-QA-014) SHALL include `summary` over the scoped passed and failed runs in the window — `total_runs`, `passed`, `failed`, `pass_rate` (`round(passed / total_runs, 3)` or `null` when `total_runs` is 0), `flaky_count`, `still_failing_count`, `median_fix_seconds`, and `fixes` — and `volume`: one entry per local date in `days`, oldest first, with `date`, `passed`, and `failed`.

#### Scenario: Summary and daily volume across two days
- GIVEN a 7-day window where scoped runs include 3 passed and 1 failed on 2026-12-28 and 2 passed on 2026-12-29, with 1 flaky case, 1 completed fix of 1800 seconds, and 0 still failing
- WHEN the trends are requested
- THEN `summary` holds `total_runs: 6`, `passed: 5`, `failed: 1`, `pass_rate: 0.833`, `flaky_count: 1`, `still_failing_count: 0`, `median_fix_seconds: 1800`, and `fixes: 1`, and `volume` lists 7 daily entries with `{passed: 3, failed: 1}` on 2026-12-28, `{passed: 2, failed: 0}` on 2026-12-29, and zeros on the other days

## MODIFIED

### REQ-QA-001: Case list
<!-- base: 3cad0dd308d8b72ebb9d685ea2851dbe2496a29ed0dee3680248b2664037325e -->
WHEN a client requests `GET /api/qa/cases?project=<name>`, the server SHALL run `gin-qa cases export --format json` in the project's directory (running the cached `gin specs trace` concurrently on cold cache per REQ-QA-020) and SHALL return `cases`, one row per case sorted by `id`, each with `id`, `title`, `capability`, `type`, `priority`, `result`, `effective_result`, `reqs` (the `id` of each entry of its `reqs`), `bug` (the case's `bug`, or `null` when it is empty), `file`, and the traceability fields `milestones`, `epics`, `beads`, and `assignees` of REQ-QA-020, without its steps; `counts`: `by_capability`, `by_type`, and `by_milestone` (with `id` or `null` for `"No milestone"`), each a list of rows sorted by name, with `name` and the number of cases per effective result in `passed`, `failed`, `blocked`, `not_run`, `outdated` and `other` (any other value), and `total`; and `trace_unavailable` (`bool`). The server SHALL ignore keys of the export it does not use.

#### Scenario: Rows, traceability, and counts
- GIVEN project `alpha` whose export holds `TC-UI-002` (ui, e2e, `passed`), `TC-UI-001` (ui, api, `outdated`, result `passed`, linked to milestone `m-1` "Release 1") and `TC-BEADS-001` (beads, e2e, `not run`, unlinked)
- WHEN a client requests `/api/qa/cases?project=alpha`
- THEN `cases` lists `TC-BEADS-001`, `TC-UI-001` and `TC-UI-002`, `TC-UI-001` has `result` `passed`, `effective_result` `outdated`, and `milestones` containing `m-1`, `by_capability` is `beads` (`not_run` 1, `total` 1) then `ui` (`passed` 1, `outdated` 1, `total` 2), `by_type` is `api` (`outdated` 1) then `e2e` (`passed` 1, `not_run` 1), and `by_milestone` includes `"Release 1"` and `"No milestone"`

#### Scenario: Unknown result and new keys
- GIVEN an export whose case `TC-UI-003` has `effective_result` `skipped` and a key `flaky` the console does not know
- WHEN the list is requested
- THEN `TC-UI-003` has `effective_result` `skipped`, is counted under `other`, and the response is 200

### REQ-QA-004: Case detail
<!-- base: e383217d3f8240acbcea9869c44cedb6a3985b18252de51ebcaa375c3b264869 -->
WHEN a client requests `GET /api/qa/cases/{project}/{id}`, the server SHALL return the case with the fields of REQ-QA-001 (including its `milestones`, `epics`, `beads`, `assignees`, and `trace_unavailable` per REQ-QA-020) plus `preconditions`, `steps` and `expected` as the export lists them, `bug` as `null` when the case has none, else `id` and, when that bead is in the project's export snapshot (REQ-BEADS-012), its `title`, `status` and `priority`, and `latest_run` and `latest_run_reason` (REQ-QA-005); and SHALL respond 404 when the project or the case does not exist.

#### Scenario: Failed case with bug and traceability
- GIVEN case `TC-UI-115` with effective result `failed`, `bug` `gin-console-3kd` (an open P1 bead), and `REQ-UI-010` linked to epic `e-1` under milestone `m-1`
- WHEN a client requests `/api/qa/cases/alpha/TC-UI-115`
- THEN `bug` is `{id: "gin-console-3kd", title: …, status: "open", priority: 1}`, `milestones` includes `m-1`, `epics` includes `e-1`, and the steps and expected results of the case are returned

#### Scenario: Bug not in the snapshot
- GIVEN case `TC-UI-116` whose `bug` names a bead the project does not have
- WHEN its detail is requested
- THEN `bug` has only its `id`

#### Scenario: Unknown case
- GIVEN no case `TC-UI-999`
- WHEN a client requests `/api/qa/cases/alpha/TC-UI-999`
- THEN the response is 404

### REQ-QA-010: Tests page
<!-- base: c04a7b48ecf5a1c3f61276ce4196d9780ae81c460a9a278e76b94df387a98cf3 -->
The frontend SHALL offer a Tests page at `/tests?project=<name>` that shows, for the current project (REQ-UI-124), a clickable status KPI strip (`Total`, `Passed`, `Failed`, `Blocked`, `Outdated`, `Not run`) with semantic colors and pass-rate percentage, a collapsible tabbed breakdown (`By capability`, `By type`, `By milestone`) whose non-zero counts activate the corresponding group and result filters, a filter bar for `capability`, `type`, `result`, `milestone`, `assignee`, and a search `q` matching id, title, milestone, bead, or assignee kept in the URL as `capability`, `type`, `result`, `milestone`, `assignee`, and `q`, and a structured cases table (stacked cards below desktop width) showing each case's id and title linking to its case page, semantic result badge (with `"Last recorded: <result>"` when `result` differs) and bug link when `effective_result` is `failed`, type and priority badges, milestone link(s), and linked bead/assignee chip(s) (`+N` when multiple). WHEN `trace_unavailable` is true, the page SHALL display a non-blocking notice while keeping all cases visible. All typography SHALL follow REQ-UI-137 and REQ-UI-139, and the page SHALL NOT scroll sideways at 390px.

#### Scenario: KPI strip, breakdown, and traceability table
- GIVEN project `alpha` with the cases of REQ-QA-001
- WHEN the user opens `/tests?project=alpha`
- THEN the status KPI strip shows totals for all effective results, the cases table renders `TC-UI-001` with a semantic `outdated` badge, `"Last recorded: passed"`, and its milestone link to `/milestones/alpha/m-1`, and activating the `Failed` KPI card sets `result=failed` in the URL

#### Scenario: Breakdown count and milestone/assignee filters
- GIVEN the Tests page of `alpha`
- WHEN the user expands the Breakdown section, activates the `outdated` count of `ui`, or picks `milestone=m-1` and `assignee=alice`
- THEN the URL reflects the active filters (`capability=ui&result=outdated` or `milestone=m-1&assignee=alice`) and only matching cases appear

#### Scenario: Failed with bug
- GIVEN case `TC-UI-115` failed with `bug` `gin-console-3kd` and case `TC-UI-116` passed with `bug` `gin-console-4aa`
- WHEN the user filters on `failed`
- THEN `TC-UI-115` is listed with a link to `/beads/alpha/gin-console-3kd`, and `TC-UI-116` is not listed

### REQ-QA-011: Case page
<!-- base: c5aa52d254f057bab185f17abb5528d55630f9f38c31d11fcf43809e5928345d -->
The frontend SHALL show a case at `/tests/<project>/<id>` with the top context-aware breadcrumb of REQ-QA-021, a clear header displaying its monospace id, semantic result and priority badges, capability, type, `"Last recorded: <result>"` when `result` differs, and prominent title; a Traceability panel listing its linked milestones (`/milestones/<project>/<id>`), linked epics and beads (`/beads/<project>/<id>` with status and assignee), deduplicated assignees, requirements linking to the traceability matrix (REQ-REQUIREMENTS-015), and a highlighted bug callout (`id`, `title`, `status`, `P<n>` linking to the bead page) when present; card-framed Preconditions, Steps, and Expected results sections; and a `"Latest run"` section showing the run's folder, start time, duration when finished, semantic status badge, error, and each step with its number, title, semantic status badge, error and, when `screenshot` is true, a thumbnail from REQ-QA-006 opening a lightbox per REQ-BEADS-030 with the step's number and title as caption. WHEN `latest_run` is `null`, the section SHALL read `"No run recorded"` for `no_run`, `"Run folder is not on this host"` for `not_on_host` and `"Run files cannot be read"` for `invalid`.

#### Scenario: Traceability panel and run with screenshots
- GIVEN case `TC-UI-115` linked to milestone `m-1`, epic `e-1`, bead `e-1.1` (assignee `bob`), `REQ-UI-010`, bug `gin-console-3kd`, and a latest run with two steps (step 1 screenshot, step 2 failed with error)
- WHEN the user opens `/tests/alpha/TC-UI-115` and activates the thumbnail of step 1
- THEN the top breadcrumb renders above the header, the Traceability panel links to `m-1`, `e-1`, `e-1.1`, `REQ-UI-010`, and `gin-console-3kd`, both steps show semantic status badges, and the lightbox shows step 1's screenshot

#### Scenario: Run not here
- GIVEN case `TC-UI-121` whose run folder is not on the console host
- WHEN its page opens
- THEN `"Latest run"` reads `"Run folder is not on this host"`

### REQ-QA-014: Trends request
<!-- base: d76a7cdaa31215a5c988989260c31ec05525fb1b6bd24c15739f8de23c9f1c55 -->
WHEN a client requests `GET /api/qa/trends/{project}?days=<n>&tz=<zone>&capability=<cap>&milestone=<id>`, the server SHALL take `days` in 7, 30 or 90 (default 30), `tz` as an IANA time zone (default `UTC`), an optional `capability`, and an optional `milestone`; the window SHALL be the `days` local days in `tz` that end today, starting at 00:00 of the first. The server SHALL run `gin-qa runs export --format json --since <UTC date of the window start>` in the project's directory, keep the runs whose `at` falls in the window and, with `capability`, only that capability's and, with `milestone`, only runs of cases linked to that milestone per REQ-QA-020, and SHALL return `days` (the local dates of the window, oldest first), `tz`, `summary` and `volume` (REQ-QA-022), `milestones` (available `{id, title}` list for the project), `trace_unavailable` (`bool`), the sections of REQ-QA-015 to REQ-QA-017, and `problems` (the export's `problems`). The server SHALL respond 422 for another `days` or an unknown `tz`, 404 as REQ-QA-002 says, and 502 with `error` and `cause` as REQ-QA-002 says, the cause `outdated` when the output has no `runs` list or gin-qa has no `runs` command. It SHALL keep the export for 60 seconds per project and start date, run at most one per project and date at a time, not keep a failure, and forget it on `POST /api/refresh`.

#### Scenario: Window in the browser's zone
- GIVEN today is 2026-11-28 in `Asia/Ho_Chi_Minh` and project `alpha` has runs at `2026-11-21T16:59:59Z` and `2026-11-21T17:00:00Z`
- WHEN a client requests `/api/qa/trends/alpha?days=7&tz=Asia/Ho_Chi_Minh`
- THEN gin-qa ran with `--since 2026-11-21`, `days` lists 2026-11-22 to 2026-11-28, and only the run at `17:00:00Z` counts

#### Scenario: Milestone filter scopes runs
- GIVEN `TC-UI-001` belongs to milestone `m-1` and `TC-BEADS-001` belongs to milestone `m-2`, both with runs in the last 30 days
- WHEN a client requests `/api/qa/trends/alpha?days=30&milestone=m-1`
- THEN `summary`, `volume`, `pass_rate`, `flaky`, `time_to_fix`, and `still_failing` count only runs of `TC-UI-001`, and `milestones` lists both `m-1` and `m-2`

#### Scenario: Bad window
- GIVEN project `alpha`
- WHEN a client requests `days=14` or `tz=Mars/Base`
- THEN the response is 422 and gin-qa did not run

#### Scenario: Old gin-qa
- GIVEN a gin-qa that answers `invalid choice: 'runs'`
- WHEN the trends of `alpha` are requested
- THEN the response is 502 with the cause `outdated`

#### Scenario: Problems kept
- GIVEN an export with two runs and the problem `qa/runs/2026-11/bao.jsonl:4: not JSON`
- WHEN the trends are requested
- THEN the response is 200, counts the two runs and lists the problem

#### Scenario: Cache
- GIVEN the trends of `alpha` for 30 days were read 10 seconds ago
- WHEN they are requested again with `capability=ui`, then after `POST /api/refresh`
- THEN the export did not run for the first request and ran again for the second

### REQ-QA-018: Trends tab
<!-- base: bdddd3295fd36890636cf27fae41cbe229f38782ee05f1f9bcc409cf5fefbb75 -->
The Tests page SHALL show tabs Cases and Trends, Cases by default with the content of REQ-QA-010, and Trends at `?tab=trends`. The Trends tab SHALL request REQ-QA-014 for the current project (REQ-UI-124) with the browser's time zone and show a window choice of 7, 30 and 90 days kept in the URL as `days`, `capability` and `milestone` filters kept in the URL and shared with the Cases tab, a 5-card headline KPI strip from REQ-QA-022 (`Pass rate`, `Runs executed`, `Flaky cases`, `Median time to fix`, `Still failing`) each with a short plain-English description, a pass-rate line chart of REQ-QA-015 with a visible legend, rich tooltips displaying `<rate>% (<passed>/<total>)`, and a gap on a `null` rate, a daily stacked passed/failed run-volume bar chart from REQ-QA-022, descriptive card-framed tables for flaky cases (with semantic result badges and case links), time to fix (`"< 1 min"` below a minute, `"No fix yet"` with no fix), and cases still failing (with failing duration and bug links). Each chart SHALL have a text label for assistive technology, and the tab SHALL NOT make the page scroll sideways at 390px.

#### Scenario: Open the tab with KPIs and charts
- GIVEN project `alpha` with the trends of REQ-QA-015 to REQ-QA-017 and REQ-QA-022
- WHEN the user opens `/tests?project=alpha&tab=trends`
- THEN the tab shows 30 days selected, the 5 headline KPI cards with descriptions, the pass-rate line chart with legend, the daily run-volume bar chart, `TC-UI-001` among the flaky cases linking to `/tests/alpha/TC-UI-001`, a median of `"1 h 45 min"`, and `TC-BEADS-001` linking to `/beads/alpha/gin-console-3kd`

#### Scenario: Change window, capability, and milestone
- GIVEN the Trends tab of `alpha`
- WHEN the user picks 7 days, capability `ui`, and milestone `m-1`
- THEN the URL holds `tab=trends&days=7&capability=ui&milestone=m-1` and the tab requests `days=7&capability=ui&milestone=m-1`

### REQ-UI-057: Current destination
<!-- base: 565d602314c1f184dae1d635c51cec6b2fd1ad5eb9fbd5103454f2af2e4f220c -->
The "Main" navigation SHALL mark the link of the page being shown with `aria-current="page"` and a visible highlight: Overview on `/`, Beads on `/beads`, My work on `/my-tasks`, Milestones on `/milestones` and `/milestones/<project>/<id>`, Requirements on every path under `/requirements`, Tests on `/tests` and `/tests/...`, Reports on `/reports`. On a bead page it SHALL mark the link of the page the user opened the bead from in this browser tab (REQ-UI-073: Overview, My work, Milestones, Requirements, Tests or Reports), and Beads when the bead was opened from the Beads page, another bead page, or by its address. Below 768px, WHILE the current destination is one of the links folded into "More" (Requirements, Tests, Reports, or a bead opened from Requirements, Tests or Reports), the "More" button SHALL show a visible active highlight and the matching link inside the opened "More" menu SHALL carry `aria-current="page"`. It SHALL mark no link on the page of REQ-UI-125 and SHALL mark no other link.

#### Scenario: Bead page by address
- GIVEN the URL `/beads/alpha/a-1` opened in a new tab
- WHEN the page loads
- THEN only the Beads link has `aria-current="page"`

#### Scenario: Bead page from My work
- GIVEN the user opened `a-1` from the My work page
- WHEN the bead page is shown
- THEN only the My work link has `aria-current="page"`

#### Scenario: Bead page from Tests
- GIVEN the user opened `a-1` from the Tests page or a test case page
- WHEN the bead page is shown
- THEN only the Tests link has `aria-current="page"` (and on a 390px viewport, the `"More"` button shows the active highlight and only the Tests link inside the opened menu has `aria-current="page"`)

#### Scenario: Milestone page
- GIVEN the URL `/milestones/alpha/m-1`
- WHEN the page loads
- THEN only the Milestones link has `aria-current="page"`

#### Scenario: Reports page on phone
- GIVEN a window 390px wide and the URL `/reports?project=alpha`
- WHEN the page loads and the user opens "More"
- THEN the "More" button shows the active highlight, none of the four primary links has `aria-current="page"`, and inside the opened menu only the Reports link has `aria-current="page"`

#### Scenario: Address of a retired page
- GIVEN the URL `/sessions/alpha/s-1`
- WHEN the page loads
- THEN the page of REQ-UI-125 is shown and no link has `aria-current="page"` and the "More" button is not highlighted

#### Scenario: Change page via More menu
- GIVEN the My work page is shown in a window 390px wide
- WHEN the user opens "More" and clicks "Reports"
- THEN the menu closes, the Reports page opens, and the "More" button shows the active highlight

#### Scenario: Bead page from Overview
- GIVEN the user opened `a-1` from the Overview page
- WHEN the bead page is shown
- THEN only the Overview link has `aria-current="page"`

#### Scenario: Bead page from Requirements on phone
- GIVEN a window 390px wide and the user opened `a-1` from the Matrix section
- WHEN the bead page is shown
- THEN the "More" button shows the active highlight and inside the opened menu only the Requirements link has `aria-current="page"`

### REQ-UI-072: Breadcrumb
<!-- base: bb47458a116efe0c18dd5ef5ba9a1becbb840ea479ca6f9d0cff2424f63bd2ca -->
WHEN a bead is shown as a page, not as the details panel of another view, the bead page SHALL show a navigation labelled "Breadcrumb" with an ordered list of: one link to the remembered place (REQ-UI-073) named for it, which is "Beads" followed by the name of its view and, when a filter is active (REQ-UI-143), ", N filters" where N counts the active filters, the title of the milestone with the same view and filter count for the Beads tab of a milestone page, the title of the milestone for its other tabs, "Tests" (with " › Trends" when on Trends or ", N filters" when Tests filters are active) for the Tests page, or "Overview", "My work", "Requirements" or "Reports"; then the title of the bead's parent as a link to its page when it has one; then the title of the bead marked `aria-current="page"`. Each title SHALL be cut short to one line with the full title and the id as its `title`. Under 640px the breadcrumb SHALL show only the first link.

#### Scenario: Place and filters
- GIVEN the Beads page was last at `?project=a&view=board&status=open&q=fix`
- WHEN the bead page of `a-1` titled "Fix login" is shown
- THEN the breadcrumb reads "Beads › Board, 2 filters" then "Fix login", and the first link goes to `/beads?project=a&view=board&status=open&q=fix`

#### Scenario: Parent
- GIVEN the bead `a-2` has the parent `a-1` titled "Checkout"
- WHEN the bead page of `a-2` is shown
- THEN the breadcrumb has a link "Checkout" to `/beads/a/a-1` before the title of `a-2`

#### Scenario: No remembered place
- GIVEN no page was remembered in this tab
- WHEN the bead page of `a-1` is shown
- THEN the breadcrumb reads "Beads" then the title of `a-1`, and "Beads" goes to `/beads?project=a`

#### Scenario: Details panel
- GIVEN a bead shown in the details panel of the List view
- WHEN the panel is shown
- THEN it has no breadcrumb and keeps its "Open page" link

#### Scenario: From a milestone page
- GIVEN the Beads tab of milestone `m2` titled "Checkout v2" of project `a` was last at `?tab=beads&view=board&status=open`
- WHEN the bead page of `a-1` is shown
- THEN the breadcrumb reads "Checkout v2 › Board, 1 filter" then the title of `a-1`, and the first link goes to `/milestones/a/m2?tab=beads&view=board&status=open`

#### Scenario: From My work
- GIVEN the My work page was last at `/my-tasks?project=a`
- WHEN the user opens `a-1` from it
- THEN the breadcrumb reads "My work" then the title of `a-1`, and "My work" goes to `/my-tasks?project=a`

#### Scenario: Show closed and the milestone
- GIVEN the Beads page was last at `?project=a&view=list&closed=1&milestone=all&kind=technical`, and `a` has a current milestone
- WHEN the bead page of `a-1` is shown
- THEN the breadcrumb reads "Beads › List, 2 filters" then the title of `a-1`

#### Scenario: From Overview
- GIVEN the Overview page was shown last
- WHEN the user opens `a-1` from it
- THEN the breadcrumb reads "Overview" then the title of `a-1`, and "Overview" goes to `/`

#### Scenario: From Requirements
- GIVEN the Matrix section was last at `/requirements/matrix?project=a&status=untested&req=REQ-AUTH-001`
- WHEN the user opens `a-1` from the details of `REQ-AUTH-001`
- THEN the breadcrumb reads "Requirements" then the title of `a-1`, and "Requirements" goes to `/requirements/matrix?project=a&status=untested&req=REQ-AUTH-001`

#### Scenario: From Tests
- GIVEN the Tests page was last at `/tests?project=a&milestone=m1&result=failed`
- WHEN the user opens linked bug or bead `a-1` from Tests
- THEN the breadcrumb reads "Tests, 2 filters" then the title of `a-1`, and the first link goes to `/tests?project=a&milestone=m1&result=failed`

### REQ-UI-073: Remembered place
<!-- base: 9e85a65bc32664cea8df25cc5a081aeeb381f1d22bad48bb865d1ed7ec231cd6 -->
The Overview page, the Beads page, the My Tasks page, the Reports page, the Requirements pages, the Tests page and the milestone page (any tab) SHALL remember their path and URL query for the current browser tab, the one shown last replacing the others, SHALL use it for the first link of the bead breadcrumb (REQ-UI-072), the case page breadcrumb (REQ-QA-021), and the marked navigation link (REQ-UI-057) when it is the Overview page or of the target item's project (falling back to `/beads?project=<project>` on a bead page and `/tests?project=<project>` on a case page otherwise), SHALL NOT change it when the user goes from bead to bead or from a case page to a linked bead, and IF the browser refuses to store it, THEN SHALL keep it for the visit without an error.

#### Scenario: Back to the Board with its filters
- GIVEN the Board with the filter status "open" is shown
- WHEN the user opens a card and then uses the first link of the breadcrumb
- THEN the Board is shown with the filter status "open"

#### Scenario: From bead to bead
- GIVEN the user came from the Board with filters and opens a related bead from the bead page
- WHEN the related bead is shown and the first link of the breadcrumb is used
- THEN the Board with the same filters is shown

#### Scenario: Other project
- GIVEN the remembered place is the Beads page of project `a`
- WHEN the bead page of a bead of project `b` is shown
- THEN the first link goes to `/beads?project=b`

#### Scenario: Reload
- GIVEN the Beads page was last at `view=focus` in this tab
- WHEN the bead page is reloaded
- THEN its breadcrumb still returns to the Focus view

#### Scenario: Storage refused
- GIVEN the browser throws when the place is stored
- WHEN the user opens a bead and uses the breadcrumb
- THEN the remembered place of this visit is used and no error is shown

#### Scenario: Milestone page last
- GIVEN the user opened the Beads page and then the Beads tab of milestone `m2` with the Graph view
- WHEN the user opens a node's bead page and uses the first link of the breadcrumb
- THEN the Graph view of the Beads tab of `m2` is shown

#### Scenario: My Tasks of another project
- GIVEN My Tasks was last at `/my-tasks?project=a`
- WHEN the bead page of a bead of project `b` is opened by its address
- THEN the first link reads "Beads" and goes to `/beads?project=b`

#### Scenario: Overview with beads of two projects
- GIVEN the Overview page was shown last and the current project is `a`
- WHEN the user opens a bead of project `b` from it
- THEN the breadcrumb reads "Overview" and returns to `/`

#### Scenario: Back to Tests with filters
- GIVEN the Tests page was last at `/tests?project=a&milestone=m1&assignee=alice`
- WHEN the user opens `TC-UI-001` and then clicks a linked bead `a-1` from `TC-UI-001`
- THEN both `TC-UI-001` and `a-1` remember `/tests?project=a&milestone=m1&assignee=alice` as their first breadcrumb link

## REMOVED

## RETIRED
