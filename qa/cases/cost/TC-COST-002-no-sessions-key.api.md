# TC-COST-002: No sessions key

- **REQ:** REQ-COST-001@b80c800f
- **Priority:** medium

**Preconditions:**
- Project `alpha` has epic `alpha-e1`
- The `gin state` answer for `alpha-e1` has no `sessions` key

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1`

**Expected:**
- The response is 200
- `sessions.bound` is 0
- Every token count in `totals` is 0
