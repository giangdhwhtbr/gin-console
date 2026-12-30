# TC-UI-435: Back to Tests with filters

- **REQ:** REQ-UI-073@c9c7609c
- **Priority:** medium

**Preconditions:**
- Project `alpha` has case `TC-UI-001` linked to bead `a-1` matching `milestone=m1&assignee=alice`

**Steps:**
1. Open `/tests?project=alpha&milestone=m1&assignee=alice`
2. Open `TC-UI-001`
3. From `TC-UI-001`, open linked bead `a-1`
4. Use the first breadcrumb link

**Expected:**
- Both `TC-UI-001` and `a-1` remember `/tests?project=alpha&milestone=m1&assignee=alice` as their first breadcrumb link
- Activating the first breadcrumb link returns to `/tests?project=alpha&milestone=m1&assignee=alice`
