# TC-UI-058: Epic progress

- **REQ:** REQ-UI-044@72ab5a81
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T00-54-09
- **Checked:** 4cebd527

**Preconditions:**
- Project `alpha` has epic `e-1` with 5 tracks, of which 3 are closed

**Steps:**
1. Open `/beads?project=alpha&milestone=all`
2. Turn on "Show closed"

**Expected:**
- The row of `e-1` shows a strand of 5 beads followed by "3/5"
