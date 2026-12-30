# Qa

## Purpose

## Diagrams

- [case-run-activity](diagrams/case-run-activity.md)
- [readiness-activity](diagrams/readiness-activity.md)
- [readiness-state](diagrams/readiness-state.md)
- [trends-activity](diagrams/trends-activity.md)

## Use Cases

- [check-release-readiness](use-cases/check-release-readiness.md)
- [review-test-results](use-cases/review-test-results.md)
- [review-test-trends](use-cases/review-test-trends.md)

## Requirements

### REQ-QA-001: Case list
WHEN a client requests `GET /api/qa/cases?project=<name>`, the server SHALL run `gin-qa cases export --format json` in the project's directory (running the cached `gin specs trace` concurrently on cold cache per REQ-QA-020) and SHALL return `cases`, one row per case sorted by `id`, each with `id`, `title`, `capability`, `type`, `priority`, `result`, `effective_result`, `reqs` (the `id` of each entry of its `reqs`), `bug` (the case's `bug`, or `null` when it is empty), `file`, and the traceability fields `milestones`, `epics`, `beads`, and `assignees` of REQ-QA-020, without its steps; `counts`: `by_capability`, `by_type`, and `by_milestone` (with `id` or `null` for `"No milestone"`), each a list of rows sorted by name, with `name` and the number of cases per effective result in `passed`, `failed`, `blocked`, `not_run`, `outdated` and `other` (any other value), and `total`; and `trace_unavailable` (`bool`). The server SHALL ignore keys of the export it does not use.

#### Scenario: Rows, traceability, and counts
- GIVEN project `alpha` whose export holds `TC-UI-002` (ui, e2e, `passed`), `TC-UI-001` (ui, api, `outdated`, result `passed`, linked to milestone `m-1` "Release 1") and `TC-BEADS-001` (beads, e2e, `not run`, unlinked)
- WHEN a client requests `/api/qa/cases?project=alpha`
- THEN `cases` lists `TC-BEADS-001`, `TC-UI-001` and `TC-UI-002`, `TC-UI-001` has `result` `passed`, `effective_result` `outdated`, and `milestones` containing `m-1`, `by_capability` is `beads` (`not_run` 1, `total` 1) then `ui` (`passed` 1, `outdated` 1, `total` 2), `by_type` is `api` (`outdated` 1) then `e2e` (`passed` 1, `not_run` 1), and `by_milestone` includes `"Release 1"` and `"No milestone"`

#### Scenario: Unknown result and new keys
- GIVEN an export whose case `TC-UI-003` has `effective_result` `skipped` and a key `flaky` the console does not know
- WHEN the list is requested
- THEN `TC-UI-003` has `effective_result` `skipped`, is counted under `other`, and the response is 200

### REQ-QA-002: QA errors
The QA endpoints SHALL respond 404 for a project that is not configured, whose directory is missing, or that REQ-AUTH-007 hides from the user, checked before any cache is read, and 502 with `error` and `cause` WHEN `gin-qa` fails, does not answer in 30 seconds, or prints what the server does not understand: the cause `missing` when `gin-qa` is not found, `outdated` when the output has no `cases` list or a case without `effective_result`, else `null`. A failure of one source SHALL NOT fail an endpoint that does not need it.

#### Scenario: No gin-qa
- GIVEN a console host without `gin-qa`
- WHEN the case list of `alpha` is requested
- THEN the response is 502 with the cause `missing`

#### Scenario: Old gin-qa
- GIVEN a `gin-qa` whose export has cases without `effective_result`
- WHEN the case list is requested
- THEN the response is 502 with the cause `outdated`

#### Scenario: Timeout
- GIVEN an export that does not answer in 30 seconds
- WHEN the case list is requested
- THEN the response is 502 with an error naming the timeout and the cause `null`

#### Scenario: Hidden project
- GIVEN auth is on and user `bao` may see only `beta`
- WHEN `bao` requests the case list, a case and the readiness of `alpha`
- THEN every response is 404 and `gin-qa` did not run

