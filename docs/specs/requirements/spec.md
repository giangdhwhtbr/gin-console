# Requirements

## Purpose

## Diagrams

- [changes-activity](diagrams/changes-activity.md)
- [matrix-activity](diagrams/matrix-activity.md)
- [mockups-activity](diagrams/mockups-activity.md)

## Use Cases

- [open-a-mockup](use-cases/open-a-mockup.md)
- [read-a-change](use-cases/read-a-change.md)
- [trace-a-requirement](use-cases/trace-a-requirement.md)

## Requirements

### REQ-REQUIREMENTS-001: Requirements list
WHEN a client requests `GET /api/requirements?project=<name>`, the server SHALL return every requirement of `gin specs trace --all --format json` (run in the project directory, `schema` 1) with its id, title, capability, state (`living`, `proposed` or `removed`), status (REQ-REQUIREMENTS-002), sign-off (REQ-REQUIREMENTS-003), changes, beads (with snapshot `assignee` per REQ-REQUIREMENTS-020), cases, test files, and the snapshot-enriched `milestones` and `assignees` of REQ-REQUIREMENTS-020, and SHALL return the layout, the warnings, the skipped entries of the trace, and `snapshot_unavailable` (`bool`). `beads` and `cases` that the trace gives as null SHALL stay null.

#### Scenario: Living, removed, and snapshot enrichment
- GIVEN a trace with one living requirement linked to milestone `m-1` and assignee `alice` and one removed requirement
- WHEN the list is requested
- THEN both are returned with their state, the living requirement includes `milestones` containing `m-1` and `assignees` containing `alice`, the removed one has no status, and `snapshot_unavailable` is `false`

#### Scenario: Trace warning
- GIVEN a trace whose `beads` are null and whose warnings hold `beads: bd exited 1`
- WHEN the list is requested
- THEN the response is 200, `beads` is null and the warning is returned

#### Scenario: Legacy layout
- GIVEN a project whose trace has the layout `legacy` and no requirements
- WHEN the list is requested
- THEN the response is 200 with the layout `legacy` and an empty list

### REQ-REQUIREMENTS-002: Requirement status
Type: business-rule
The server SHALL give each living or proposed requirement the first status that applies: `failing` when a case has the effective result `failed`; `building` when the requirement is proposed or a bead of it is not closed; `unknown` when its cases are null; `covered` when it has at least one case and every case has the effective result `passed`; else `untested`. A status other than `covered` SHALL come with its reasons: `failed`, `proposed`, `open beads`, `cases unknown`, `no case`, `not run`, `outdated`. An effective result the server does not know SHALL count as not passed and be its own reason. Test files SHALL NOT change the status.

#### Scenario: Covered
- GIVEN a living requirement with closed beads and two passed cases
- WHEN the status is computed
- THEN it is `covered`

#### Scenario: Outdated case
- GIVEN a living requirement with one passed and one outdated case
- WHEN the status is computed
- THEN it is `untested` with the reason `outdated`

#### Scenario: No case
- GIVEN a living requirement with no case and one test file
- WHEN the status is computed
- THEN it is `untested` with the reason `no case`

#### Scenario: Failing beats building
- GIVEN a requirement with a failed case and an open bead
- WHEN the status is computed
- THEN it is `failing`

#### Scenario: Cases unknown
- GIVEN a living requirement with closed beads and null cases
- WHEN the status is computed
- THEN it is `unknown`

#### Scenario: Beads unknown
- GIVEN a living requirement with null beads and one passed case
- WHEN the status is computed
- THEN it is `covered`

### REQ-REQUIREMENTS-003: Requirement sign-off
The server SHALL give each requirement the sign-off of the trace as one of: `none` when it is null; `waived` when it is waived; `current` when its `current` is true; `changed` when false; `unknown version` when null; each but `none` with its actor, time, change, evidence and source.

#### Scenario: Changed after sign-off
- GIVEN a sign-off whose `current` is false
- WHEN the list is requested
- THEN the sign-off is `changed` with its actor, time and change

