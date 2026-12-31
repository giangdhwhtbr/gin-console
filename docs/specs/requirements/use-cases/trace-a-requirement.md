# Trace a requirement

Actor: BA
Secondary actors: Developer, QA, Lead
Trigger: The BA wants to scan requirement coverage, trace a requirement to its milestone, assignee, work, and tests, and return cleanly to where they came from.
Requirements: REQ-REQUIREMENTS-001, REQ-REQUIREMENTS-002, REQ-REQUIREMENTS-003, REQ-REQUIREMENTS-004, REQ-REQUIREMENTS-005, REQ-REQUIREMENTS-006, REQ-REQUIREMENTS-012, REQ-REQUIREMENTS-013, REQ-REQUIREMENTS-014, REQ-REQUIREMENTS-015, REQ-REQUIREMENTS-019, REQ-REQUIREMENTS-020, REQ-REQUIREMENTS-021

## Goal

Scan requirements via status KPIs and collapsible capability cards, filter by status, capability, sign-off, milestone, or assignee, inspect a requirement in a sticky side panel, and return via context-aware breadcrumbs.

## Preconditions

- The project is configured.

## Main flow
1. The BA opens the Matrix section (or lands directly on `?req=<id>` from Tests or Milestone Readiness).
2. The system runs `gin specs trace --all`, enriches requirements with milestones and assignees from the in-memory Beads snapshot, and shows the clickable status KPI strip and collapsible capability cards.
3. The BA clicks a KPI card or sets filters (status, capability, sign-off, milestone, assignee, or search text).
4. The system lists the matching requirements and keeps the filters in the URL.
5. The BA selects a requirement.
6. The system opens the sticky right details panel (`>=1024px`) with a top context-aware breadcrumb, semantic badges, scenarios, traceability (milestones, assignees, sign-off), changes, beads, test cases with result badges, and test files.
7. The BA uses the top breadcrumb to return to the originating page (such as Tests or Milestone Readiness) or back to the Matrix capability.

## Alternative flows
### 2a. The project has no requirements
1. The system says why.
2. Use case ends.

### 2b. The Beads snapshot cannot be read
1. The system still returns 200 with all requirements, empty milestones/assignees, and a non-blocking `snapshot_unavailable` notice.
2. Resume at step 3.

### 4a. No requirement matches
1. The system says so and offers to clear the filters.
2. Resume at step 3.

## Exception flows
### 2e. gin fails
1. The system shows the error and, for an old gin, the command that updates it.
2. Use case ends.

### 6e. The scenarios fail to load
1. The system says so and shows the breadcrumb, badges, traceability, beads, cases, and test files.
2. Resume at step 7.

## Business rules

- REQ-REQUIREMENTS-002 decides the status.
- REQ-REQUIREMENTS-003 decides the sign-off.
- REQ-REQUIREMENTS-020 defines snapshot milestone/assignee enrichment and graceful degradation.
