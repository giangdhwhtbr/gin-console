# TC-UI-366: Escape clears the selection

- **REQ:** REQ-UI-147@50bac9c0
- **Priority:** high
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T00-55-58
- **Checked:** da16d4d8

**Preconditions:**
- `t-1` is selected on the Board at 1280px wide
- The card of `t-1` has focus

**Steps:**
1. Press `Esc`

**Expected:**
- The URL has no `select`
- `complementary "Bead details"` is gone
- The card of `t-1` has focus
