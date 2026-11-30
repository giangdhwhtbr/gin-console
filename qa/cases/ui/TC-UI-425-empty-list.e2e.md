# TC-UI-425: Empty list

- **REQ:** REQ-UI-024@f19bb1b8
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T00-55-27
- **Checked:** 7db2508f

**Preconditions:**
- Project `alpha` has open beads, none titled `zzz`

**Steps:**
1. Open `/beads?project=alpha&milestone=all&q=zzz`

**Expected:**
- The list says "No beads match."
