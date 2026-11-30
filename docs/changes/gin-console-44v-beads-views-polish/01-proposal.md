# Beads views: empty state, board column height, list alignment

Epic: gin-console-44v
Kind: capability
Points: 2 (4 stories on 4 modified REQs of the Beads views, record of code already written: list, board, empty state, tab order)
Date: 2026-11-30

<!-- Kind is capability, technical, or parity; for technical epics see technical-design.md. -->

## Why

A design critique of the Beads page (2026-11-29, 25/40) found that the List view showed the priority, assignee and date under the wrong headings on every row that is not a bug, that the Board pushed Blocked and Done below a 7,000px Ready column, that a project whose current milestone holds no open bead opened on a bare "No beads match.", and that every row added two tab stops to the tree. The fixes are written and tested; the living spec does not say any of it, so a later change could undo them without a failing requirement.

## What Changes

- REQ-UI-024: an empty List or Board says why nothing matches (the milestone in effect and how many beads match outside it) and offers the ways out: "Show all milestones", "Clear search", "Clear filters", "Show closed".
- REQ-UI-031: a Board or Focus column is never taller than the window and scrolls its cards inside itself; an empty column is narrow from 768px.
- REQ-UI-044: a row without a type keeps an empty Type column, so every column lines up; where a row shows its facts in columns, the title takes at least half of the Title column and the strand, "Prep x/y" and labels move to a second line under the id.
- REQ-UI-147: a row or card is the only tab stop of its item; a click on the title line beside the link is a click on the item.
- `use-cases/narrow-the-beads-list.md` gains the flow "Nothing matches"; `diagrams/filter-bar-activity.md` gains its branch.

## User Stories

### US-1: Find the way out of an empty view
As a team lead, I want an empty Beads view to say what hides the beads and how to show them, so that I never take a narrow filter for an empty project or a failed pull.
REQ: REQ-UI-024

Acceptance criteria:
- With the current milestone in effect and no bead of it matching, the view names the milestone and says how many beads match outside it.
- "Show all milestones" shows those beads in one step.
- "Clear search", "Clear filters" and "Show closed" appear only when they would change the result.
- The List and the Board say the same thing; the Board keeps its columns below the message.

### US-2: See every Board column
As a team lead, I want every Board column within reach, so that Blocked is on screen when I open the Board and when I select a card.
REQ: REQ-UI-031

Acceptance criteria:
- No column is taller than the window; a long column scrolls its cards inside itself.
- An empty column is narrow from 768px, so the columns that hold beads share the first line.
- On a phone the columns stay stacked, each no taller than 60% of the window.

### US-3: Read a List row across
As a team lead, I want each fact of a List row under its own heading and the title readable, so that I read priority, owner and date without misreading them.
REQ: REQ-UI-044

Acceptance criteria:
- A task's row and a bug's row show `P<n>`, the assignee and the last update under the same headings.
- The title takes at least half of the Title column; the strand and labels take a second line under the id.

### US-4: Move through the List and Board quickly
As a keyboard user, I want one tab stop per row or card and clicks that land where I aim, so that Tab leaves the list at once and a click beside a title still selects the bead.
REQ: REQ-UI-147

Acceptance criteria:
- From the last button above the tree, one Tab enters the tree and the next leaves it.
- A click on the title line beside the link selects the row or card instead of doing nothing.

## Capabilities Affected

| Capability | REQs | Assets / Diagrams / Use Cases |
|---|---|---|
| `ui` | `REQ-UI-024`, `REQ-UI-031`, `REQ-UI-044`, `REQ-UI-147` (modified) | `docs/specs/ui/use-cases/narrow-the-beads-list.md`, `docs/specs/ui/diagrams/filter-bar-activity.md` |

## Non-goals

- Renaming the column Backlog, filtering Status by the derived state, or a milestone chip on the phone bar: REQ-UI-031, REQ-UI-142, REQ-UI-143 and REQ-UI-084 stay as they are.
- The darker outline of controls and the placeholder colour: REQ-UI-059 already requires them; no requirement changes.
- The 44px touch area around the small Beads toolbar buttons (`touch-hit`): it changes nothing visible and REQ-UI-062 asks 44px of navigation only.
- No behaviour beyond what the code in the working tree already does.

## Success Criteria

- `gin specs lint --change gin-console-44v --against master` exits 0.
- Every modified REQ has a test that carries its ID; `gin specs trace --change gin-console-44v` reports none missing.
- The layout scenarios of REQ-UI-031 and REQ-UI-044 are checked in the running app at 1440px, 1280px and 390px (`05-tests.md`).