#### Scenario: Hash not recorded
- GIVEN a sign-off whose `current` is null and which is not waived
- WHEN the list is requested
- THEN the sign-off is `unknown version`

#### Scenario: Waived
- GIVEN a sign-off with `waived` true
- WHEN the list is requested
- THEN the sign-off is `waived` with the reason held in `evidence`

### REQ-REQUIREMENTS-004: Requirement scenarios
WHEN a client requests `GET /api/requirements/reqs/<project>/<req-id>`, the server SHALL return the title, the source and the scenarios of that requirement from `gin specs reqs --format json`, taking the entry of the living spec before one of an open change, and SHALL respond 404 for a requirement that is not there.

#### Scenario: Scenarios
- GIVEN `REQ-AUTH-001` with two scenarios
- WHEN its detail is requested
- THEN both are returned with their given, when and then lines

#### Scenario: Removed requirement
- GIVEN a requirement that only the trace knows
- WHEN its detail is requested
- THEN the response is 404

### REQ-REQUIREMENTS-005: Requirements errors
The requirements endpoints SHALL respond 404 for a project that is not configured or whose directory is missing, and 502 with `error` and `cause` WHEN gin fails, does not answer in 30 seconds, or prints what the server does not understand: the cause `outdated` when this gin has no `specs trace --all`, `schema` when the trace schema is not 1, else null. A failure of one gin command SHALL NOT fail an endpoint that does not need it.

#### Scenario: Old gin
- GIVEN a gin whose `specs trace` requires `--change` and rejects `--all`
- WHEN the list is requested
- THEN the response is 502 with the cause `outdated`

#### Scenario: Timeout
- GIVEN a trace that does not answer in 30 seconds
- WHEN the list is requested
- THEN the response is 502 with an error naming the timeout

#### Scenario: Scenarios fail alone
- GIVEN `specs reqs` fails and the trace answers
- WHEN the list is requested
- THEN the response is 200

#### Scenario: Unknown project
- GIVEN no project named `nope`
- WHEN any requirements endpoint is requested for it
- THEN the response is 404

### REQ-REQUIREMENTS-006: Requirements cache
Type: non-functional
Category: performance
The server SHALL keep the answers of `gin specs trace --all` and `gin specs reqs` for 60 seconds per project, SHALL run at most one of each per project at a time, SHALL NOT keep a failure, and SHALL forget them on `POST /api/refresh`.

#### Scenario: Two readers
- GIVEN no kept answer
- WHEN two clients request the list of the same project at once
- THEN the trace runs once and both get its answer

#### Scenario: Refresh
- GIVEN a kept answer
- WHEN `POST /api/refresh` is sent and the list is requested
- THEN the trace runs again

#### Scenario: Failure
- GIVEN a trace that failed
- WHEN the list is requested again
- THEN the trace runs again

### REQ-REQUIREMENTS-007: Change list
WHEN a client requests `GET /api/requirements/changes?project=<name>`, the server SHALL return every change folder of `docs/changes` (open) and `docs/changes/archive` (archived, with the date prefix of the folder), open first by name and then archived from the newest date, with the folder name, the epic id of the `Epic:` line, the title of its proposal, its snapshot-resolved `milestone` and `assignee` (REQ-REQUIREMENTS-020), and, from the trace, the sign-off and the number of requirements added, modified and removed, plus `snapshot_unavailable` (`bool`). IF the trace fails, THEN the list SHALL be returned with null sign-offs and counts and the error. A change the trace does not name SHALL have null counts and sign-off.

#### Scenario: Open and archived with milestone and assignee
- GIVEN one open change whose epic belongs to milestone `m-1` with assignee `alice` and two archived changes
- WHEN the list is requested
- THEN the open one comes first with its `milestone` and `assignee` and the newest archived one second

#### Scenario: Trace fails
- GIVEN a failing trace
- WHEN the list is requested
- THEN the response is 200 with the changes, null sign-offs and the error

#### Scenario: No changes folder
- GIVEN a project without `docs/changes`
- WHEN the list is requested
- THEN the response is 200 with an empty list

