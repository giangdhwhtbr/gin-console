# TC-UI-424: Count

- **REQ:** REQ-UI-024@f19bb1b8
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T00-58-37
- **Checked:** bfc06358

**Preconditions:**
- Project `alpha` has 83 open beads, of which 5 are P1

**Steps:**
1. Open `/beads?project=alpha&milestone=all`
2. Open `/beads?project=alpha&milestone=all&priority=1`

**Expected:**
- After step 1 the filter bar says "83 of 83"
- After step 2 it says "5 of 83"
