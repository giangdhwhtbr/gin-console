# TC-COST-028: Error on the Cost tab only

- **REQ:** REQ-COST-008@e046f58c
- **Priority:** high
- **Result:** passed
- **Run:** qa/evidence/2026-11-28T11-56-59
- **Checked:** 414b1ac8

**Preconditions:**
- Project `example` has epic `ex-e12`
- The cost request of `ex-e12` answers 502 with `error` `boom`

**Steps:**
1. Open `/beads/example/ex-e12?tab=cost`
2. Choose the tab "Overview"

**Expected:**
- The Cost tab shows the error `boom` and a "Try again" button
- The Overview tab still shows its cards
- After the cost request answers 200, "Try again" shows the figures
