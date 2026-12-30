# TC-QA-050: Change the window

- **REQ:** REQ-QA-018@940edf56
- **Priority:** medium

**Preconditions:**
- The Trends tab of `alpha`

**Steps:**
1. Open `/tests?project=alpha&tab=trends`
2. Pick 7 days
3. Pick the capability `ui`
4. Pick the milestone `m-1`

**Expected:**
- The URL holds `tab=trends&days=7&capability=ui&milestone=m-1`
- The tab requests `days=7&capability=ui&milestone=m-1`
