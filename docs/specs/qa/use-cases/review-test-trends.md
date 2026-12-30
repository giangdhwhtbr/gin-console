# Review test trends

Actor: QA
Secondary actors: Developer, Lead
Trigger: QA wants to understand test quality at a glance, compare daily pass rate against run volume, scope trends to a milestone, spot unstable cases, and see how long failures stay open.
Requirements: REQ-QA-014, REQ-QA-015, REQ-QA-016, REQ-QA-017, REQ-QA-018, REQ-QA-019, REQ-QA-020, REQ-QA-021, REQ-QA-022

## Goal

Read headline quality KPIs, daily pass rate per capability alongside daily run volume, flaky cases, time to fix, and still-failing cases for a chosen window, capability, or milestone, and navigate into failing cases with breadcrumbs back to Trends.

## Preconditions

- The project is configured; gin-qa with the `runs` command is installed on the console host.

## Main flow
1. QA opens the Trends tab of Tests.
2. The system reads the project's run history from gin-qa for the last 30 days (and traceability for milestone scoping), computes headline summary KPIs, daily passed/failed run volume, pass rate per capability, flaky cases, time to fix, and still-failing cases, and displays them with plain-English descriptions.
3. QA picks another window (7, 30, or 90 days), a capability, or a milestone.
4. The system scopes all trend sections to the chosen filters and keeps them in the URL and remembered origin.
5. QA opens a flaky or failing case.
6. The system shows its case page with a top breadcrumb returning to the Trends tab and its active filters.

## Alternative flows
### 2a. gin-qa is missing, too old, or fails
1. The system shows why, or the error with "Try again", on the Trends tab only.
2. Use case ends.

### 2b. The window or filter has no passed or failed run
1. The system shows "No test runs in the last n days".
2. Resume at step 3.

### 2c. Traceability (`gin specs trace` or Beads snapshot) is unavailable
1. The system still returns 200 with a non-blocking traceability-unavailable notice (and empty scoped runs when a milestone filter was requested).
2. Resume at step 3.

## Business rules

- REQ-QA-016 defines a flaky case; REQ-QA-017 defines a failure streak and its time to fix.
- REQ-QA-020 defines milestone-to-case resolution and graceful degradation.
- REQ-QA-022 defines the headline summary and daily run-volume series.

## Postconditions

- Nothing changes in the project, its files or Beads.
