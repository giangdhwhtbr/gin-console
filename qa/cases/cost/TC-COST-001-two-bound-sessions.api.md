# TC-COST-001: Two bound sessions

- **REQ:** REQ-COST-001@b80c800f
- **Priority:** high

**Preconditions:**
- Project `alpha` has epic `alpha-e1`
- `gin state --format json --workflow-id alpha-e1` lists sessions `s1` and `s2`, both with a transcript under `projects_dir`

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1`

**Expected:**
- The response is 200
- `sessions.bound` is 2 and `sessions.read` is 2
