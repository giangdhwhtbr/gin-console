# TC-COST-015: Reset

- **REQ:** REQ-COST-004@841cb5c0
- **Priority:** medium

**Preconditions:**
- A session has an `execute` stage, then `/clear`, then two requests, then `/gin:quick` and one request

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1` for an epic bound to that session

**Expected:**
- The three requests after `/clear` count in the stage `other`
