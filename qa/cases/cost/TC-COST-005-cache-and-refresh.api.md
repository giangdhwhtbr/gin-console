# TC-COST-005: Cache and refresh

- **REQ:** REQ-COST-001@b80c800f
- **Priority:** medium

**Preconditions:**
- Project `alpha` has epic `alpha-e1`
- The cost of `alpha-e1` was answered 10 seconds ago

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1`
2. Send `POST /api/refresh`
3. Send `GET /api/cost/alpha/alpha-e1`

**Expected:**
- `gin state` did not run for the first request
- `gin state` ran again for the second request, after the refresh
