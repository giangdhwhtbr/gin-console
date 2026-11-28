# TC-COST-020: Spawned in execute

- **REQ:** REQ-COST-006@cb917857
- **Priority:** high

**Preconditions:**
- An `execute` stage has a request that holds the tool use `toolu_1`
- `agent-a1.meta.json` has `toolUseId` `toolu_1` and `agentType` `gin:developer`

**Steps:**
1. Send `GET /api/cost/alpha/alpha-e1`

**Expected:**
- The requests of `agent-a1.jsonl` count as subagent tokens of the stage `execute`
- `subagents` has a row with `agent_type` `gin:developer` and `stage` `execute`
