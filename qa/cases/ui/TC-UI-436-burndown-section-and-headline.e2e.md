# TC-UI-436: Burndown section and headline

- **REQ:** REQ-UI-095@d2587881
- **Priority:** high

**Preconditions:**
- Project `alpha` has a burndown report whose `summary` has `scope_points` 200, `remaining_points` 130, and `overflow_days` 12
- The window is 900px wide, so the sidebar lists no report sections and the page shows its row of section links

**Test data:**
- None

**Steps:**
1. Open `/reports/velocity?project=alpha&milestone=m2`
2. Open the Burndown section

**Expected:**
- After step 1, the row "Report sections" lists Status, Team, Delivery, Velocity, Burndown, Rework and Bugs in that order, Burndown reads "130 of 200 pts left" with a warning icon, and `GET /api/reports/burndown?project=alpha` has been requested once
- After step 2, the URL becomes `/reports/burndown?project=alpha&milestone=m2`, the Burndown link is marked `aria-current="page"`, and no second burndown report request is made
