# TC-COST-024: Figures

- **REQ:** REQ-COST-008@e046f58c
- **Priority:** high
- **Result:** passed
- **Run:** qa/evidence/2026-11-28T11-56-59
- **Checked:** e365f9bd

**Preconditions:**
- Project `example` has epic `ex-e12`
- The cost of `ex-e12` has main total 1 234 567, subagent total 12 300, main share 0.9, median context 45 000 and 2 reopens; a stage `review` has main total 950

**Steps:**
1. Open `/beads/example/ex-e12`
2. Choose the tab "Cost"

**Expected:**
- The URL has `tab=cost`
- The summary reads "Main session" `1.2M`, "Subagents" `12.3K`, "Main share" `90%`, "Median context" `45K` and "Reopened" `2`
- A token count under 1000 reads as its number, for example `950` for a stage with 950 tokens in the stage table
