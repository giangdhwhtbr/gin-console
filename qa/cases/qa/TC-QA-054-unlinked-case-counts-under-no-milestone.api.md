# TC-QA-054: Unlinked case counts under No milestone

- **REQ:** REQ-QA-020@4c649c80
- **Priority:** medium

**Preconditions:**
- Project `alpha` has case `TC-QA-099` with an empty `reqs` list and a valid trace and Beads snapshot

**Steps:**
1. Send `GET /api/qa/cases?project=alpha`

**Expected:**
- `TC-QA-099` has empty `milestones`, `epics`, `beads`, and `assignees` lists
- `counts.by_milestone` includes a `"No milestone"` row with `id: null` counting `TC-QA-099`
