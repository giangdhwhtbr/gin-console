# Spec Delta: Beads views: empty state, board column height, list alignment

<!-- One block per requirement: "### REQ-<CAP>-<NNN>: <title>", one SHALL/MUST statement,
     and at least one "#### Scenario:" with "- GIVEN", "- WHEN", "- THEN" bullets.
     Get new IDs from `gin specs next-id <cap>`.
     MODIFIED and REMOVED blocks put an HTML comment "base: <hash>" on the line after the heading,
     the living block hash from `gin specs hash <REQ-ID>`; REMOVED blocks add "Reason: <why>".
     A RETIRED block is the heading and "Reason: <why>": an id that never reached a living spec and was dropped; it stays taken.
     A requirement taken from a confirmed input adds "Source:" after its statement, with backticked paths
     relative to the living spec.md, such as `assets/<YYYY-MM-DD>/mockup/index.html#<screen-id>`.
     Preferred sentence patterns (EARS): "WHEN <trigger>, the <system> SHALL <response>",
     "WHILE <state>, ...", "IF <unwanted condition>, THEN ...", "WHERE <feature>, ...".
     A requirement may add, right under its heading, `Type: functional | non-functional | business-rule`
     (default functional). A non-functional one adds `Category:` (performance, security, reliability,
     usability, compatibility, maintainability, portability, constraint) and either a scenario or `Measure:`
     with a measurable target; it needs no activity diagram. A business rule keeps a scenario; use cases
     cite it on `Requirements:`. -->

## ADDED

## MODIFIED

### REQ-UI-024: Bead list
<!-- base: a15a35ea5f183c27482567550934a8eaeb29855803fbfe2a931502c9618ec5d5 -->
The bead list SHALL show the loaded beads as an indented hierarchy as REQ-UI-041 describes, SHALL show for each bead the content REQ-UI-044 describes, and SHALL show how many of the loaded beads match the current search and filters. WHEN no bead matches, the List and Board views SHALL say "No beads match."; WHILE a milestone is in effect (REQ-UI-104) and the page does not fix it (REQ-UI-142), they SHALL add "Only milestone “<title>” is shown.", or "Only beads without a milestone are shown." for No milestone, followed by "<n> beads match outside it." ("1 bead matches outside it." for one) WHEN n beads of the other milestones match the search and filters; and they SHALL offer "Show all milestones", which sets `milestone=all`, WHILE n is above 0, "Clear search" WHILE the search holds a character other than a space, "Clear filters" (REQ-UI-143) WHILE a filter other than the search and Milestone is active, and "Show closed" WHILE closed beads are not loaded (REQ-UI-026).

#### Scenario: Hierarchy order
- GIVEN a P2 root bead updated yesterday and a P1 root bead updated last week
- WHEN the list loads
- THEN the P1 bead is first, and both show id, title, state, type and `P<n>`

#### Scenario: Count
- GIVEN 83 loaded beads of which 5 match the filters
- WHEN the list is shown
- THEN it says 5 of 83

#### Scenario: Empty
- GIVEN no bead matches
- WHEN the list is shown
- THEN it says no beads match

#### Scenario: The milestone hides the matches
- GIVEN project `alpha` whose current milestone `m2` is titled "Checkout v2", no bead of `m2` matching the search "loose", and one bead outside `m2` matching it
- WHEN the List view is shown with `q=loose`
- THEN it says "No beads match." and "Only milestone “Checkout v2” is shown. 1 bead matches outside it.", offers "Show all milestones", "Clear search" and "Show closed", and "Show all milestones" puts `milestone=all` in the URL and shows that bead

#### Scenario: Nothing matches on the Board
- GIVEN the Board of project `alpha`, whose current milestone `m2` is titled "Checkout v2", with "Show closed" on and a search that no bead of any milestone matches
- WHEN it is shown
- THEN it says "No beads match." above its columns and "Only milestone “Checkout v2” is shown." with no count of beads outside it, offers neither "Show all milestones" nor "Show closed", and "Clear search" brings the beads back

