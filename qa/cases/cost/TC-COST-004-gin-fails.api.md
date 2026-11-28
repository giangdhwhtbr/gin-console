# TC-COST-004: gin fails

- **REQ:** REQ-COST-001@b80c800f
- **Priority:** high

**Preconditions:**
- Project `alpha` has epic `alpha-e1`
- `gin state` exits non-zero with `boom`

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1`
2. Send `GET /api/cost/alpha/alpha-e1` again

**Expected:**
- Each response is 502 with `error` holding `boom`
- `gin state` ran twice, so the failure is not kept
