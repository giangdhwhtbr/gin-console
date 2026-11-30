# TC-UI-431: One tab stop per row

- **REQ:** REQ-UI-147@50bac9c0
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T01-00-58
- **Checked:** 2d744f0b

**Preconditions:**
- The browser window is 1280px wide
- Project `alpha` has the open epic `e-1` and its task `t-1`
- The focus is on "Collapse all"

**Steps:**
1. Press Tab
2. Press Tab

**Expected:**
- After step 1 the focus is on a row of the tree
- After step 2 the focus is outside the tree, so no title link or open/close control took it
