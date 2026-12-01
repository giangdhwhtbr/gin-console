# TC-MILESTONE-UI-144: A long project keeps the zoom's day width

- **REQ:** REQ-MILESTONE-UI-036@f4707ee6
- **Priority:** medium

**Preconditions:**
- Project `example` with milestone `ex-l1` (active, 16 Nov 2026 to 20 Dec 2027) and no other bar, so the axis spans 400 days

**Test data:**
- Today: 2026-12-01
- Window width: 1440 px

**Steps:**
1. Set the window width to 1440 px
2. Open `/milestones?project=example`

**Expected:**
- The `ex-l1` bar is 2400 px wide (6 px a day on Months)
- The scroller has content wider than its frame, so the axis scrolls sideways
