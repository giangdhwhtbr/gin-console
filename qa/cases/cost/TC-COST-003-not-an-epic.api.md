# TC-COST-003: Not an epic

- **REQ:** REQ-COST-001@b80c800f
- **Priority:** medium

**Preconditions:**
- Project `alpha` has task `alpha-e1.1`, a child of `alpha-e1`

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1.1`

**Expected:**
- The response is 404
- `gin state` did not run