### REQ-QA-003: QA cache
Type: non-functional
Category: performance
The server SHALL keep the answer of `gin-qa cases export` for 60 seconds per project, SHALL run at most one per project at a time, SHALL NOT keep a failure, and SHALL forget it on `POST /api/refresh`.

#### Scenario: Two readers
- GIVEN no kept answer
- WHEN two clients request the case list of the same project at once
- THEN the export runs once and both get its answer

#### Scenario: Refresh
- GIVEN a kept answer
- WHEN `POST /api/refresh` is sent and the case list is requested
- THEN the export runs again

#### Scenario: Failure
- GIVEN an export that failed
- WHEN the case list is requested again
- THEN the export runs again

### REQ-QA-004: Case detail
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

### REQ-QA-005: Latest run of a case
Type: business-rule
The latest run of a case SHALL be the run its `run` names. The server SHALL read `<run>/<id in lower case>/result.json` only when `run` is a relative path with no `..` part, no `\`, no NUL and no `:`, and the folder, with every symlink resolved, is inside the project's `path`; it SHALL read at most 1 MB of it. `latest_run` SHALL be `null` with `latest_run_reason` `no_run` when `run` is empty, `not_on_host` when the folder or `result.json` does not exist, and `invalid` when `run` breaks those rules, `result.json` is over 1 MB or is not a JSON object with a `steps` list. Otherwise `latest_run_reason` SHALL be `null` and `latest_run` SHALL hold `folder` (the `run` as written), `status`, `started`, `finished` and `error` of `result.json`, and `steps`, each with `n` (1, 2, … in order), `title`, `status`, `error` and `screenshot`: true only when the step's `screenshot` is a plain file name (letters, digits, `.`, `_` and `-`, no `/`) that names, in that folder, an image available as REQ-BEADS-027 says for a file inside the project.

#### Scenario: E2E run
- GIVEN case `TC-UI-115` with `run` `qa/evidence/2026-11-23T10-34-33` and the file `qa/evidence/2026-11-23T10-34-33/tc-ui-115/result.json` with status `passed` and two steps whose screenshots `01.png` and `02.png` exist, `02.png` being text
- WHEN its detail is requested
- THEN `latest_run` has `folder` `qa/evidence/2026-11-23T10-34-33`, `status` `passed`, and steps 1 and 2 with `screenshot` true and false

#### Scenario: No run here
- GIVEN case `TC-UI-120` with an empty `run`, case `TC-UI-121` whose run folder was deleted, and api case `TC-SERVER-001` whose run folder has no `tc-server-001/result.json`
- WHEN their details are requested
- THEN `latest_run` is `null` with the reasons `no_run`, `not_on_host` and `not_on_host`

#### Scenario: Refused run
- GIVEN case `TC-UI-122` with `run` `../outside/r1`, and case `TC-UI-123` whose `result.json` names the screenshot `../../secret.png`
- WHEN their details are requested
- THEN `TC-UI-122` has `latest_run` `null` with the reason `invalid`, and the step of `TC-UI-123` has `screenshot` false

### REQ-QA-006: Step screenshot request
WHEN a client requests `GET /api/qa/cases/{project}/{id}/run/steps/{n}/screenshot`, the server SHALL find step `n` of the case's latest run again as REQ-QA-005 says and, when its `screenshot` is true after checking the file again as REQ-BEADS-027 says, SHALL respond 200 with the file's bytes, `Content-Type` from its first bytes, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox; default-src 'none'`, `Content-Disposition: inline` and `Cache-Control: private, no-cache`. It SHALL respond 404 with the body `{"error":"not found"}`, without saying why, in every other case, and SHALL NOT take a path from the client.

#### Scenario: Served
- GIVEN step 1 of the latest run of `TC-UI-115`, a PNG screenshot of 150 KB
- WHEN a client requests `/api/qa/cases/alpha/TC-UI-115/run/steps/1/screenshot`
- THEN the response is 200 with `image/png`, the file's bytes and the four headers

