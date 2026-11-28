# TC-COST-018: Unnamed stage in a shared session

- **REQ:** REQ-COST-005@0450a3d4
- **Priority:** medium

**Preconditions:**
- Session `s1` has 3 requests before any command, then `/gin:ship alpha-e1`, then `/gin:discuss alpha-e2`

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1`

**Expected:**
- The 3 requests count in no stage
- Their tokens are in `unassigned`
