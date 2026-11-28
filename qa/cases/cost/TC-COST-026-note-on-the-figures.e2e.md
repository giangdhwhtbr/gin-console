# TC-COST-026: Note on the figures

- **REQ:** REQ-COST-008@e046f58c
- **Priority:** low
- **Result:** passed
- **Run:** qa/evidence/2026-11-28T11-56-59
- **Checked:** c7980db4

**Preconditions:**
- Project `example` has epic `ex-e12` with a cost that has sessions

**Steps:**
1. Open `/beads/example/ex-e12?tab=cost`
2. Hover the figure "Main session"
3. Move the pointer away and focus the figure "Reopened" with the Tab key

**Expected:**
- Hovering shows "Sessions bound on this machine only"
- Focusing a figure shows the same note
