# TC-COST-017: Track id

- **REQ:** REQ-COST-005@0450a3d4
- **Priority:** medium

**Preconditions:**
- A session ran `/gin:discuss alpha-e2`, then a `Skill` tool use of `gin:execute` with args `alpha-e1.2`

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1`

**Expected:**
- The requests of the `execute` stage count in `execute`, because `alpha-e1.2` is a descendant of `alpha-e1`
