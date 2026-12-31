# TC-REQUIREMENTS-069: Requirement detail breadcrumb from Matrix

- **REQ:** REQ-REQUIREMENTS-021@9b2468ea
- **Priority:** high

**Preconditions:**
- Project `alpha` has requirement `REQ-UI-010` in capability `ui`

**Steps:**
1. Open `/requirements/matrix?project=alpha`
2. Select `REQ-UI-010`
3. Activate `"ui"` in the requirement details breadcrumb

**Expected:**
- The top `"Breadcrumb"` nav shows `"Matrix"`, `"ui"`, and `"REQ-UI-010"` with `aria-current="page"`
- Activating `"ui"` closes the details panel and filters the matrix to `capability=ui`