### REQ-REQUIREMENTS-008: Change content
WHEN a client requests `GET /api/requirements/changes/<project>/<change>`, the server SHALL return the Markdown text of the proposal, spec delta, design, plan and tests files that exist in that folder, named with or without the prefixes `01-` to `05-`, with its epic, title, archived date, and snapshot-resolved `milestone` and `assignee` (REQ-REQUIREMENTS-020), and SHALL respond 404 for an unknown change.

#### Scenario: Numbered with epic metadata
- GIVEN a folder with `01-proposal.md` to `05-tests.md` whose epic belongs to milestone `m-1` with assignee `alice`
- WHEN it is requested
- THEN the five texts are returned along with `milestone` `m-1` and `assignee` `alice`

#### Scenario: Not numbered
- GIVEN a folder with `proposal.md` and `spec-delta.md`
- WHEN it is requested
- THEN the two texts are returned and no other

#### Scenario: Unknown
- GIVEN no folder named `nope`
- WHEN it is requested
- THEN the response is 404

### REQ-REQUIREMENTS-009: Confirmed mockups
WHEN a client requests `GET /api/requirements/mockups?project=<name>`, the server SHALL return each folder `docs/specs/<capability>/assets/<YYYY-MM-DD>/` whose `description.md` has a line `Confirmed: <YYYY-MM-DD>` and which holds at least one HTML or image file, newest first within each capability, with the capability, the date, the confirmation date, the person of `Confirmed by:` when given, the description text, the HTML and image file paths, the ids of the living requirements whose `Source:` line points into the folder, and the folder's `grant` for the signed-in session, `null` while auth is off (REQ-AUTH-016). Folders that are not confirmed SHALL be left out.

#### Scenario: Not confirmed
- GIVEN a folder with `Confirmed: no`
- WHEN the list is requested
- THEN it is not returned

#### Scenario: Used by
- GIVEN `REQ-UI-129` whose `Source:` names `../ui/assets/2026-11-22/index.html#reports`
- WHEN the list is requested
- THEN the folder `2026-11-22` of `ui` lists `REQ-UI-129`

#### Scenario: No HTML
- GIVEN a confirmed folder with only PNG files
- WHEN the list is requested
- THEN it is returned with its images

#### Scenario: Grant per folder
- GIVEN auth on, a signed-in user, and two confirmed folders of one project
- WHEN the list is requested
- THEN each folder has its own `grant`, and the two differ

### REQ-REQUIREMENTS-010: Safe project files
Type: non-functional
Category: security
The server SHALL read project files for the requirements endpoints only inside the change folders of `docs/changes` and the asset folders under the specs folder `docs/specs/<capability>/assets/`, plus the `Source:` lines of `docs/specs/<capability>/spec.md` for the requirement ids of REQ-REQUIREMENTS-009 (returning no other text of it), after resolving symbolic links, and SHALL respond 404 for any other path, including one with `..`, an absolute path, a NUL byte, or a link that leads outside. `GET /api/requirements/mockups/<project>/files/<capability>/<date>/<path>` and, while auth is on, `GET /api/requirements/mockups/<project>/g/<grant>/files/<capability>/<date>/<path>` (REQ-AUTH-016) SHALL serve only files of a confirmed folder with the extension html, css, js, json, png, jpg, jpeg, gif, svg, webp or woff2.

#### Scenario: Parent path
- GIVEN the path `ui/2026-11-22/..%2f..%2fspec.md`
- WHEN it is requested
- THEN the response is 404

#### Scenario: Link outside
- GIVEN a link in a confirmed folder to a file outside it
- WHEN it is requested
- THEN the response is 404

#### Scenario: Folder not confirmed
- GIVEN a file of a folder with `Confirmed: no`
- WHEN it is requested
- THEN the response is 404

#### Scenario: NUL byte
- GIVEN a path holding `%00`
- WHEN it is requested
- THEN the response is 404

#### Scenario: Grant path
- GIVEN auth on, a valid grant `G` of a user allowed project `p`, and a confirmed mockup of `p`
- WHEN `/api/requirements/mockups/p/g/G/files/ui/2026-11-22/mockup/style.css` is requested
- THEN the file is served under the same rules as the path without `g/G`

