# Review epic cost

Actor: Maintainer
Trigger: The maintainer wants the tokens an epic and each of its stages cost, to record a baseline or check a roadmap gate.
Requirements: REQ-COST-001, REQ-COST-002, REQ-COST-003, REQ-COST-004, REQ-COST-005, REQ-COST-006, REQ-COST-007, REQ-COST-008

## Goal

Read the main-session and subagent tokens of an epic, per stage and per subagent type and model, without spending agent tokens.

## Preconditions

- The project is configured; gin binds sessions (`session.bound`) and the transcripts of those sessions are on the console host.

## Main flow
1. The maintainer opens the Cost tab of an epic page.
2. The system lists the sessions bound to the epic, reads only their transcripts, and shows the totals, the stage table and the subagent table.
3. The maintainer reads the median context and the main-session tokens against the roadmap gate.

## Alternative flows
### 2a. No session is bound to the epic on this machine
1. The system shows "No sessions bound to this epic on this machine".
2. Use case ends.

## Exception flows
### 2e. gin state fails
1. The system shows the error with "Try again" on the Cost tab only.
2. Use case ends.

## Business rules

- REQ-COST-003 defines a request and its tokens; REQ-COST-004 and REQ-COST-005 give a request its stage and epic; REQ-COST-006 attributes subagents.

## Postconditions

- Nothing changes in the project, its files, Beads or the transcripts.
