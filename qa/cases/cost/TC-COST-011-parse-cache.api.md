# TC-COST-011: Parse cache

- **REQ:** REQ-COST-002@7ba1d2a0
- **Priority:** low

**Preconditions:**
- `s1.jsonl` was parsed by a first request and has not changed since

**Steps:**
1. Send `POST /api/refresh`
2. Send `GET /api/cost/alpha/alpha-e1`

**Expected:**
- `s1.jsonl` is not parsed again
- The figures equal those of the first request
