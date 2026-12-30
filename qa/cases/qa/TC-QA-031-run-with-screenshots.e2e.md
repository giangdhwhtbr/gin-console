# TC-QA-031: Run with screenshots

- **REQ:** REQ-QA-011@4be4ec4c
- **Priority:** high

**Preconditions:**
- Case `TC-UI-115` linked to milestone `m-1`, epic `e-1`, bead `e-1.1` (assignee `bob`), `REQ-UI-010`, bug `gin-console-3kd`, and a latest run with two steps, step 1 with a screenshot and step 2 failed with an error and none

**Steps:**
1. Open `/tests/alpha/TC-UI-115`
2. Activate the thumbnail of step 1

**Expected:**
- The top breadcrumb renders above the header, which shows the id, title, capability, type, priority badge, and semantic result badge
- The Traceability panel links to `m-1`, `e-1`, `e-1.1`, `REQ-UI-010`, and `gin-console-3kd`
- "Latest run" shows the folder and both steps with semantic status badges, step 2 with its error and no thumbnail
- The lightbox shows step 1's screenshot with the caption "1. <title>"