#### Scenario: Not served
- GIVEN step 2 of that run, whose screenshot is text, and a run with two steps
- WHEN a client requests steps 2, 3 and 0, and step 1 of `TC-UI-999`
- THEN every response is 404 with the same body

### REQ-QA-007: Readiness scope
Type: business-rule
The readiness of a milestone SHALL cover: its epics, every epic that `gin milestone show <milestone> --json` lists, closed or not; its requirements, every requirement of `gin specs trace --all` whose `state` is not `removed` and that has a change with `op` `added` or `modified` whose `epic` is one of its epics, archived or not; and its cases, every case of `gin-qa cases export` with one of its requirements among its `reqs`.

#### Scenario: Requirements of the milestone
- GIVEN milestone `m2` with epics `e1` and `e2`, `REQ-UI-001` added by `e1`, `REQ-UI-002` modified by `e2` in an archived change, `REQ-UI-003` modified by `e9` of another milestone, and `REQ-UI-004` added by `e1` and since removed
- WHEN its readiness is worked out
- THEN its requirements are `REQ-UI-001` and `REQ-UI-002`, and its cases are those that list either of them

### REQ-QA-008: Readiness checklist
Type: business-rule
The readiness of a milestone SHALL have four items, each with `state` `pass`, `fail` or `unknown` and the list that explains it:
- `cases`, "Every requirement has a case": `pass` when each requirement of the milestone (REQ-QA-007) has at least one case; the list holds the requirements without a case;
- `results`, "Every case passed since its requirement changed": `pass` when each case of the milestone has the effective result `passed`; the list holds the other cases with their effective result and `bug`;
- `bugs`, "No open P0 or P1 bug": `pass` when no bug (REQ-REPORTS-039) that is not closed and has `priority` 0 or 1 has its source epic (REQ-REPORTS-040) among the milestone's epics or has no source epic; the list holds those bugs, each with `id`, `title`, `priority` and its source epic or `null`;
- `gates`, "Every epic shipped": `pass` when each epic of the milestone has its five gates (`requirement_confirmed`, `plan_approved`, `orchestration_ready`, `implementation_complete`, `shipped`) of `gin state --workflow-id <epic> --format json` each `satisfied` or starting with `waived`; the list holds the other epics, each with its first gate in that order that is neither, or `unknown` when its `gin state` failed.

An item SHALL be `unknown` when a source it needs fails (the export or the trace for `cases` and `results`, the export snapshot for `bugs`), and `gates` SHALL be `unknown` when no epic has an unmet gate and the `gin state` of at least one epic failed. `cases` and `results` SHALL be `pass` with the note "No requirement changed" when the milestone has no requirement, and `gates` with the note "No epic" when it has no epic. The checklist SHALL have `verdict` `ready` when the four items are `pass`, `not_ready` when one is `fail`, else `unknown`.

#### Scenario: Not ready
- GIVEN milestone `m2` whose requirement `REQ-UI-001` has `TC-UI-001` (`passed`) and `TC-UI-002` (`outdated`), whose requirement `REQ-UI-002` has no case, with an open P1 bug from `e1`, an open P0 bug of unknown source, an open P1 bug from `e9` of another milestone, and epic `e2` whose `implementation_complete` is unmet
- WHEN its readiness is worked out
- THEN `cases` fails listing `REQ-UI-002`, `results` fails listing `TC-UI-002` as `outdated`, `bugs` fails listing the two bugs and not the one of `e9`, `gates` fails listing `e2` at `implementation_complete`, and the verdict is `not_ready`

#### Scenario: Ready
- GIVEN milestone `m1` whose cases are all `passed`, every requirement with a case, no open P0 or P1 bug in scope, and both epics with every gate `satisfied` but `plan_approved` of one `waived(spike only)`
- WHEN its readiness is worked out
- THEN the four items pass and the verdict is `ready`

#### Scenario: Not run, failed and blocked
- GIVEN a milestone whose cases are `TC-1` (`not run`), `TC-2` (`failed`, bug `b-7`) and `TC-3` (`blocked`)
- WHEN its readiness is worked out
- THEN `results` fails listing the three, `TC-2` with `b-7`

