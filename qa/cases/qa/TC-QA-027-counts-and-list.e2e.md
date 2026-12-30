# TC-QA-027: Counts and list

- **REQ:** REQ-QA-010@dd49a708
- **Priority:** high

**Preconditions:**
- Project `alpha` with `TC-UI-002` (ui, e2e, `passed`), `TC-UI-001` (ui, api, `outdated`, last recorded `passed`, linked to milestone `m-1`) and `TC-BEADS-001` (beads, e2e, `not run`)

**Steps:**
1. Open `/tests?project=alpha`

**Expected:**
- The clickable status KPI strip shows totals for all effective results
- The cases table shows the three cases, each with a link on its id, semantic result badge, type and priority badges, and `TC-UI-001`'s milestone link to `/milestones/alpha/m-1`
- `TC-UI-001` reads "outdated" and "Last recorded: passed"
