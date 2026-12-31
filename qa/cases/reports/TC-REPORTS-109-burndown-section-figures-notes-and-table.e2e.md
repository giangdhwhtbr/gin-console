# TC-REPORTS-109: Burndown section figures, notes and table

- **REQ:** REQ-REPORTS-048@c350a115
- **Priority:** high

**Preconditions:**
- Project `alpha` has a burndown report with 5 milestones (one with a long title), `scope_points` 200 (`scope_at_start` 180), `burned_points` 70, `remaining_points` 130, `burn_rate` 2.0, `needed_rate` 2.6, `project_end` 2027-01-22, `forecast_finish` 2027-02-10, `overflow_days` 12, `undated_milestones` 1, `unestimated_epics` 3, and `unassigned_points` 13

**Test data:**
- None

**Steps:**
1. Set the window width to 1280 px and open `/reports/burndown?project=alpha&milestone=m2`
2. Focus the "Total scope" figure value
3. Set the window width to 390 px

**Expected:**
- After step 1, the five figures show "200 pts" with "+20 since start" in the warning colour, "70 pts" with "35% of scope", "130 pts", "2.0 pts/day" with "needs 2.6 to end on 22 Jan 2027" in the warning colour, and "10 Feb 2027" with "12 working days late" in the warning colour
- After step 1, all three transparency notes appear with counts 1, 3, and 13
- After step 1, the "Milestones & forecast" table lists all 5 milestones with links to each milestone page, status labels, numeric columns, and `m2`'s row marked `aria-current="true"`
- After step 2, a tooltip explaining the Total scope rule is visible
- After step 3, the figures stack 1 per row, the table scrolls sideways inside its panel, and the page has no horizontal scroll