#### Scenario: Unknown
- GIVEN milestone `m2` with no open P0 or P1 bug, every gate of `e1` satisfied, a `gin state` of `e2` that fails, and a console host without `gin-qa`
- WHEN its readiness is worked out
- THEN `cases` and `results` are `unknown`, `bugs` passes, `gates` is `unknown` listing `e2` as `unknown`, and the verdict is `unknown`

#### Scenario: Technical milestone
- GIVEN milestone `m3` whose only epic changed no requirement and is shipped
- WHEN its readiness is worked out
- THEN `cases` and `results` pass with the note "No requirement changed", and the verdict is `ready` when `bugs` passes

### REQ-QA-009: Readiness request
WHEN a client requests `GET /api/qa/readiness/{project}/{milestone}`, the server SHALL return `milestone` (`id` and `title`), `epics` (`id`, `title` and `status` of each epic of REQ-QA-007), `generated_at`, `verdict` and the four items of REQ-QA-008, each with `state`, `note` (or `null`), `error` (the message of the source that made it `unknown`, or `null`) and its list. It SHALL take the export from the cache of REQ-QA-003 and keep the answer of `gin specs trace --all` as REQ-REQUIREMENTS-006 says, run `gin state` for at most four epics at a time, keep each epic's gates for 60 seconds, forget them on `POST /api/refresh`, and respond 404 when the project is not found (REQ-QA-002) or the milestone does not exist, and 502 with `error` when `gin milestone show` fails.

#### Scenario: Checklist served
- GIVEN milestone `m2` of `alpha` with three epics
- WHEN a client requests `/api/qa/readiness/alpha/m2`
- THEN the response is 200 with the milestone, three epics, a verdict and the items `cases`, `results`, `bugs` and `gates` in that order

#### Scenario: Gates fan out
- GIVEN milestone `m4` with ten epics and no kept gates
- WHEN its readiness is requested twice within 60 seconds
- THEN no more than four `gin state` processes ran at a time, each epic's ran once, and the second answer started no `gin state`

#### Scenario: Unknown milestone
- GIVEN no milestone `m9` in `alpha`
- WHEN a client requests `/api/qa/readiness/alpha/m9`
- THEN the response is 404

### REQ-QA-010: Tests page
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
The frontend SHALL show a case at `/tests/<project>/<id>` with the top context-aware breadcrumb of REQ-QA-021, a clear header displaying its monospace id, semantic result and priority badges, capability, type, `"Last recorded: <result>"` when `result` differs, and prominent title; a Traceability panel listing its linked milestones (`/milestones/<project>/<id>`), linked epics and beads (`/beads/<project>/<id>` with status and assignee), deduplicated assignees, requirements linking to the traceability matrix (REQ-REQUIREMENTS-015), and a highlighted bug callout (`id`, `title`, `status`, `P<n>` linking to the bead page) when present; card-framed Preconditions, Steps, and Expected results sections; and a `"Latest run"` section showing the run's folder, start time, duration when finished, semantic status badge, error, and each step with its number, title, semantic status badge, error and, when `screenshot` is true, a thumbnail from REQ-QA-006 opening a lightbox per REQ-BEADS-030 with the step's number and title as caption. WHEN `latest_run` is `null`, the section SHALL read `"No run recorded"` for `no_run`, `"Run folder is not on this host"` for `not_on_host` and `"Run files cannot be read"` for `invalid`.

#### Scenario: Traceability panel and run with screenshots
- GIVEN case `TC-UI-115` linked to milestone `m-1`, epic `e-1`, bead `e-1.1` (assignee `bob`), `REQ-UI-010`, bug `gin-console-3kd`, and a latest run with two steps (step 1 screenshot, step 2 failed with error)
- WHEN the user opens `/tests/alpha/TC-UI-115` and activates the thumbnail of step 1
- THEN the top breadcrumb renders above the header, the Traceability panel links to `m-1`, `e-1`, `e-1.1`, `REQ-UI-010`, and `gin-console-3kd`, both steps show semantic status badges, and the lightbox shows step 1's screenshot

