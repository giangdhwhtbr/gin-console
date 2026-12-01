# TC-MILESTONE-UI-143: A short project fills the frame

- **REQ:** REQ-MILESTONE-UI-036@f4707ee6
- **Priority:** high

**Preconditions:**
- Project `example` with milestone `ex-s1` (active, 16 Nov 2026 to 15 Mar 2027) and no other bar, so the axis spans 120 days

**Test data:**
- Today: 2026-12-01
- Window width: 1440 px

**Steps:**
1. Set the window width to 1440 px
2. Open `/milestones?project=example&zoom=quarters`
3. Press Months

**Expected:**
- After step 2: the axis header ends within 2 px of the right edge of the scroller, the scroller has nothing to scroll sideways, and the `ex-s1` bar is wider than 240 px (more than 2 px a day)
- After step 3: the axis header ends within 2 px of the right edge of the scroller, the scroller has nothing to scroll sideways, and the `ex-s1` bar is wider than 720 px (more than 6 px a day)
