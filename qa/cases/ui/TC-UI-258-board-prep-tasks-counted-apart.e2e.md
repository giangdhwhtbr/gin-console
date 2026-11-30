# TC-UI-258: Board prep tasks counted apart

- **REQ:** REQ-UI-031@63b6c89d
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T00-55-58
- **Checked:** b99161d6

**Preconditions:**
- Project `alpha` has two blocked tracks and one blocked prep task (label `prep`)

**Steps:**
1. Open `/beads?project=alpha&milestone=all&view=board`

**Expected:**
- The Blocked column holds three cards
- The Blocked column header says "2 + 1 prep"
