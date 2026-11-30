# TC-UI-423: Hierarchy order

- **REQ:** REQ-UI-024@f19bb1b8
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T00-55-27
- **Checked:** 10c881e4

**Preconditions:**
- Project `alpha` has a P2 root task `a-2` updated yesterday and a P1 root task `a-1` updated last week

**Steps:**
1. Open `/beads?project=alpha&milestone=all`

**Expected:**
- The row of `a-1` is above the row of `a-2`
- Each row shows its id, title link, state, type (for a bug) and `P<n>`
