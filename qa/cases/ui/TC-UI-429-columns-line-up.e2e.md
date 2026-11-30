# TC-UI-429: Columns line up

- **REQ:** REQ-UI-044@72ab5a81
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T00-55-47
- **Checked:** 4b81610c

**Preconditions:**
- The browser window is 1440px wide
- Project `alpha` has a P2 bug `a-1` and a P2 task `a-2`, both unassigned

**Steps:**
1. Open `/beads?project=alpha&milestone=all`

**Expected:**
- The row of `a-1` shows "bug" under the heading Type and the row of `a-2` shows nothing there
- `P2`, "Unassigned" and the last update of both rows stand at the x of the headings P, Assignee and Updated
