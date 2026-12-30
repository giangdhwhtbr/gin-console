# TC-QA-055: Graceful degradation when trace fails

- **REQ:** REQ-QA-020@4c649c80
- **Priority:** high

**Preconditions:**
- Project `alpha` has `gin-qa cases export` succeeding while `gin specs trace` exits non-zero

**Steps:**
1. Send `GET /api/qa/cases?project=alpha`

**Expected:**
- The response status is 200 with all exported cases present
- Each case has empty `milestones`, `epics`, `beads`, and `assignees` lists
- `counts.by_milestone` is empty and `trace_unavailable` is `true`