### REQ-UI-031: Board columns
<!-- base: 5fa5ec1b10cf6c15768a20ecf10715fae393ecae84a612a9250fba03abdc8e6d -->
The Board view SHALL show the columns Backlog (status `deferred`), Ready (`ready`), In Progress (status `in_progress` or `hooked`), Blocked (`blocked`) and Done (status `closed`), SHALL put a bead in Done when it is closed, else in Blocked when it is blocked (REQ-BEADS-021), else in the first of Backlog, Ready and In Progress that fits, SHALL leave out of the Board any bead that fits none, SHALL show in each column header its number of beads that are not prep tasks, followed by "+ <n> prep" when it holds <n> prep tasks (REQ-BEADS-002), SHALL order a column by priority and then by last update, newest first, and SHALL show each bead as a card as REQ-UI-065 describes. Each column of the Board, and of the Focus view (REQ-UI-033), SHALL be at most as tall as the window less 12rem and never less than 18rem, or 60% of the window height under 768px, and SHALL scroll its cards inside itself; from 768px a column with no bead SHALL be 8rem wide and SHALL NOT grow, leaving the width to the columns that hold beads.

#### Scenario: Placement
- GIVEN a deferred bead, a ready bead, an in-progress bead, a blocked bead and a closed bead
- WHEN the Board is shown with closed beads
- THEN each is in its own column and each column says 1

#### Scenario: Blocked first
- GIVEN an in-progress bead with an open blocker and a deferred bead with an open blocker
- WHEN the Board is shown
- THEN both are in Blocked, and In Progress and Backlog do not hold them

#### Scenario: Prep tasks counted apart
- GIVEN two blocked tracks and one blocked prep task
- WHEN the Board is shown
- THEN Blocked holds three cards and its header says "2 + 1 prep"

#### Scenario: Pinned bead
- GIVEN a pinned bead that is not ready, blocked or closed
- WHEN the Board is shown
- THEN it is in no column and the List still shows it

#### Scenario: Card and link
- GIVEN a ready P1 bead assigned to alice
- WHEN the Board is shown
- THEN its card shows the id, title, type, `P1`, the state "Ready" and alice, and the title links to `/beads/<project>/<id>`

#### Scenario: Empty column
- GIVEN no bead is blocked
- WHEN the Board is shown
- THEN the Blocked column says "No beads"

#### Scenario: Long column
- GIVEN the Board in a window 1280px wide with 49 ready beads, 5 in progress, 17 blocked, and no deferred or closed bead
- WHEN it is shown
- THEN Backlog and Done are narrow, Ready, In Progress and Blocked are on the first line, no column is taller than the window, Ready scrolls its cards inside itself, and the page does not scroll

### REQ-UI-044: List rows
<!-- base: 5e9715e53ab7c9d94c433eddf52f0905f21870ba849a9ccceba63a2d61db4326 -->
The List view SHALL show for each row an open/close control when it has children, its id in the monospace face shortened as REQ-UI-107 describes, its title as a link to `/beads/<project>/<id>` cut short with the full title as `title` and never narrower than 8rem while the row is at least 360px wide, its state as REQ-UI-064 describes, its type as REQ-UI-067 describes, `P<n>`, the indicators of REQ-UI-066, its assignee as REQ-UI-135 describes, up to three labels from 768px, and its last update as REQ-UI-131 describes, SHALL show for an epic with a track the strand of its tracks (REQ-UI-138, REQ-UI-130), SHALL show for an epic with prep tasks (REQ-BEADS-002) "Prep x/y", where x is its closed prep tasks and y all its prep tasks, SHALL show the word "Prep" (REQ-UI-140) on the row of a prep task, SHALL open only the root level at first unless branches were remembered (REQ-UI-074), SHALL open and close a branch when its control is used, SHALL offer "Expand all" and "Collapse all", SHALL show at most 2000 rows and say how many more are not shown, and SHALL draw a row on two lines under 768px. A row that shows no type SHALL keep its Type column empty, so that the priority, the indicators, the assignee and the last update of every row stand under their headings. WHERE a row shows its facts in columns, its title SHALL take at least half of the Title column, and its strand, "Prep x/y" and labels SHALL take a line of their own under the id.

