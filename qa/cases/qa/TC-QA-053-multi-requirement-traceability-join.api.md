# TC-QA-053: Multi-requirement traceability join

- **REQ:** REQ-QA-020@4c649c80
- **Priority:** high

**Preconditions:**
- Project `alpha` has case `TC-UI-001` linked to `REQ-UI-010`
- `gin specs trace` maps `REQ-UI-010` to change epic `e-1` (under milestone `m-1` "Release 1", assignee `alice`) and track bead `e-1.1` (assignee `bob`, status `in_progress`)

**Steps:**
1. Send `GET /api/qa/cases?project=alpha`

**Expected:**
- `TC-UI-001` has `milestones` `[{id: "m-1", title: "Release 1"}]`
- `TC-UI-001` has `epics` containing `e-1` with `assignee: "alice"` and `beads` containing `e-1.1` with `status: "in_progress"` and `assignee: "bob"`
- `TC-UI-001` has `assignees` `["alice", "bob"]`
- `trace_unavailable` is `false`
