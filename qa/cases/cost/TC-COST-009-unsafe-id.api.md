# TC-COST-009: Unsafe id

- **REQ:** REQ-COST-002@7ba1d2a0
- **Priority:** high

**Preconditions:**
- Epic `alpha-e1` is bound to session `../../etc`

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1`

**Expected:**
- The response is 200
- No file is opened for the id
- `problems` names the id
