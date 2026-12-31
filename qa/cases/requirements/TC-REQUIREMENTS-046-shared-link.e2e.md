# TC-REQUIREMENTS-046: Shared link

- **REQ:** REQ-REQUIREMENTS-014@3bdb2753
- **Priority:** high
- **Result:** passed
- **Run:** qa/evidence/2026-11-26T02-30-19
- **Checked:** 1135d13d

**Preconditions:**
- Untested and covered requirements of capabilities `ui` and `server`, with `ui` requirement linked to milestone `m-1` and assignee `alice`

**Steps:**
1. Open `/requirements/matrix?project=a&status=untested&capability=ui&milestone=m-1&assignee=alice`

**Expected:**
- Only matching untested requirements of `ui` linked to `m-1` and `alice` are listed
- The filters show Untested, `ui`, `m-1`, and `alice`
