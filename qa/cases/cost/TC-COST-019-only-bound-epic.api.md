# TC-COST-019: Only bound epic

- **REQ:** REQ-COST-005@0450a3d4
- **Priority:** medium

**Preconditions:**
- Session `s2` is bound to `alpha-e1`, with 2 requests before any command and no args that name another bead

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1`

**Expected:**
- The 2 requests count in the stage `other`
- `unassigned` is 0
