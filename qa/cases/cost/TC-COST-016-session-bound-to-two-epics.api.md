# TC-COST-016: Session bound to two epics

- **REQ:** REQ-COST-005@0450a3d4
- **Priority:** high

**Preconditions:**
- Session `s1` is bound to `alpha-e1` and `alpha-e2`
- It has `/gin:ship alpha-e1` and 4 requests, then `/gin:discuss alpha-e2` and 6 requests

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1`

**Expected:**
- The 4 requests count in the stage `ship`
- The 6 requests do not count
