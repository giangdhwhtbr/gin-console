# TC-COST-008: Not on this machine

- **REQ:** REQ-COST-002@7ba1d2a0
- **Priority:** medium

**Preconditions:**
- Epic `alpha-e1` is bound to session `s4`, which has no transcript under `projects_dir`

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1`

**Expected:**
- The response is 200
- `sessions.missing` holds `s4`
