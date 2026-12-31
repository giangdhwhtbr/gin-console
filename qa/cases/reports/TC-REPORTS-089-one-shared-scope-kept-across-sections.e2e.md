# TC-REPORTS-089: One shared scope kept across sections and normalized in URL

- **REQ:** REQ-REPORTS-033@db1fbf61
- **Priority:** high

**Preconditions:**
- Project `alpha` with milestones `m1` and default `m2`
- Project `beta` with no milestones

**Test data:**
- None

**Steps:**
1. Open `/reports/delivery?project=alpha&days=7&milestone=m1&sprint=s7`
2. Open the Team section
3. Pick "Last 7 days" in the scope select
4. Open `/reports/team?project=alpha&milestone=m2&member=ann&status=closed` and pick `m1` in the scope select
5. Open `/reports/team?project=beta`
6. Open `/reports/bugs?project=alpha&days=7`
7. Open `/reports/burndown?project=alpha&milestone=m2`

**Expected:**
- After step 1, URL normalizes to `/reports/delivery?project=alpha&milestone=m1` (dropping `days` and `sprint`) without a history entry
- After step 2, URL is `/reports/team?project=alpha&milestone=m1`
- After step 3, URL becomes `/reports/team?project=alpha&days=7` with a history entry
- After step 4, URL becomes `/reports/team?project=alpha&milestone=m1` (`member` and `status` cleared)
- After step 5, URL becomes `/reports/team?project=beta&days=30` and the select lists only the three periods
- After step 6, the Bugs section is shown, the scope select reads "Last 7 days" and the bugs report is requested for `alpha` and 7 days
- After step 7, the Burndown section is shown with `m2` selected in the scope select and `m2`'s row marked `aria-current="true"` in the table
