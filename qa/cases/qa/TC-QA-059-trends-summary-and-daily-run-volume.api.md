# TC-QA-059: Trends summary and daily run volume

- **REQ:** REQ-QA-022@6f2375b5
- **Priority:** high

**Preconditions:**
- Project `alpha` has a 7-day window where scoped runs include 3 passed and 1 failed on 2026-12-28 and 2 passed on 2026-12-29, with 1 flaky case, 1 completed fix of 1800 seconds, and 0 still failing

**Steps:**
1. Send `GET /api/qa/trends/alpha?days=7&tz=UTC`

**Expected:**
- `summary` holds `total_runs: 6`, `passed: 5`, `failed: 1`, `pass_rate: 0.833`, `flaky_count: 1`, `still_failing_count: 0`, `median_fix_seconds: 1800`, and `fixes: 1`
- `volume` lists 7 daily entries with `{passed: 3, failed: 1}` on 2026-12-28, `{passed: 2, failed: 0}` on 2026-12-29, and zeros on the other days
