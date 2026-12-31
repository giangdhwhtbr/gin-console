# TC-REPORTS-108: Burndown per-milestone projections

- **REQ:** REQ-REPORTS-047@8df1b9b9
- **Priority:** high

**Preconditions:**
- Project fixture 1 on `today` 2026-11-13 with `summary.remaining_points` 30 and `summary.burn_rate` 2.0, closed `m1` (2026-11-02 to 2026-11-06, when project remaining was 44), active `m2` (2026-11-09 to 2026-11-20, 5 working days left), and planned `m3` (2026-11-23 to 2026-12-04, 10 working days)
- Project fixture 2 on `today` 2026-11-13 with `summary.burn_rate` 0 and upcoming milestone `m2` ending 2026-11-27

**Test data:**
- None

**Steps:**
1. Request `GET /api/reports/burndown?project=alpha` for fixture 1
2. Request `GET /api/reports/burndown?project=alpha` for fixture 2

**Expected:**
- After step 1, `milestones` are ordered `m1`, `m2`, `m3`: `m1` has `projected_burn` `null` and `projected_remaining_at_end` 44; `m2` has `projected_burn` 10 and `projected_remaining_at_end` 20; `m3` has `projected_burn` 20 and `projected_remaining_at_end` 0
- After step 2, `m2` has `projected_burn` `null` and `projected_remaining_at_end` `null`
