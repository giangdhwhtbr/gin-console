# TC-COST-010: Bad line

- **REQ:** REQ-COST-002@7ba1d2a0
- **Priority:** medium

**Preconditions:**
- Epic `alpha-e1` is bound to `s1`
- Line 7 of `s1.jsonl` is `{not json`; the other lines are valid requests

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1`

**Expected:**
- The response is 200
- `problems` holds `s1.jsonl:7: not JSON`
- The requests of the other lines count
