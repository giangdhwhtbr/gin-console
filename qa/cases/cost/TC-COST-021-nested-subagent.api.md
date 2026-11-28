# TC-COST-021: Nested subagent

- **REQ:** REQ-COST-006@cb917857
- **Priority:** medium

**Preconditions:**
- `agent-a2.meta.json` names a tool use held by a request of `agent-a1.jsonl`

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1`

**Expected:**
- `agent-a2` counts in the stage and the epic of `agent-a1`
