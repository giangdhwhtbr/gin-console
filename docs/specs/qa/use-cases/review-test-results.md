# Review test results

Actor: QA
Secondary actors: Developer, Lead
Trigger: QA wants to see which cases pass, which do not, which milestone, bead, and assignee own them, and what the last e2e run of a case showed.
Requirements: REQ-QA-001, REQ-QA-002, REQ-QA-003, REQ-QA-004, REQ-QA-005, REQ-QA-006, REQ-QA-010, REQ-QA-011, REQ-QA-013, REQ-QA-020, REQ-QA-021, REQ-UI-055, REQ-UI-057, REQ-UI-072, REQ-UI-073

## Goal

Scan the cases of a project via status KPIs and capability, type, or milestone breakdowns, filter by milestone, assignee, or status, inspect a case's full traceability and latest e2e run screenshots, and return via context-aware breadcrumbs without losing active filters.

## Preconditions

- The project is configured and has gin-qa cases; gin-qa is installed on the console host.

## Main flow
1. QA opens Tests.
2. The system reads the project's cases from gin-qa and concurrently joins traceability from `gin specs trace` and the Beads snapshot, then shows the status KPI strip, collapsible tabbed breakdown (by capability, type, or milestone), and structured cases table.
3. QA activates a status KPI card, expands the breakdown to pick a count, or filters by milestone, assignee, capability, type, result, or search text.
4. The system filters the cases, keeps all filters in the URL, and remembers the Tests URL as the current tab's navigation origin.
5. QA opens a case.
6. The system shows the top context-aware breadcrumb, semantic status header, Traceability panel (milestones, epics, beads, assignees, requirements, bug), test specification, and latest run step by step with thumbnails.
7. QA opens a thumbnail and steps through the screenshots, or uses the top breadcrumb to return to the filtered Tests view.

## Alternative flows
### 2a. gin-qa is missing, too old, or fails
1. The system shows why, or the error with "Try again".
2. Use case ends.

### 2b. The project has no case
1. The system shows "No test cases yet" with the skill to write them.
2. Use case ends.

### 2c. Traceability (`gin specs trace` or Beads snapshot) is unavailable
1. The system still returns 200 with all exported cases, empty traceability lists, and a non-blocking traceability-unavailable notice.
2. Resume at step 3.

### 6a. The run folder is not on this host, the case never ran, or the run files cannot be read
1. The system shows the reason in place of the latest run.
2. Resume at step 7.

## Exception flows
### 7e. A screenshot was removed or is not an image
1. The system answers 404 for it and shows no thumbnail.
2. Use case ends.

## Business rules

- REQ-QA-005 defines the latest run of a case and which screenshots may be served.
- REQ-QA-020 defines how milestones, epics, beads, and assignees are derived from `gin specs trace` and Beads, and graceful degradation when unavailable.

## Postconditions

- Nothing changes in the project, its files or Beads.
