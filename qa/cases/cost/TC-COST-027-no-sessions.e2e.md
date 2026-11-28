# TC-COST-027: No sessions

- **REQ:** REQ-COST-008@e046f58c
- **Priority:** high
- **Result:** passed
- **Run:** qa/evidence/2026-11-28T11-56-59
- **Checked:** f5216eac

**Preconditions:**
- Project `example` has epic `ex-e3`
- The cost of `ex-e3` has `sessions.bound` 0

**Steps:**
1. Open `/beads/example/ex-e3?tab=cost`

**Expected:**
- The tab reads "No sessions bound to this epic on this machine"
- The tab shows no summary and no table
