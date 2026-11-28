# TC-COST-029: Cost tab at 390px

- **REQ:** REQ-COST-008@e046f58c
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-28T11-56-59
- **Checked:** 4001943b

**Preconditions:**
- Project `example` has epic `ex-e12` with a cost that has stage rows, subagent rows, a missing session and a long problem text
- The browser window is 390 px wide

**Steps:**
1. Open `/beads/example/ex-e12?tab=cost`

**Expected:**
- The summary and both tables are shown
- The page does not scroll sideways: the document is not wider than the window
