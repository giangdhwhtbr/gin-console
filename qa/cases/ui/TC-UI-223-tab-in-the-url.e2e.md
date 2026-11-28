# TC-UI-223: Tab in the URL

- **REQ:** REQ-UI-119@967c0e63
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-28T11-56-59
- **Checked:** b2af22b4

**Preconditions:**
- Project `example` has epic `ex-e12` with lanes be, fe, infra and qa

**Steps:**
1. Open `/beads/example/ex-e12`
2. Choose the tab "Graph"

**Expected:**
- The URL is `/beads/example/ex-e12?tab=graph`
- The Graph view with `ex-e12` as the scope is shown
- The search and the filters of the Beads views are shown
