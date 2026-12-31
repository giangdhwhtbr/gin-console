# TC-REQUIREMENTS-065: Requirement enriched from Beads snapshot

- **REQ:** REQ-REQUIREMENTS-020@153beed4
- **Priority:** high

**Preconditions:**
- Project `alpha` has requirement `REQ-UI-010` linked to change epic `e-1` (under milestone `m-1` "Release 1", assignee `alice@example.com`) and bead `e-1.1` (assignee `bob@example.com`, status `in_progress`) in `.beads/issues.jsonl`

**Steps:**
1. Send `GET /api/requirements?project=alpha`

**Expected:**
- `REQ-UI-010` has `milestones: [{id: "m-1", title: "Release 1"}]`
- `beads[0].assignee` is `"bob"` and `assignees` is `["alice", "bob"]`
- `snapshot_unavailable` is `false`
