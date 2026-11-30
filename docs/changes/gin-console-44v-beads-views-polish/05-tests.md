# Tests: Beads views: empty state, board column height, list alignment

Automated tests carry the REQ-ID in the test name or a comment. List here only manual or QE cases.

| TC | REQ | type | evidence |
|---|---|---|---|
| TC-1 | REQ-UI-031 | manual (Playwright measure) | Board, qwikfone, 1280x800: Backlog and Done 128px wide, Ready, In Progress and Blocked on the first line at y=164, columns 608px tall, page height 800px (no page scroll); 1440x900 with `select`: Blocked on the first line; 390x844: columns 506px tall, page 2019px |
| TC-2 | REQ-UI-044 | manual (Playwright measure) | List, qwikfone, 1440x900: `P<n>` of every row at x=996, the heading P at x=996; titles 282 to 320px wide; strand and labels on a second line at the id's x |
| TC-3 | REQ-UI-147 | manual (Playwright keyboard) | List, qwikfone, 1440x900: Tab from "Collapse all" lands on one treeitem, the next Tab leaves the tree |
