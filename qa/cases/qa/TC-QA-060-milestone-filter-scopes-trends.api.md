# TC-QA-060: Milestone filter scopes trends

- **REQ:** REQ-QA-014@3a7691d0
- **Priority:** high

**Preconditions:**
- Project `alpha` has `TC-UI-001` linked to milestone `m-1` and `TC-BEADS-001` linked to milestone `m-2`, both with runs in the last 30 days

**Steps:**
1. Send `GET /api/qa/trends/alpha?days=30&milestone=m-1`

**Expected:**
- `summary`, `volume`, `pass_rate`, `flaky`, `time_to_fix`, and `still_failing` count only runs of `TC-UI-001`
- `milestones` lists both `m-1` and `m-2`
