# TC-REPORTS-106: Burndown report request and cache

- **REQ:** REQ-REPORTS-045@45a2a0fc
- **Priority:** high

**Preconditions:**
- Project `alpha` has dated milestones `m1` (2026-11-02 to 2026-11-06, closed), `m2` (2026-11-09 to 2026-11-20), and `m3` (2026-11-23 to 2026-12-04) totalling 100 points, plus one undated milestone, on `today` 2026-11-13
- Project `beta` has no milestone beads

**Test data:**
- None

**Steps:**
1. Send `GET /api/reports/burndown?project=alpha`
2. Advance the clock by 20 seconds and send `GET /api/reports/burndown?project=alpha` again
3. Send `POST /api/refresh`, then send `GET /api/reports/burndown?project=alpha`
4. Send `GET /api/reports/burndown?project=beta`
5. Send `GET /api/reports/burndown?project=nope`, `GET /api/reports/burndown?project=all`, and `GET /api/reports/burndown`
6. Make `alpha`'s snapshot unreadable and send `GET /api/reports/burndown?project=alpha` twice, then restore the snapshot and send it once more

**Expected:**
- After step 1, the response is 200 with `project_start`, `project_end`, `summary` (`scope_points` 100), `series`, three `milestones`, and `undated_milestones` 1
- After step 2, no `gin` or `bd` process starts and `generated_at` matches step 1
- After step 3, `generated_at` is newer than step 1
- After step 4, the response is 200 with `project_start` and `project_end` `null`, empty `series` and `milestones`, and `summary.scope_points` 0
- After step 5, all three responses are 404
- After step 6, the first two responses are 502 with an `error` (failure is not cached) and the third returns 200
