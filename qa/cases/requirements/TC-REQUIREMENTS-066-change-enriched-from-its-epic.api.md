# TC-REQUIREMENTS-066: Change enriched from its epic

- **REQ:** REQ-REQUIREMENTS-020@153beed4
- **Priority:** high

**Preconditions:**
- Project `alpha` has open change `e-1-checkout` whose proposal sets `Epic: e-1` under milestone `m-1` "Release 1" with assignee `alice` in `.beads/issues.jsonl`

**Steps:**
1. Send `GET /api/requirements/changes?project=alpha`
2. Send `GET /api/requirements/changes/alpha/e-1-checkout`

**Expected:**
- Both responses include `milestone: {id: "m-1", title: "Release 1"}` and `assignee: "alice"`
- The change list sets `snapshot_unavailable: false`
