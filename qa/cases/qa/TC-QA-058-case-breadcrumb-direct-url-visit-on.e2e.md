# TC-QA-058: Case breadcrumb direct URL visit on phone

- **REQ:** REQ-QA-021@c76c4d3f
- **Priority:** medium

**Preconditions:**
- No place is remembered in the browser tab
- Viewport is 390px wide

**Steps:**
1. Open `/tests/alpha/TC-UI-001` directly

**Expected:**
- The top `"Breadcrumb"` nav shows only `"Tests"` linking to `/tests?project=alpha`
- The page does not scroll sideways at 390px
