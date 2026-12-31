# TC-REQUIREMENTS-043: Row

- **REQ:** REQ-REQUIREMENTS-013@d2047177
- **Priority:** high
- **Result:** passed
- **Run:** qa/evidence/2026-11-26T02-30-19
- **Checked:** 6bf3002f

**Preconditions:**
- An untested requirement has two closed beads, one passed case, one outdated case, milestone `m-1`, and assignee `alice`

**Steps:**
1. Open `/requirements/matrix?project=a`

**Expected:**
- The clickable status KPI strip shows coverage and totals per status
- Collapsible capability cards display the requirement with semantic "Untested" and "outdated" badges, milestone `m-1`, assignee `alice`, beads "2/2", and cases "1/2"
