# TC-UI-060: Plain text

- **REQ:** REQ-UI-044@72ab5a81
- **Priority:** high
- **Result:** passed
- **Run:** qa/evidence/2026-11-30T00-54-09
- **Checked:** a11e7a2b

**Preconditions:**
- Project `alpha` has a bead titled `<script>x</script>`

**Steps:**
1. Open `/beads?project=alpha&milestone=all`

**Expected:**
- The title appears as text
- No `script` element exists in the list
