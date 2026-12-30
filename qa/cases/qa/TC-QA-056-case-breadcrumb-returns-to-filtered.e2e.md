# TC-QA-056: Case breadcrumb returns to filtered Tests page

- **REQ:** REQ-QA-021@c76c4d3f
- **Priority:** high

**Preconditions:**
- Project `alpha` has case `TC-UI-001` in capability `ui`, linked to milestone `m-1` and `effective_result` `failed`
- Viewport is 1280px wide

**Steps:**
1. Open `/tests?project=alpha&milestone=m-1&result=failed`
2. Click `TC-UI-001` to open `/tests/alpha/TC-UI-001`
3. Activate the first breadcrumb link

**Expected:**
- On `/tests/alpha/TC-UI-001`, the top `"Breadcrumb"` nav shows `"Tests, 2 filters"` linking to `/tests?project=alpha&milestone=m-1&result=failed`, `"ui"` linking to `/tests?project=alpha&capability=ui`, and `"TC-UI-001"` with `aria-current="page"`
- Activating `"Tests, 2 filters"` returns to `/tests?project=alpha&milestone=m-1&result=failed`
