# TC-QA-057: Case breadcrumb returns to Milestone Readiness

- **REQ:** REQ-QA-021@c76c4d3f
- **Priority:** medium

**Preconditions:**
- Project `alpha` has milestone `m-1` titled "Release 1" with case `TC-UI-001` listed in its Readiness tab

**Steps:**
1. Open `/milestones/alpha/m-1?tab=readiness`
2. Open `TC-UI-001` from the readiness list

**Expected:**
- The top `"Breadcrumb"` nav shows `"Release 1"` as its first link pointing to `/milestones/alpha/m-1?tab=readiness`
