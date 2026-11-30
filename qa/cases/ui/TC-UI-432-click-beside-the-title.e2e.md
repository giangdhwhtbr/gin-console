# TC-UI-432: Click beside the title

- **REQ:** REQ-UI-147@50bac9c0
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T01-00-58
- **Checked:** 2753e907

**Preconditions:**
- The browser window is 1280px wide
- Project `alpha` has bead `t-1` with a title shorter than its line

**Steps:**
1. Open `/beads?project=alpha&milestone=all&view=board`
2. Click the line of the card of `t-1` to the right of the title link

**Expected:**
- The URL has `select=t-1`
- The bead page of `t-1` is not shown
