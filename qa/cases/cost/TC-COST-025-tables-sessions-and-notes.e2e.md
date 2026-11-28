# TC-COST-025: Tables, sessions and notes

- **REQ:** REQ-COST-008@e046f58c
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-28T11-56-59
- **Checked:** 9527a127

**Preconditions:**
- Project `example` has epic `ex-e12`
- The cost of `ex-e12` has stage rows `discuss` and `execute`, one subagent row `gin:developer` on `execute`, 2 sessions bound and 1 read with `s4` missing, `unassigned` 3 000 and one problem `s1.jsonl:7: not JSON`

**Steps:**
1. Open `/beads/example/ex-e12?tab=cost`

**Expected:**
- The table "Cost by stage" has the columns Stage, Main, Subagents, Requests and Median context, with a row per stage
- The table "Cost by subagent" has the columns Agent, Model, Stage, Tokens and Requests
- The page reads "1 of 2 sessions read" and names `s4` as not on this machine
- A note tells that tokens could not be assigned to a stage of the epic
- A note lists the problem `s1.jsonl:7: not JSON`
