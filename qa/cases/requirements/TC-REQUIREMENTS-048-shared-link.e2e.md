# TC-REQUIREMENTS-048: Shared link

- **REQ:** REQ-REQUIREMENTS-015@2db0d911
- **Priority:** high
- **Result:** passed
- **Run:** qa/evidence/2026-11-26T02-30-19
- **Checked:** dbe7f08a

**Preconditions:**
- `REQ-AUTH-001` has two scenarios, a change, a bead, a case and a test file, and a sign-off by `ba`

**Steps:**
1. Open `/requirements/matrix?project=a&req=REQ-AUTH-001`

**Expected:**
- The sticky details panel of `REQ-AUTH-001` shows a top breadcrumb, semantic status and sign-off badges, scenarios with Given/When/Then cues, traceability (milestones, assignees, sign-off), changes and beads as links, test cases with semantic result badges linking to `/tests/a/<tc-id>`, and test files
