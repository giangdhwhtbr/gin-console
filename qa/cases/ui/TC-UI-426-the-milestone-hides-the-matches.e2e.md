# TC-UI-426: The milestone hides the matches

- **REQ:** REQ-UI-024@f19bb1b8
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T00-58-37
- **Checked:** 8539b1c7

**Preconditions:**
- Project `alpha` has the current milestone `m2` titled "Checkout v2" with the open bead `a-1` titled "Pay invoices"
- One open bead `a-2` titled "Loose end" belongs to no milestone

**Steps:**
1. Open `/beads?project=alpha&q=loose`
2. Click "Show all milestones"

**Expected:**
- After step 1 the list says "No beads match." and "Only milestone “Checkout v2” is shown. 1 bead matches outside it."
- After step 1 it offers "Show all milestones", "Clear search" and "Show closed"
- After step 2 the URL has `milestone=all` and the list shows `a-2`
