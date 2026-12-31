# TC-REQUIREMENTS-056: Show a mockup

- **REQ:** REQ-REQUIREMENTS-018@e557695f
- **Priority:** high
- **Result:** passed
- **Run:** qa/evidence/2026-11-26T02-30-19
- **Checked:** 7c14e2ba

**Preconditions:**
- A confirmed folder `ui` `2026-11-22` holds `mockup/index.html`, confirmed by `ba`, used by `REQ-UI-129`

**Steps:**
1. Open `/requirements/mockups?project=a`
2. Choose the folder

**Expected:**
- The folder is highlighted in the capability selector list with its date, confirmation date, person, and requirement count
- The split preview panel shows the header, `REQ-UI-129` link, description, control for `mockup/index.html`, link "Open in a new tab", and the mockup in the isolated frame
- The URL holds `mockup=ui/2026-11-22`
