# Read a change

Actor: BA
Secondary actors: Reviewer, Lead
Trigger: The BA wants to filter changes by milestone, assignee, or sign-off, read what a change proposes, and navigate back cleanly.
Requirements: REQ-REQUIREMENTS-007, REQ-REQUIREMENTS-008, REQ-REQUIREMENTS-010, REQ-REQUIREMENTS-016, REQ-REQUIREMENTS-017, REQ-REQUIREMENTS-020, REQ-REQUIREMENTS-021

## Goal

Browse open and archived changes with semantic diff/sign-off badges and milestone/assignee metadata, read a change's documents without a checkout, and return via context-aware breadcrumbs.

## Main flow
1. The BA opens the Changes section.
2. The system lists the open and archived changes enriched with milestone and assignee from the in-memory Beads snapshot, showing sign-off and diff count badges.
3. The BA filters changes or opens a change.
4. The system shows the Change page with a top context-aware breadcrumb, metadata header card, and one tab per existing document file.
5. The BA chooses a tab or activates the top breadcrumb to return to Changes (preserving filters) or to the originating page.
6. The system renders the Markdown safely without raw HTML or navigates back.

## Alternative flows
### 2a. The project has no changes
1. The system says so.
2. Use case ends.

### 2b. The Beads snapshot cannot be read
1. The system still lists all changes with null milestone/assignee and a non-blocking `snapshot_unavailable` notice.
2. Resume at step 3.

## Exception flows
### 2e. The trace fails
1. The system lists the changes with the sign-off "Unknown" and the error.
2. Resume at step 3.

### 4e. The change is not found
1. The system says so and links to the Changes section.
2. Use case ends.