### REQ-REQUIREMENTS-011: Mockup isolation
Type: non-functional
Category: security
Every mockup file response SHALL carry `X-Content-Type-Options: nosniff` and the header `Content-Security-Policy` `sandbox allow-scripts; default-src 'self' 'unsafe-inline' data: blob:; connect-src 'none'; form-action 'none'; frame-src 'none'`, so a mockup loads only its own files and inline or `data:`/`blob:` content, and nothing from another origin. The frontend SHALL show a mockup only in an iframe whose `sandbox` attribute is exactly `allow-scripts`. A request a mockup makes to any other `/api` path, by any element or script, SHALL be refused (REQ-SERVER-012).

#### Scenario: Script calls the API
- GIVEN a mockup whose script fetches `/api/projects/beads` and posts to `/api/refresh`
- WHEN it is shown in the console or opened in its own tab
- THEN both calls are blocked and no refresh runs

#### Scenario: Interactive
- GIVEN a self-contained mockup with an inline script
- WHEN the user clicks its controls
- THEN it reacts

#### Scenario: SVG
- GIVEN an SVG file of a confirmed folder
- WHEN it is requested
- THEN its response carries the same headers

#### Scenario: Elements request the API
- GIVEN a mockup with `<img src="/api/projects/beads">` and `<script src="/api/projects/beads">`
- WHEN it is shown in the console or opened in its own tab
- THEN neither request reaches a console endpoint

#### Scenario: Outside resources
- GIVEN a confirmed mockup with `<img src="https://example.com/x.png">` and a stylesheet from `https://fonts.googleapis.com`
- WHEN it is shown in the console
- THEN neither is requested, and its own `style.css` and inline styles still apply

### REQ-REQUIREMENTS-012: Requirements sections
The frontend SHALL offer the sections Matrix, Changes and Mockups at `/requirements/matrix`, `/requirements/changes` and `/requirements/mockups`, and SHALL replace `/requirements` with the Matrix section keeping the query. From 1024px with the sidebar expanded, the sidebar SHALL list the sections under Requirements with the number of requirements that are not covered, the number of open changes and the number of mockup folders, leaving a number out while it is unknown; otherwise the page SHALL show them as a scrollable row of links. The selected one SHALL have `aria-current="page"`. An unknown path under `/requirements` SHALL show the page of REQ-UI-125.

#### Scenario: Wide
- GIVEN a window 1440px wide and the sidebar expanded
- WHEN `/requirements/changes?project=a` is shown
- THEN the sidebar lists the three sections, Changes is current, and the page shows no row of section links

#### Scenario: Phone
- GIVEN a window 390px wide
- WHEN the same page is shown
- THEN the row of section links is shown and the page does not scroll sideways

#### Scenario: Redirect
- GIVEN the current project is `a`
- WHEN the user opens `/requirements?project=a`
- THEN the URL becomes `/requirements/matrix?project=a` without a history entry

#### Scenario: Unknown section
- GIVEN any project
- WHEN the user opens `/requirements/nope`
- THEN the page of REQ-UI-125 is shown

### REQ-REQUIREMENTS-013: Traceability matrix
The Matrix section SHALL show a clickable status KPI strip (`Total`, `Covered` with coverage percentage, `Failing`, `Untested`, `Building`, `Unknown`) whose status cards toggle the status filter, and collapsible capability cards with progress summaries holding each capability's requirements in a structured table on desktop (stacked cards below desktop width): id, title, semantic status badge with its reasons, semantic sign-off badge, milestone and assignee chips (`+N` when multiple), closed and total beads, and passed and total cases. Unknown beads or cases SHALL read `"unknown"`. Removed requirements SHALL show only while `"Show removed"` is on and SHALL read `"Removed"` instead of a status. WHEN `snapshot_unavailable` is true, the Matrix section SHALL display a non-blocking notice while keeping all requirements visible. All typography SHALL obey REQ-UI-137 and REQ-UI-139, and the page SHALL NOT scroll sideways at 390px.

