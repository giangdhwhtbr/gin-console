# TC-UI-061: Two lines on a phone

- **REQ:** REQ-UI-044@72ab5a81
- **Priority:** low
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T00-54-09
- **Checked:** 2bfd7c7d

**Preconditions:**
- Project `alpha` has task `t-1` with an assignee and comments
- The browser window is 390px wide

**Steps:**
1. Open `/beads?project=alpha&milestone=all`

**Expected:**
- The row of `t-1` has the title on the first line and the state, type and indicators on the second
