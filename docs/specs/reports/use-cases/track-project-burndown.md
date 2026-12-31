# Track project burndown

Actor: PM
Trigger: The PM wants to see how many story points the team has burned across all milestones up to today and what the current burn rate predicts for upcoming milestones.
Requirements: REQ-REPORTS-033, REQ-REPORTS-045, REQ-REPORTS-046, REQ-REPORTS-047, REQ-REPORTS-048, REQ-REPORTS-049, REQ-REPORTS-050, REQ-UI-088, REQ-UI-095, REQ-UI-129

## Goal

Track remaining points across every dated milestone of one project on a single timeline, compare actual burn against ideal pace, and forecast remaining points across upcoming milestones.

## Preconditions

- At least one project is configured; its beads are exported to `.beads/issues.jsonl`.

## Main flow
1. The PM opens Reports, picks a project, and selects the Burndown section, whose headline shows remaining points out of total scope.
2. The system computes the working-day burndown series across all dated milestones, the actual and needed burn rates, the projected finish date, and per-milestone projections.
3. The system shows the five summary figures, any transparency notes, the overall burndown chart with milestone end markers and forecast line, and the Milestones & forecast table.
4. The PM inspects a day on the chart or opens a milestone from the table.

## Alternative flows
### 1a. The PM picks a milestone in the scope picker
1. The system highlights that milestone's end marker on the chart and marks its row current in the Milestones & forecast table without refetching the burndown report.
2. Resume at step 4.

### 2a. No points have been burned yet or the project has not started
1. The system omits the forecast line, shows "—" for projected finish, and shows "Starts <project_start>" or "No estimated points yet" in place of the chart when applicable.
2. Resume at step 3.

### 3a. The project has no dated milestones
1. The system shows "<project> has no milestones yet" and offers a copyable `gin milestone create` command.
2. Use case ends.

## Exception flows
### 2e. The export of the project cannot be read
1. The system shows the error with a Retry button in place of the report.
2. The PM presses Retry.
3. Resume at step 2.

## Business rules

- REQ-REPORTS-046 defines the project timeline, track-level burned points, burn rate, and forecast finish date.
- REQ-REPORTS-047 defines per-milestone projected burn and projected remaining points at each milestone's end date.

## Postconditions

- Nothing changes in the projects; the URL holds the section, the project, and the selected scope.
