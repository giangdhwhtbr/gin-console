# TC-COST-007: Session in a worktree folder

- **REQ:** REQ-COST-002@7ba1d2a0
- **Priority:** medium

**Preconditions:**
- The transcript of `s2` is `projects_dir/-home-gin-app--planning-worktrees-x/s2.jsonl`
- Epic `alpha-e1` is bound to `s2`

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1`

**Expected:**
- `s2` is read: `sessions.read` is 1
- `sessions.missing` is empty