#### Scenario: KPI strip, collapsible capability cards, and badges
- GIVEN an untested requirement with one passed and one outdated case, two closed beads, milestone `m-1`, and assignee `alice`
- WHEN the matrix is shown
- THEN the KPI strip shows coverage and status totals, the capability card displays the requirement with semantic `"Untested"` and `"outdated"` badges, `"m-1"`, `"alice"`, `"2/2"` beads, and `"1/2"` cases

#### Scenario: Beads unknown
- GIVEN a trace with null beads
- WHEN the matrix is shown
- THEN the bead cells read `"unknown"`

#### Scenario: Removed
- GIVEN one removed requirement
- WHEN `"Show removed"` is turned on
- THEN its row is listed and the status counts do not change

### REQ-REQUIREMENTS-014: Matrix filters
The Matrix section SHALL offer a filter bar for status, capability, sign-off, milestone, assignee, and a search text matching id, title, milestone, or assignee ignoring case, plus a `"Show removed"` toggle and live match count; a requirement SHALL be listed when it matches all active filters. The filters and `"Show removed"` SHALL be kept in the URL as `status`, `capability`, `signoff`, `milestone`, `assignee`, `q`, and `removed=1`; an unknown value SHALL be ignored.

#### Scenario: Shared link with milestone and assignee
- GIVEN `/requirements/matrix?project=a&status=untested&capability=ui&milestone=m-1&assignee=alice`
- WHEN the page loads
- THEN only matching untested `ui` requirements linked to `m-1` and `alice` are listed

#### Scenario: No match
- GIVEN a text that matches nothing
- WHEN the matrix is shown
- THEN it says `"No requirements match"` with a control that clears the filters

### REQ-REQUIREMENTS-015: Requirement details
WHEN the user selects a row, the frontend SHALL open a details panel for it — rendered as a sticky right split side-panel at 1024px and wider (and cleanly above the matrix below 1024px) — keeping `req=<id>` in the URL, showing the top context-aware breadcrumb of REQ-REQUIREMENTS-021, a clear header with semantic status and sign-off badges, the scenarios with `Given`/`When`/`Then` cues, the traceability section (milestones, assignees, and sign-off state, person, time, change, evidence), the changes as links to their pages, the beads with title, state mark, and assignee as links to their pages, the cases with semantic result badges linking to `/tests/<project>/<id>`, and the test files. IF the scenarios fail to load, THEN the panel SHALL say so and show the rest.

#### Scenario: Shared link in sticky split panel
- GIVEN `/requirements/matrix?project=a&req=REQ-AUTH-001`
- WHEN the page loads
- THEN the details panel of `REQ-AUTH-001` is open with its top breadcrumb, badges, milestone/assignee links, and test-case links

#### Scenario: Scenarios fail
- GIVEN the scenarios request fails
- WHEN the panel is open
- THEN it says the scenarios could not be loaded and lists the beads and cases

#### Scenario: Unknown requirement
- GIVEN `req=REQ-NOPE-001`
- WHEN the page loads
- THEN the panel says the requirement was not found and the matrix is shown

### REQ-REQUIREMENTS-016: Changes section
The Changes section SHALL show open and archived counts, a filter bar (`milestone`, `assignee`, `signoff`, and search `q` kept in the URL), and structured Open then Archived card groups, each card showing its status pill (`Open` or archived date), title linking to `/requirements/changes/<change>?project=<project>`, semantic sign-off badge (person and time, `"Waived"`, `"None"`, or `"Unknown"`), semantic added/modified/removed count badges, and clickable milestone, epic, and assignee chips. WHEN `snapshot_unavailable` is true, it SHALL show a non-blocking notice while keeping all changes listed.

#### Scenario: Signed off with diff and traceability badges
- GIVEN an open change signed off by `ba` with epic `e-1` under milestone `m-1` and counts `+2 ~1 -0`
- WHEN the section is shown
- THEN its card shows an `"Open"` pill, a sign-off badge naming `ba` and the time, `+2` / `~1` diff pills, and links to `m-1` and `e-1`

