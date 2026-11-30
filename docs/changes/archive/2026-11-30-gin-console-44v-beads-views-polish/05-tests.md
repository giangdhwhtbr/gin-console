# Tests: Beads views: empty state, board column height, list alignment

Automated tests carry the REQ-ID in the test name or a comment. List here only manual or QE cases.

| TC | REQ | type | evidence |
|---|---|---|---|
| TC-1 | REQ-UI-031 | e2e | TC-UI-428 "Long column" (1280x800: Backlog and Done 128px, Ready, In Progress and Blocked on one line, columns not taller than the window, Ready scrolls inside itself, page does not scroll) |
| TC-2 | REQ-UI-044 | e2e | TC-UI-429 "Columns line up" (`[data-priority]`, Unassigned and Updated at the x of the headings P, Assignee and Updated) and TC-UI-430 "Title before labels" |
| TC-3 | REQ-UI-147 | e2e | TC-UI-431 "One tab stop per row" (Tab from "Collapse all" lands on a treeitem, the next Tab leaves the tree) and TC-UI-432 "Click beside the title" |
| TC-4 | REQ-UI-024 | e2e | TC-UI-423 to TC-UI-427 (hierarchy order, count, empty, milestone hides the matches, nothing matches on the Board) |
