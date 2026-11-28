# TC-UI-422: Cost tab

- **REQ:** REQ-UI-119@967c0e63
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-28T11-56-59
- **Checked:** 3850dace

**Preconditions:**
- Project `example` has epic `ex-e12` with lanes be, fe, infra and qa, and two comments

**Steps:**
1. Open `/beads/example/ex-e12`
2. Choose the tab "Cost"

**Expected:**
- The tab "Cost" is offered after "Discussion (2)"
- No cost request was sent before the tab was chosen
- The URL is `/beads/example/ex-e12?tab=cost`
- Cost is open and has `aria-selected` true
- The Cost tab of REQ-COST-008 is shown
