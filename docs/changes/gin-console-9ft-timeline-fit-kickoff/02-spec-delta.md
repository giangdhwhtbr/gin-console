# Spec Delta: Timeline fit kickoff

<!-- One block per requirement: "### REQ-<CAP>-<NNN>: <title>", one SHALL/MUST statement,
     and at least one "#### Scenario:" with "- GIVEN", "- WHEN", "- THEN" bullets.
     Get new IDs from `gin specs next-id <cap>`.
     MODIFIED and REMOVED blocks put an HTML comment "base: <hash>" on the line after the heading,
     the living block hash from `gin specs hash <REQ-ID>`; REMOVED blocks add "Reason: <why>".
     A RETIRED block is the heading and "Reason: <why>": an id that never reached a living spec and was dropped; it stays taken.
     A requirement taken from a confirmed input adds "Source:" after its statement, with backticked paths
     relative to the living spec.md, such as `assets/<YYYY-MM-DD>/mockup/index.html#<screen-id>`.
     Preferred sentence patterns (EARS): "WHEN <trigger>, the <system> SHALL <response>",
     "WHILE <state>, ...", "IF <unwanted condition>, THEN ...", "WHERE <feature>, ...".
     A requirement may add, right under its heading, `Type: functional | non-functional | business-rule`
     (default functional). A non-functional one adds `Category:` (performance, security, reliability,
     usability, compatibility, maintainability, portability, constraint) and either a scenario or `Measure:`
     with a measurable target; it needs no activity diagram. A business rule keeps a scenario; use cases
     cite it on `Requirements:`. -->

## ADDED

## MODIFIED

### REQ-MILESTONE-UI-036: Timeline axis and zoom
<!-- base: 08976195033016758d14006ddb742cea6763c1cd1b3ef0d4acae82aeff9604d9 -->
The Timeline SHALL draw a calendar axis, one equal step per day, that spans from the earliest day of the shown bars to the latest of their last days, the forecast `finish` and the `deadline`, with today included. It SHALL offer the zoom buttons Weeks, Months and Quarters, marked with `aria-pressed`, kept in the URL as `zoom=weeks|months|quarters` with Months when `zoom` is missing or another value, where a day is 24px, 6px and 2px wide, or wider when the axis would otherwise be narrower than its frame beside the labels, so that the axis always fills that width; and the axis header SHALL label each Monday ("16 Nov"), each month ("Nov 2026" in January and on the first month shown, else "Dec"), or each quarter ("Q1 2027"). In Weeks, Saturdays and Sundays SHALL be shaded. The axis SHALL show a line for today with the chip "Today" and, when `deadline` is set, a line with the chip "Deadline". The labels SHALL stay in a column on the left while the axis scrolls sideways inside its frame, by scroll or by dragging, and the page SHALL NOT scroll sideways at 390px. WHEN the Timeline opens or the zoom changes, it SHALL scroll so that the kick-off day of the active milestone (its `kickoff`, else its `start`; the earliest one when several milestones are active) is at the left edge of the axis, or, WHEN no milestone is active, so that today is in view near the left edge.

#### Scenario: Zoom
- GIVEN the Timeline of `example` on Months
- WHEN the user presses Quarters
- THEN the URL has `zoom=quarters`, Quarters has `aria-pressed="true"`, a day is at least 2px wide and the header reads "Q4 2026", "Q1 2027" and so on

#### Scenario: Weeks across a year end
- GIVEN a Timeline whose axis runs from 2026-12-21 to 2027-01-15 on Weeks
- WHEN it is shown
- THEN the header reads "21 Dec", "28 Dec", "4 Jan" and "11 Jan", and the weekends are shaded

#### Scenario: A short project fills the frame
- GIVEN a Timeline whose axis spans 120 days and a frame 800px wide beside the labels
- WHEN it is shown on Quarters, then on Months
- THEN on both a day is 800/120px wide, the axis ends at the right edge of the frame, and there is nothing to scroll

#### Scenario: A long project keeps the zoom's day width
- GIVEN a Timeline whose axis spans 400 days and a frame 800px wide beside the labels
- WHEN it is shown on Months
- THEN a day is 6px wide and the axis scrolls sideways

#### Scenario: Opens at the active milestone's kick-off
- GIVEN today 2026-12-01 and active milestone `ex-m2` with `kickoff` 2026-11-16
- WHEN the Timeline is shown, and again when the zoom changes
- THEN 16 Nov is at the left edge of the axis, and the line with "Today" stands at 1 Dec

#### Scenario: Today and deadline without an active milestone
- GIVEN today 2026-11-26, no active milestone, and a forecast with `deadline` 2026-12-11
- WHEN the Timeline is shown
- THEN a line with "Today" stands at 26 Nov and a line with "Deadline" at 11 Dec, and the view is scrolled so that 26 Nov is near the left edge

#### Scenario: Phone
- GIVEN a window 390px wide
- WHEN the Timeline of `example` is shown
- THEN the labels stay visible, the axis scrolls inside its frame, and the page has no horizontal scroll

## REMOVED

## RETIRED
