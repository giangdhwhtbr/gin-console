# TC-UI-224: No Lanes tab without lanes

- **REQ:** REQ-UI-119@967c0e63
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-28T11-56-59
- **Checked:** 668cabbe

**Preconditions:**
- Project `example` has epic `ex-e3` whose tracks have no lane

**Steps:**
1. Open `/beads/example/ex-e3?tab=lanes`

**Expected:**
- The tabs are "Overview", "Graph", "Discussion" and "Cost"
- There is no tab "Lanes"
- Overview is open