#### Scenario: Trace failed
- GIVEN the list has the trace error
- WHEN the section is shown
- THEN the changes are listed, sign-offs read `"Unknown"` and the error is shown

### REQ-REQUIREMENTS-017: Change page
The change page SHALL show the top context-aware breadcrumb of REQ-REQUIREMENTS-021, a metadata header card with the prominent title, status pill (`"Open"` or archived date), semantic sign-off badge, milestone link, epic link, and assignee, and one tab per existing file among Proposal, Spec delta, Design, Plan and Tests, the selected one kept in the URL as `tab`, rendering its Markdown inside a framed card without raw HTML. It SHALL be read-only.

#### Scenario: Missing plan with breadcrumb and metadata card
- GIVEN a change without a plan file whose epic belongs to milestone `m-1`
- WHEN its page is shown
- THEN the top breadcrumb and metadata card with `m-1` render and there is no Plan tab

#### Scenario: Script in Markdown
- GIVEN a proposal holding `<script>alert(1)</script>`
- WHEN its page is shown
- THEN no script runs

#### Scenario: Unknown change
- GIVEN no change named `nope`
- WHEN the user opens its page
- THEN it says the change was not found and links to the Changes section

### REQ-REQUIREMENTS-018: Mockups section
The Mockups section SHALL present a two-column split at 1024px and wider (and a vertical stack below 1024px with zero horizontal scroll at 390px): the selector list grouped by capability with each confirmed folder's date, confirmation date, person, linked requirement count, and active highlight, paired beside the live preview panel (`mockup=<capability>/<date>` in the URL) showing the mockup header, requirement id pills linking to matrix details, description, a control per HTML file shown in the isolated frame (REQ-REQUIREMENTS-011), an `"Open in a new tab"` link, and its images.

#### Scenario: Show a mockup in split preview
- GIVEN a confirmed folder with `mockup/index.html` and linked `REQ-UI-010`
- WHEN the user selects it
- THEN the folder is highlighted in the list and the preview panel shows its description, `REQ-UI-010` link, and the mockup in the isolated frame

#### Scenario: Images only
- GIVEN a confirmed folder with two PNG files
- WHEN the user selects it
- THEN both images are shown in the preview panel and there is no frame

### REQ-REQUIREMENTS-019: Empty and failed requirements
The sections SHALL say why they are empty: for the legacy layout that requirements have no ids there, else that the project has no requirements, no changes or no confirmed mockups yet. They SHALL show the trace warnings above the matrix, and on failure the error, with the command that updates gin WHEN the cause is `outdated`.

#### Scenario: Legacy
- GIVEN a project with the legacy layout
- WHEN the Matrix section is shown
- THEN it says the project uses the legacy layout, which has no requirement ids

#### Scenario: Warning
- GIVEN a trace warning `beads: bd exited 1`
- WHEN the Matrix section is shown
- THEN the warning is shown above the table

#### Scenario: Old gin
- GIVEN the cause `outdated`
- WHEN the Matrix section is shown
- THEN it says gin is too old and shows the command that updates it

### REQ-REQUIREMENTS-020: Requirement and change snapshot enrichment
Type: business-rule
WHEN the server builds the requirements list (REQ-REQUIREMENTS-001), the change list (REQ-REQUIREMENTS-007), or change content (REQ-REQUIREMENTS-008) for a project, the server SHALL enrich items from the project's in-memory Beads export snapshot (REQ-BEADS-012) without invoking an external CLI: for each requirement, attaching `assignee` (normalized via `person_key`, or `null`) to each linked `BeadRef`, collecting unique ancestor milestones (`{id, title}`, sorted by `title` case-insensitively then `id`) across its linked beads and `added`/`modified` change epics via nearest milestone parent, and collecting deduplicated sorted non-empty `assignees` across its linked beads and `added`/`modified` change epics; and for each change folder with an `epic`, resolving its `milestone` (`{id, title}` or `null`) and `assignee` (`str | null`) from that epic in the snapshot. IF the Beads snapshot cannot be read, THEN the server SHALL still answer 200 with empty `milestones`/`assignees` (or `null` `milestone`/`assignee` on changes) and `snapshot_unavailable: true` on list responses.

