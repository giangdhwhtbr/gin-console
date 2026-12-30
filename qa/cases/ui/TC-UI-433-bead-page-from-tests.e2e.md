# TC-UI-433: Bead page from Tests

- **REQ:** REQ-UI-057@7733ea58
- **Priority:** medium

**Preconditions:**
- Project `alpha` has a test case `TC-UI-001` linked to bead `a-1`

**Steps:**
1. Open `/tests?project=alpha`
2. Open bead `a-1` from the Tests page or from `TC-UI-001`

**Expected:**
- On desktop, only the Tests link in `"Main"` navigation has `aria-current="page"`
- On a 390px viewport, the `"More"` button shows the active highlight and only the Tests link inside the opened menu has `aria-current="page"`