#### Scenario: Row content
- GIVEN a blocked P1 bug assigned to alice with 2 comments
- WHEN the List view is shown
- THEN its row shows the id, the title link, "Blocked", the word "bug" in the bug colour, `P1`, a comment indicator 2 and alice

#### Scenario: Open a branch
- GIVEN the List view with a collapsed epic
- WHEN the user opens it
- THEN its children are shown, and closing it hides them again

#### Scenario: Expand all and collapse all
- GIVEN a hierarchy with several levels
- WHEN the user chooses "Expand all", then "Collapse all"
- THEN every branch opens, then only the roots are shown

#### Scenario: Epic progress
- GIVEN an epic with 5 children of which 3 are closed
- WHEN the List view is shown with "Show closed" on
- THEN the epic shows a strand of 5 beads and "3/5"

#### Scenario: Epic with a prep task
- GIVEN epic `e-1` with tracks `t-1` (closed) and `t-2` (open), and the open prep task `p-1` labelled `prep` and `prep:mockup`
- WHEN the List view is shown with "Show closed" on and `e-1` open
- THEN `e-1` shows a strand of 2 beads, "1/2" and "Prep 0/1", and the row of `p-1` shows the word "Prep" while the rows of `t-1` and `t-2` do not

#### Scenario: Plain text
- GIVEN a title containing `<script>x</script>`
- WHEN the List view is shown
- THEN it appears as text and no `script` element exists

#### Scenario: Two lines on a phone
- GIVEN a window 390px wide
- WHEN a row is shown
- THEN the title is on the first line and the state, type and indicators on the second

#### Scenario: Row limit
- GIVEN 2100 root beads
- WHEN the List view is shown
- THEN 2000 rows are shown and a line says "100 more not shown"

#### Scenario: Long id keeps the title
- GIVEN the epic `ex-payments-provider-migration-and-reconciliation-2026` with an open task and the title "Migrate every checkout payment to the new provider"
- WHEN the List view is shown at 1440px and at 390px with the epic open
- THEN each of the two rows shows its open/close control when it has children, its shortened id and at least the start of its title

#### Scenario: Owner is not the assignee
- GIVEN a bead with owner `lead@example.com` and no assignee
- WHEN the List view is shown at 1440px
- THEN its row shows "Unassigned" and not `lead@example.com`

#### Scenario: Columns line up
- GIVEN a P2 bug and a P2 task, both unassigned
- WHEN the List view is shown at 1440px
- THEN the bug's row shows "bug" under the heading Type, the task's row shows nothing there, and `P2`, "Unassigned" and the last update of both rows stand under the headings P, Assignee and Updated

#### Scenario: Title before labels
- GIVEN an epic with 9 tracks of which 3 are closed and the labels `area:backend`, `domain:auth` and `security`
- WHEN the List view is shown at 1440px
- THEN the first line of its row holds the id and the title, the title taking at least half of the Title column, and the strand, "3/9" and the labels are on a second line under the id