#### Scenario: Run not here
- GIVEN case `TC-UI-121` whose run folder is not on the console host
- WHEN its page opens
- THEN `"Latest run"` reads `"Run folder is not on this host"`

### REQ-QA-012: Readiness tab
WHILE the Readiness tab of a milestone page is shown, the page SHALL show the verdict of REQ-QA-009 as "Ready", "Not ready" or "Unknown", and the four items in order, each with its title, a mark for `pass`, `fail` or `unknown` that is not told by colour alone, the number of entries of its list, its note or error, and a control that shows its list: requirements linking to their details in the traceability matrix, cases linking to their case pages with their effective result and bug, bugs linking to their bead pages with `P<n>` and their source epic or "Unknown source", and epics linking to their bead pages with the gate they wait on. WHILE the checklist loads, the tab SHALL say so, and WHEN the request fails it SHALL show the error and a "Try again" control.

#### Scenario: Not ready milestone
- GIVEN the readiness of `m2` of REQ-QA-008 "Not ready"
- WHEN the user opens `/milestones/alpha/m2?tab=readiness` and opens the list of `gates`
- THEN the tab reads "Not ready", each item shows a fail mark and its count, and the list shows `e2` waiting on `implementation_complete` with a link to `/beads/alpha/e2`

#### Scenario: Failed request
- GIVEN `gin milestone show` fails for `m2`
- WHEN the Readiness tab opens
- THEN it shows the error and "Try again"

### REQ-QA-013: QA empty and failed states
WHEN the case list or a case cannot be read, the Tests page and the case page SHALL show, instead of their content, "gin-qa is not installed on the console host" for the cause `missing`, "This gin-qa is too old; run `gin-workflow/install.sh --plugin gin-qa`" for `outdated`, and the error with a "Try again" control otherwise, and the Tests page SHALL show "No test cases yet. Write them with `/gin-qa:cases`." for a project whose export holds no case.

#### Scenario: Project without gin-qa
- GIVEN project `qwikfone` on a console host without `gin-qa`
- WHEN the user opens `/tests?project=qwikfone`
- THEN the page reads "gin-qa is not installed on the console host" and shows no table

#### Scenario: No cases
- GIVEN project `beta` whose export holds an empty `cases` list
- WHEN the user opens `/tests?project=beta`
- THEN the page reads "No test cases yet. Write them with `/gin-qa:cases`."

### REQ-QA-014: Trends request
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

### REQ-QA-015: Pass rate per day
The trends SHALL hold `pass_rate`: one row per capability that has a passed or failed run in the window, sorted by name, each with `name` and `points`, one per day of `days` with `date`, `passed`, `failed` and `rate`, which is passed / (passed + failed) rounded to three decimals, or `null` when both are zero.

#### Scenario: Rate and gap
- GIVEN capability `ui` with 3 passed and 1 failed runs on 2026-11-26, none on 2026-11-27 and 2 passed on 2026-11-28, and one `blocked` run on 2026-11-27
- WHEN the trends are requested
- THEN the `ui` points read 0.75 on 2026-11-26, `null` on 2026-11-27 and 1.0 on 2026-11-28

### REQ-QA-016: Flaky cases
The trends SHALL hold `flaky`: each case that, among its runs of one `hash8` in the window, has both a passed and a failed run, with `case`, `capability` (of its last run), `flips` (the number of times the result changes between consecutive runs of the same `hash8`, summed over its `hash8` values), `last_result` and `last_at` (of its last passed or failed run), sorted by `flips` descending, then by `case`.

#### Scenario: Flips under one hash
- GIVEN `TC-UI-001` ran passed, failed, passed with `hash8` `aaaa1111`, and `TC-UI-002` ran failed with `aaaa2222` then passed with `bbbb2222`
- WHEN the trends are requested
- THEN `flaky` holds `TC-UI-001` with `flips` 2 and `last_result` `passed`, and not `TC-UI-002`

