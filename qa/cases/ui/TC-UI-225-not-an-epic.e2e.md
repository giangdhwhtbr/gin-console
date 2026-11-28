# TC-UI-225: Not an epic

- **REQ:** REQ-UI-119@967c0e63
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-28T11-56-59
- **Checked:** 956b7ae0

**Preconditions:**
- Project `example` has task `ex-e3.2`, a child of epic `ex-e3`, with 2 comments so that the page has its discussion column

**Steps:**
1. Open `/beads/example/ex-e3.2`

**Expected:**
- The page has no tab "Overview", "Graph" or "Lanes"
- The page keeps the discussion column next to the description
