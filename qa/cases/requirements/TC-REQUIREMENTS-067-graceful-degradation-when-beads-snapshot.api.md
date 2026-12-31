# TC-REQUIREMENTS-067: Graceful degradation when Beads snapshot is unreadable

- **REQ:** REQ-REQUIREMENTS-020@153beed4
- **Priority:** high

**Preconditions:**
- Project `alpha` has no readable `.beads/issues.jsonl` while `gin specs trace` succeeds

**Steps:**
1. Send `GET /api/requirements?project=alpha`
2. Send `GET /api/requirements/changes?project=alpha`

**Expected:**
- Both responses return HTTP 200 with all requirements and changes present
- Requirements have empty `milestones` and `assignees`, changes have `milestone: null` and `assignee: null`, and both lists set `snapshot_unavailable: true`