### REQ-QA-017: Time to fix
A failure streak of a case SHALL start at a failed run when the case has no open streak and end at its next passed run, whatever its `hash8`. The trends SHALL hold `time_to_fix` with `overall` and `by_capability` (sorted by name), each with `fixes` (the number of streaks that ended in the window) and `median_seconds` (the median of their durations, `null` when `fixes` is 0), and `still_failing`: each case whose streak is still open, with `case`, `capability`, `failing_since` (the streak's first failed run) and `bug` (the last non-empty `bug` of the streak's runs, else `null`), oldest first.

#### Scenario: Median and open streak
- GIVEN `TC-UI-001` failed at 10:00 and 11:00 and passed at 13:00, `TC-UI-003` failed at 09:00 and passed at 09:30, and `TC-BEADS-001` failed at 12:00 with `bug` `gin-console-3kd` and has not run since
- WHEN the trends are requested
- THEN `overall` has `fixes` 2 and `median_seconds` 6300, and `still_failing` holds `TC-BEADS-001` since 12:00 with `bug` `gin-console-3kd`

### REQ-QA-018: Trends tab
The Tests page SHALL show tabs Cases and Trends, Cases by default with the content of REQ-QA-010, and Trends at `?tab=trends`. The Trends tab SHALL request REQ-QA-014 for the current project (REQ-UI-124) with the browser's time zone and show a window choice of 7, 30 and 90 days kept in the URL as `days`, `capability` and `milestone` filters kept in the URL and shared with the Cases tab, a 5-card headline KPI strip from REQ-QA-022 (`Pass rate`, `Runs executed`, `Flaky cases`, `Median time to fix`, `Still failing`) each with a short plain-English description, a pass-rate line chart of REQ-QA-015 with a visible legend, rich tooltips displaying `<rate>% (<passed>/<total>)`, and a gap on a `null` rate, a daily stacked passed/failed run-volume bar chart from REQ-QA-022, descriptive card-framed tables for flaky cases (with semantic result badges and case links), time to fix (`"< 1 min"` below a minute, `"No fix yet"` with no fix), and cases still failing (with failing duration and bug links). Each chart SHALL have a text label for assistive technology, and the tab SHALL NOT make the page scroll sideways at 390px.

#### Scenario: Open the tab with KPIs and charts
- GIVEN project `alpha` with the trends of REQ-QA-015 to REQ-QA-017 and REQ-QA-022
- WHEN the user opens `/tests?project=alpha&tab=trends`
- THEN the tab shows 30 days selected, the 5 headline KPI cards with descriptions, the pass-rate line chart with legend, the daily run-volume bar chart, `TC-UI-001` among the flaky cases linking to `/tests/alpha/TC-UI-001`, a median of `"1 h 45 min"`, and `TC-BEADS-001` linking to `/beads/alpha/gin-console-3kd`

#### Scenario: Change window, capability, and milestone
- GIVEN the Trends tab of `alpha`
- WHEN the user picks 7 days, capability `ui`, and milestone `m-1`
- THEN the URL holds `tab=trends&days=7&capability=ui&milestone=m-1` and the tab requests `days=7&capability=ui&milestone=m-1`

### REQ-QA-019: Trends empty and failed states
WHEN the trends cannot be read, the Trends tab SHALL show, instead of its content, the texts of REQ-QA-013 for the causes `missing` and `outdated` and the error with a "Try again" control otherwise, while the Cases tab keeps working; it SHALL show "No test runs in the last <n> days. gin-qa records them when a case result, an e2e run or a tests run is written." when the window has no passed or failed run, and a note "<n> lines of the run history could not be read" when `problems` is not empty.

#### Scenario: No runs
- GIVEN project `beta` whose export holds no run in the last 30 days
- WHEN the user opens its Trends tab
- THEN the tab reads "No test runs in the last 30 days." and shows no chart

#### Scenario: Old gin-qa on the Trends tab only
- GIVEN a gin-qa without the `runs` command whose case export works
- WHEN the user opens the Trends tab, then the Cases tab
- THEN the Trends tab reads "This gin-qa is too old; run `gin-workflow/install.sh --plugin gin-qa`" and the Cases tab shows the cases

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

## Retired
