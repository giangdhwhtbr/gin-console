# TC-UI-059: Epic with a prep task

- **REQ:** REQ-UI-044@72ab5a81
- **Priority:** high
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T00-54-09
- **Checked:** 7c180d5f

**Preconditions:**
- Epic `e-1` in project `alpha` has track `t-1` (closed), track `t-2` (open) and prep task `p-1` (open) labelled `prep` and `prep:mockup`

**Steps:**
1. Open `/beads?project=alpha&milestone=all`
2. Turn on "Show closed"
3. Click the open control of `e-1`

**Expected:**
- The row of `e-1` shows a strand of 2 beads followed by "1/2", and "Prep 0/1"
- The row of `p-1` shows the word "Prep"
- The rows of `t-1` and `t-2` do not show the word "Prep"
