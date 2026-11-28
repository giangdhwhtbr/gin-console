# TC-COST-022: Totals

- **REQ:** REQ-COST-007@75162695
- **Priority:** high

**Preconditions:**
- The main requests that count have contexts 100, 300, 200 and 400
- The subagent requests that count have 1000 prompt tokens

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1`

**Expected:**
- `totals.median_context` is 250
- `totals.main_share` is 0.5
