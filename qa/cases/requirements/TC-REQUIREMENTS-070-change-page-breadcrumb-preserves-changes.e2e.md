# TC-REQUIREMENTS-070: Change page breadcrumb preserves Changes filters

- **REQ:** REQ-REQUIREMENTS-021@9b2468ea
- **Priority:** high

**Preconditions:**
- Project `alpha` has open change `e-1-checkout` titled "Checkout" linked to milestone `m-1`

**Steps:**
1. Open `/requirements/changes?project=alpha&milestone=m-1`
2. Open change `e-1-checkout`

**Expected:**
- On `/requirements/changes/e-1-checkout?project=alpha`, the top `"Breadcrumb"` nav shows `"Requirements"`, `"Changes"` linking back to `/requirements/changes?project=alpha&milestone=m-1`, and `"Checkout"` with `aria-current="page"`
