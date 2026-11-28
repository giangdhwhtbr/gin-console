# TC-COST-012: Streamed lines

- **REQ:** REQ-COST-003@0e50e374
- **Priority:** medium

**Preconditions:**
- A transcript has three `assistant` lines with `requestId` `r1`; the last has usage input 2, cache creation 100, cache read 900 and output 50

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1` for an epic bound to that session

**Expected:**
- The three lines are one request: `totals.main_requests` is 1
- Its prompt tokens are 1002 and `median_context` is 1002
- `totals.main.output` is 50
