# TC-UI-222: Opens on Overview

- **REQ:** REQ-UI-119@967c0e63
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-28T11-56-59
- **Checked:** bdb95848

**Preconditions:**
- Project `example` has epic `ex-e12` with lanes be, fe, infra and qa, and two comments

**Steps:**
1. Open `/beads/example/ex-e12`

**Expected:**
- The tabs "Overview", "Graph", "Lanes", "Discussion (2)" and "Cost" are offered
- Overview is open and has `aria-selected` true
- The URL has no `tab`
- No request to `/api/cost/` was sent
