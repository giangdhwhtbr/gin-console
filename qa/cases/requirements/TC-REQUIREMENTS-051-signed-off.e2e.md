# TC-REQUIREMENTS-051: Signed off

- **REQ:** REQ-REQUIREMENTS-016@348e4663
- **Priority:** high
- **Result:** passed
- **Run:** qa/evidence/2026-11-26T02-30-19
- **Checked:** ffeec555

**Preconditions:**
- An open change is signed off by `ba` with epic `e-1` under milestone `m-1`, assignee `alice`, and counts `+2 ~1 -0`; an archived change is not named by the trace

**Steps:**
1. Open `/requirements/changes?project=a`

**Expected:**
- The open change card renders first with an "Open" pill, sign-off badge naming `ba` and the time, `+2` / `~1` diff pills, and clickable links/chips for milestone `m-1`, epic `e-1`, and assignee `alice`
- The archived change reads sign-off "Unknown"
