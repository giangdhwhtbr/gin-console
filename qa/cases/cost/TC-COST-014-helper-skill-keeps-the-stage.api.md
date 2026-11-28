# TC-COST-014: Helper skill keeps the stage

- **REQ:** REQ-COST-004@841cb5c0
- **Priority:** medium

**Preconditions:**
- A session has a `plan` stage, then a `Skill` tool use of `gin:sdd`, then three requests

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1` for an epic bound to that session

**Expected:**
- The three requests count in the stage `plan`
