# TC-QA-010: Failed case with its bug

- **REQ:** REQ-QA-004@eb5903b2
- **Priority:** high

**Preconditions:**
- Case `TC-UI-115` with effective result `failed`, `bug` `gin-console-3kd` (an open P1 bead of the project), and `REQ-UI-010` linked to epic `e-1` under milestone `m-1`

**Steps:**
1. Send `GET /api/qa/cases/alpha/TC-UI-115`

**Expected:**
- `bug` is `{id: "gin-console-3kd", title: …, status: "open", priority: 1}`
- `milestones` includes `m-1` and `epics` includes `e-1`
- The steps, preconditions and expected results of the case are listed
