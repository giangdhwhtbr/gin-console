# TC-REQUIREMENTS-068: Requirement detail breadcrumb from Tests

- **REQ:** REQ-REQUIREMENTS-021@9b2468ea
- **Priority:** high

**Preconditions:**
- Project `alpha` has test case `TC-UI-001` failed and linked to `REQ-UI-010`

**Steps:**
1. Open `/tests?project=alpha&result=failed`
2. Open `REQ-UI-010` at `/requirements/matrix?project=alpha&req=REQ-UI-010`

**Expected:**
- The requirement details panel displays a top `"Breadcrumb"` nav showing `"Tests, 1 filter"` linking back to `/tests?project=alpha&result=failed`, `"Matrix"`, and `"REQ-UI-010"` with `aria-current="page"`
