# TC-UI-261: Board empty column

- **REQ:** REQ-UI-031@63b6c89d
- **Priority:** low
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T00-55-58
- **Checked:** dcf6d30c

**Preconditions:**
- Project `alpha` has beads but none of them is blocked

**Steps:**
1. Open `/beads?project=alpha&milestone=all&view=board`

**Expected:**
- The Blocked column says "No beads"
