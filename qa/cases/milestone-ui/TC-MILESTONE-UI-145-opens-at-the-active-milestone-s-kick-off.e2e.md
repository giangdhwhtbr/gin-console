# TC-MILESTONE-UI-145: Opens at the active milestone's kick-off

- **REQ:** REQ-MILESTONE-UI-036@f4707ee6
- **Priority:** high

**Preconditions:**
- Project `example` with milestone `ex-m2` (active, start 9 Nov 2026, `kickoff` 16 Nov 2026, end 4 Dec 2026) and an epic planned until 2028-06-30, so the axis scrolls on Months and on Quarters

**Test data:**
- Today: 2026-12-01
- Window width: 1280 px

**Steps:**
1. Set the window width to 1280 px
2. Open `/milestones?project=example`
3. Press Quarters

**Expected:**
- After step 2: the line with "Today" stands 15 days (90 px on Months) to the right of the left edge of the axis, so 16 Nov is at that edge
- After step 3: the line with "Today" stands 15 days to the right of the left edge of the axis, at the day width of Quarters (the `ex-m2` bar width divided by its 26 days)
