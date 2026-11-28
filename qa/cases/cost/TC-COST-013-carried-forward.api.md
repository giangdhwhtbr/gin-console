# TC-COST-013: Carried forward

- **REQ:** REQ-COST-004@841cb5c0
- **Priority:** high

**Preconditions:**
- A session has `/gin:discuss`, two requests with `attributionSkill` `gin:discuss`, then five requests without it

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1` for an epic bound to that session

**Expected:**
- All seven requests count in the stage `discuss`
