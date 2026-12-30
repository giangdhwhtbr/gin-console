# TC-UI-434: Breadcrumb from Tests

- **REQ:** REQ-UI-072@a4a2d3b1
- **Priority:** medium

**Preconditions:**
- Project `alpha` has bead `a-1` titled "Fix login" linked from a test case on `/tests?project=alpha&milestone=m1&result=failed`

**Steps:**
1. Open `/tests?project=alpha&milestone=m1&result=failed`
2. Open linked bead `a-1`

**Expected:**
- The bead page breadcrumb reads `"Tests, 2 filters"` then `"Fix login"`
- The first breadcrumb link goes to `/tests?project=alpha&milestone=m1&result=failed`
