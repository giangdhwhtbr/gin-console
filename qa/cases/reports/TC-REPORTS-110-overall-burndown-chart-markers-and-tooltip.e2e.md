# TC-REPORTS-110: Overall burndown chart, markers and tooltip

- **REQ:** REQ-REPORTS-049@fb7c56fa
- **Priority:** high

**Preconditions:**
- Project `alpha` has a burndown report with `series` from 2026-11-02 to 2026-11-13 ending at `scope_points` 200, `burned_points` 70, `remaining_points` 130, `project_end` 2026-12-18, `forecast_finish` 2027-01-05, `overflow_days` 12, and milestones `m1`, `m2`, `m3`
- A second burndown report fixture has 2026-11-11 in `series` with `scope_points` 21, `burned_points` 4, and `remaining_points` 17

**Test data:**
- None

**Steps:**
1. Open `/reports/burndown?project=alpha&milestone=m2` with the first fixture
2. Open `/reports/burndown?project=alpha&milestone=m1` with the second fixture and hover the chart on 2026-11-11

**Expected:**
- After step 1, the "Overall burndown" chart has accessible name `"Overall burndown: 70 of 200 points burned; 130 points remaining"`, legend entries Remaining, Ideal pace and Forecast, lines for Remaining, Ideal pace and Forecast, a Today reference line, end markers labelled for `m1`..`m3`, and a warning overflow wash after 18 Dec
- After step 2, the tooltip displays "11 Nov", "Remaining 17 pts", "Burned 4 pts", and "Total scope 21 pts"
