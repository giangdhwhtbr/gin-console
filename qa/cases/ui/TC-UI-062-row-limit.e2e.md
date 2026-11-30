# TC-UI-062: Row limit

- **REQ:** REQ-UI-044@72ab5a81
- **Priority:** low
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T00-54-09
- **Checked:** 820f2900

**Preconditions:**
- Project `alpha` has 2100 root beads

**Steps:**
1. Open `/beads?project=alpha&milestone=all`

**Expected:**
- 2000 rows are shown
- A line says "100 more not shown"
