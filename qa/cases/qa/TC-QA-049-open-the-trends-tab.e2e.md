# TC-QA-049: Open the Trends tab

- **REQ:** REQ-QA-018@940edf56
- **Priority:** medium

**Preconditions:**
- Project `alpha` with the trends of REQ-QA-015 to REQ-QA-017 and REQ-QA-022: summary KPIs, daily run volume, a `ui` line, flaky `TC-UI-001`, a median of 6300 seconds and `TC-BEADS-001` failing with bug `gin-console-3kd`

**Steps:**
1. Open `/tests?project=alpha&tab=trends`

**Expected:**
- 30 days is selected
- The 5 headline KPI cards render with plain-English descriptions
- The pass-rate chart shows the `ui` line with its legend, and the daily run-volume bar chart renders
- `TC-UI-001` is among the flaky cases and links to `/tests/alpha/TC-UI-001`
- The median reads "1 h 45 min"
- `TC-BEADS-001` links to `/beads/alpha/gin-console-3kd`
