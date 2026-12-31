# TC-REQUIREMENTS-053: Missing plan

- **REQ:** REQ-REQUIREMENTS-017@14312d6f
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-26T02-30-19
- **Checked:** 87231f9b

**Preconditions:**
- A change has a proposal and a spec delta and no plan

**Steps:**
1. Open `/requirements/changes/<change>?project=a`

**Expected:**
- The top breadcrumb and metadata header card render above the document tabs
- The tabs Proposal and Spec delta are shown
- There is no Plan tab
