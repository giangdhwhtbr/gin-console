# TC-COST-006: Only bound files

- **REQ:** REQ-COST-002@7ba1d2a0
- **Priority:** high

**Preconditions:**
- `projects_dir` holds transcripts of sessions `s1`, `s2` and `s3`
- Epic `alpha-e1` is bound to `s1` only

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1`

**Expected:**
- Only the files of `s1` were opened: `s1.jsonl` and its `subagents` folder
- No file of `s2` or `s3` was opened
