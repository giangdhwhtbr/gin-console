# TC-REPORTS-107: Burndown series, burn rate and forecast

- **REQ:** REQ-REPORTS-046@a12e667f
- **Priority:** high

**Preconditions:**
- Fixture 1: `m1` (2026-11-02 to 2026-11-13) and `m2` (2026-11-16 to 2026-11-27), `today` 2026-11-11, epic `e-1` (8 pts in `m1`) with 4 tracks (2 closed by 2026-11-10) and epic `e-2` (13 pts) moved into `m2` on 2026-11-11
- Fixture 2: active project 2026-11-02 to 2026-11-27, `today` 2026-11-13 (`elapsed_days` 10, `days_left` 10), `scope_points` 40 and `burned_points` 15
- Fixture 3: active project with `elapsed_days` 5, `scope_points` 20, and `burned_points` 0
- Fixture 4: two closed milestones whose latest `closed_on` is 2026-11-17, on `today` 2026-11-25
- Fixture 5: planned milestone starting 2026-12-07 with 20 points, on `today` 2026-11-25
- Fixture 6: dated milestone with one open unestimated epic, one 5-point epic, and one 8-point unassigned epic

**Test data:**
- None

**Steps:**
1. Request `GET /api/reports/burndown?project=alpha` for fixture 1 (track-level partial burn and mid-project scope addition)
2. Request `GET /api/reports/burndown?project=alpha` for fixture 2 (burn rate, needed rate, forecast finish, and overflow)
3. Request `GET /api/reports/burndown?project=alpha` for fixture 3 (zero burn rate)
4. Request `GET /api/reports/burndown?project=alpha` for fixture 4 (all milestones closed)
5. Request `GET /api/reports/burndown?project=alpha` for fixture 5 (before project start)
6. Request `GET /api/reports/burndown?project=alpha` for fixture 6 (unestimated and unassigned counts)

**Expected:**
- After step 1, on 2026-11-10 `scope_points` is 8, `burned_points` is 4, and `remaining_points` is 4; on 2026-11-11 `scope_points` is 21, `burned_points` is 4, and `remaining_points` is 17
- After step 2, `burn_rate` is 1.5, `needed_rate` is 2.5, `forecast_finish` is `2026-12-08`, and `overflow_days` is 7
- After step 3, `burn_rate` is 0, `forecast_finish` is `null`, and `overflow_days` is 0
- After step 4, `series` ends on `2026-11-17`, `days_left` is 0, and `needed_rate` is `null`
- After step 5, `series` is empty, `summary.scope_points` is 20, `summary.burned_points` is 0, `summary.elapsed_days` is 0, and `summary.burn_rate` and `summary.forecast_finish` are `null`
- After step 6, `unestimated_epics` is 1 and `unassigned_points` is 8