#### Scenario: Requirement enriched from Beads snapshot
- GIVEN requirement `REQ-UI-010` linked to change epic `e-1` (under milestone `m-1` "Release 1", assignee `alice@example.com`) and bead `e-1.1` (assignee `bob@example.com`, status `in_progress`)
- WHEN the server builds `/api/requirements?project=alpha`
- THEN `REQ-UI-010` has `milestones: [{id: "m-1", title: "Release 1"}]`, `beads[0].assignee == "bob"`, `assignees: ["alice", "bob"]`, and `snapshot_unavailable: false`

#### Scenario: Change enriched from its epic
- GIVEN open change `e-1-checkout` whose proposal has `Epic: e-1` under milestone `m-1` "Release 1" with assignee `alice`
- WHEN the server builds `/api/requirements/changes?project=alpha` and `/api/requirements/changes/alpha/e-1-checkout`
- THEN both include `milestone: {id: "m-1", title: "Release 1"}` and `assignee: "alice"`

#### Scenario: Graceful degradation when snapshot is unreadable
- GIVEN a project whose `.beads/issues.jsonl` is missing or unreadable while `gin specs trace` succeeds
- WHEN a client requests `/api/requirements?project=alpha` or `/api/requirements/changes?project=alpha`
- THEN the response is 200 with all requirements or changes, empty `milestones`/`assignees` (or `null` on changes), and `snapshot_unavailable: true`

### REQ-REQUIREMENTS-021: Requirement detail and change breadcrumbs
WHEN a requirement details panel (REQ-REQUIREMENTS-015) or a change page (REQ-REQUIREMENTS-017) is shown, the frontend SHALL display a top navigation landmark labelled `"Breadcrumb"` containing an ordered list: on the requirement details panel, showing the remembered external origin (such as `"Tests"` or a milestone's title) when the user arrived from outside Requirements followed by `"Matrix"` (closing the panel) and the current requirement ID marked `aria-current="page"`, or `"Matrix"`, the requirement's capability (closing the panel and filtering Matrix to that capability), and the current requirement ID when opened from Matrix or directly; on a change page, showing `"Requirements"` (or the remembered external origin when arriving from outside Requirements), `"Changes"` (returning to `/requirements/changes?project=<project>` with remembered Changes filters when available), and the change title marked `aria-current="page"`. Arriving at `?req=<id>` or `/requirements/changes/<folder>` from a non-requirements origin SHALL NOT clobber that external origin before the breadcrumb displays it.

#### Scenario: Requirement opened from Tests
- GIVEN the user was on `/tests?project=alpha&result=failed` and opened `REQ-UI-010` at `/requirements/matrix?project=alpha&req=REQ-UI-010`
- WHEN the requirement details panel renders
- THEN its `"Breadcrumb"` nav shows `"Tests, 1 filter"` linking back to `/tests?project=alpha&result=failed`, `"Matrix"`, and `"REQ-UI-010"` with `aria-current="page"`

#### Scenario: Requirement opened from Matrix
- GIVEN the user is browsing `/requirements/matrix?project=alpha` and selects `REQ-UI-010` in capability `ui`
- WHEN the requirement details panel renders
- THEN its `"Breadcrumb"` nav shows `"Matrix"`, `"ui"`, and `"REQ-UI-010"` with `aria-current="page"`, and activating `"ui"` closes details and filters Matrix to `capability=ui`

#### Scenario: Change page opened from Changes
- GIVEN the user opened change `e-1-checkout` titled "Checkout" from `/requirements/changes?project=alpha&milestone=m-1`
- WHEN `/requirements/changes/e-1-checkout?project=alpha` renders
- THEN its `"Breadcrumb"` nav shows `"Requirements"`, `"Changes"` linking back to `/requirements/changes?project=alpha&milestone=m-1`, and `"Checkout"` with `aria-current="page"`
