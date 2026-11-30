# TC-UI-428: Long column

- **REQ:** REQ-UI-031@63b6c89d
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T00-58-37
- **Checked:** f9f2e14a

**Preconditions:**
- The browser window is 1280px wide and 800px high
- Project `alpha` has 49 ready beads, 5 in progress and 17 blocked, and no deferred or closed bead

**Steps:**
1. Open `/beads?project=alpha&milestone=all&view=board`

**Expected:**
- Backlog and Done are narrow (128px) and Ready, In Progress and Blocked are on the first line
- No column is taller than the window
- The Ready column scrolls its cards inside itself
- The page does not scroll
