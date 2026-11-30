# TC-UI-430: Title before labels

- **REQ:** REQ-UI-044@72ab5a81
- **Priority:** medium
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T00-58-37
- **Checked:** 3e5fe870

**Preconditions:**
- The browser window is 1440px wide
- Project `alpha` has epic `e-1` with 9 tracks, of which 3 are closed, and the labels `area:backend`, `domain:auth` and `security`

**Steps:**
1. Open `/beads?project=alpha&milestone=all&closed=1`

**Expected:**
- The title of `e-1` is on the first line of its row and takes at least half of the Title column
- The strand, "3/9" and the labels are on a second line under the id