### REQ-UI-147: One click rule in the Beads views
<!-- base: a7576fab1d8b450039fb6a851557ad333fb6e25d10683e463debdb0c7cc9f548 -->
In the List, Board, Focus, Graph and Lanes views, on the Beads page, on the Beads tab of a milestone page and on the Graph and Lanes tabs of an epic page, the frontend SHALL treat a row, card or node alike: WHILE the window is 1024px wide or more, a click on the item SHALL select it, keeping its id in the URL as `select` without adding a history entry, and show its details panel (REQ-UI-148), and a click on the selected item SHALL keep it selected; WHILE the window is narrower than 1024px, a click on the item SHALL open its bead page, remembering the place for the Back button (REQ-UI-127); a click on the title link of a row or card SHALL open the bead page at every width; a double click on the item outside its controls SHALL open the bead page; and a click on the open/close control of a row, or on another control inside an item, SHALL do only that control's action. WHEN the user presses `Enter` on a focused item, the frontend SHALL select the item WHILE it is not selected and the window is 1024px wide or more, and SHALL open its bead page otherwise. WHEN the user presses Escape while an item is selected and focus is not in a text field, the frontend SHALL clear the selection as REQ-UI-148 describes and move focus to that item. The row or card SHALL be the only stop of its item in the tab order: its title link and its open/close control SHALL stay out of it, `Enter` choosing the item as above and Right and Left opening and closing a branch (REQ-UI-046). A click on the line of the title outside the title link SHALL be a click on the item.

#### Scenario: Select a card
- GIVEN the Board in a window 1280px wide
- WHEN the user clicks the card of `t-1` outside its title
- THEN the URL has `select=t-1`, the card has the identity wash and bar, and the details panel shows `t-1`

#### Scenario: Click the selected item
- GIVEN `t-1` is selected on the Board in a window 1280px wide
- WHEN the user clicks its card again
- THEN `t-1` stays selected and the panel still shows it

#### Scenario: Phone
- GIVEN the Focus view in a window 390px wide
- WHEN the user taps the card of `t-1`
- THEN the bead page of `t-1` is shown, and the browser Back button returns to the Focus view with the card of `t-1` focused

#### Scenario: Title link
- GIVEN the List view in a window 1280px wide
- WHEN the user clicks the title link of `t-1`
- THEN the bead page of `t-1` is shown

#### Scenario: Double click
- GIVEN the Graph view of milestone `m2` in a window 1440px wide, with epic `e1` that has tasks
- WHEN the user double-clicks the node of `e1`
- THEN the bead page of `e1` is shown

#### Scenario: Enter twice
- GIVEN the List view in a window 1280px wide with the focus on the row of `t-2`, which is not selected
- WHEN the user presses `Enter`, then `Enter` again
- THEN the first `Enter` selects `t-2` and shows its panel, and the second opens the bead page of `t-2`

#### Scenario: Enter on a phone
- GIVEN the Board in a window 390px wide with the focus on the card of `t-1`
- WHEN the user presses `Enter`
- THEN the bead page of `t-1` is shown

#### Scenario: Open/close control
- GIVEN the List view in a window 1280px wide with the epic `e-1` closed and nothing selected
- WHEN the user clicks the open/close control of `e-1`
- THEN the branch opens and the URL has no `select`

#### Scenario: Escape
- GIVEN `t-1` is selected on the Board in a window 1280px wide and its card has the focus
- WHEN the user presses Escape
- THEN the URL has no `select`, the panel is gone and the card of `t-1` has the focus

#### Scenario: Tab of an epic page
- GIVEN the Lanes tab of epic `ex-e12` in a window 1440px wide
- WHEN the user clicks the card of `ex-e12.2`, then double-clicks it
- THEN the click puts `select=ex-e12.2` in the URL and shows its panel, and the double click opens the bead page of `ex-e12.2`

#### Scenario: One tab stop per row
- GIVEN the List view in a window 1280px wide with the open epic `e-1` and its task, and the focus on "Collapse all"
- WHEN the user presses Tab twice
- THEN the first Tab puts the focus on a row of the tree and the second moves it out of the tree, past every title link and open/close control

#### Scenario: Click beside the title
- GIVEN the Board in a window 1280px wide where the card of `t-1` has a title shorter than its line
- WHEN the user clicks that line to the right of the title link
- THEN the URL has `select=t-1` and the bead page of `t-1` is not shown

## REMOVED

## RETIRED
