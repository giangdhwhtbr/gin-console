# TC-REPORTS-111: Burndown section states

- **REQ:** REQ-REPORTS-050@7fa28139
- **Priority:** high

**Preconditions:**
- Project `beta` has a burndown report with `milestones` empty
- Project `alpha` pre-start fixture has its earliest milestone starting 2027-01-11 with 40 points on `today` 2026-12-31 (`series` empty)
- Project `alpha` zero-scope fixture has non-empty `milestones` and `series` with `summary.scope_points` 0
- Project `alpha` retry fixture returns 502 on the first `/api/reports/burndown?project=alpha` request and 200 on Retry
- Project `alpha` late-response fixture delays `/api/reports/burndown?project=alpha` until after switching to `beta` and receiving `beta`'s response

**Test data:**
- None

**Steps:**
1. Open `/reports/burndown?project=beta` with empty milestones
2. Open `/reports/burndown?project=alpha` before `project_start`
3. Open `/reports/burndown?project=alpha` with zero estimated points
4. Open `/reports/burndown?project=alpha` when the first request returns 502, then click Retry
5. Open `/reports/burndown?project=alpha` while `alpha`'s request is held, switch to `beta`, then release `alpha`'s response

**Expected:**
- After step 1, the page shows "beta has no milestones yet" and a copy button for `gin milestone create`
- After step 2, the chart area reads "Starts 11 Jan 2027" while the figures and milestone table remain visible
- After step 3, the chart area reads "No estimated points yet" while the figures and milestone table remain visible
- After step 4, an error alert with Retry appears on failure, and clicking Retry renders the loaded burndown report
- After step 5, `beta`'s report remains shown after `alpha`'s late response arrives
