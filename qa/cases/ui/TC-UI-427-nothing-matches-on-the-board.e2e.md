# TC-UI-427: Nothing matches on the Board

- **REQ:** REQ-UI-024@f19bb1b8
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T00-55-27
- **Checked:** 00ff2fb2

**Preconditions:**
- Project `alpha` has the current milestone `m2` titled "Checkout v2" and open beads in and outside `m2`

**Steps:**
1. Open `/beads?project=alpha&view=board&closed=1&q=nomatch`
2. Click "Clear search"

**Expected:**
- After step 1 the Board says "No beads match." above its columns and "Only milestone “Checkout v2” is shown." without a count of beads outside it
- After step 1 it offers "Clear search" and neither "Show all milestones" nor "Show closed"
- After step 2 the Board shows the beads of `m2` again
