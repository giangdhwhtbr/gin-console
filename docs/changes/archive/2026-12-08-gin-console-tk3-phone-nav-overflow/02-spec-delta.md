# Spec Delta: Phone nav overflow

## ADDED

## MODIFIED

### REQ-UI-055: Main navigation
<!-- base: e9a2cf05d9b05a086c1ff363a1c7fe2a6063e85f87bc3de6356b3a253c1bc3c1 -->
The frontend SHALL show one navigation landmark labelled "Main" on every page, providing access to Overview, Beads, My work, Milestones, Requirements, Tests and Reports, in that order, Overview going to `/` and the others to `/beads`, `/my-tasks`, `/milestones`, `/requirements`, `/tests` and `/reports` with `?project=<current project>` (REQ-UI-124). From 768px, all seven links SHALL appear directly in the "Main" navigation. Below 768px, the "Main" navigation SHALL show Overview, Beads, My work and Milestones directly in the bar and SHALL fold Requirements, Tests and Reports into a "More" menu opened from a "More" button at the end of the bar, showing their full labels when opened.

#### Scenario: Seven links on tablet and desktop
- GIVEN a window 1280px wide and the current project is `a`
- WHEN the page loads
- THEN the "Main" navigation holds the links Overview, Beads, My work, Milestones, Requirements, Tests and Reports directly, one each, going to `/`, `/beads?project=a`, `/my-tasks?project=a`, `/milestones?project=a`, `/requirements?project=a`, `/tests?project=a` and `/reports?project=a`

#### Scenario: Four primary links and More menu on a phone
- GIVEN a window 390px wide and the current project is `a`
- WHEN the page loads and the user opens "More"
- THEN the bottom bar shows Overview, Beads, My work, Milestones and a "More" button with no label cut off or overlapping, and opening "More" shows Requirements (`/requirements?project=a`), Tests (`/tests?project=a`) and Reports (`/reports?project=a`) with their full labels

#### Scenario: Short label on the icon rail
- GIVEN the icon rail (820px wide, or 1280px with the sidebar collapsed)
- WHEN any page is shown
- THEN the Requirements link shows "REQs", has the accessible name "REQs (Requirements)", and no label is cut off or overlaps another

### REQ-UI-056: Responsive navigation
<!-- base: a7e56f2d85a98e7bcdb06499729fb1fc419971ea7c0f127400c32dfa111dba5b -->
The "Main" navigation SHALL be a compact single-line tab bar fixed to the bottom of the screen holding the four primary links and the "More" control with an icon and label per slot while the window is narrower than 768px (paired with a compact 48px top header), an icon rail with a label under each icon from 768px up to 1023px, and from 1024px a sidebar with an icon and a label per link, or the icon rail while the sidebar is collapsed (REQ-UI-094), and SHALL be the same element in every case. Below 768px, activating "More" SHALL open a popover menu anchored above the button without causing horizontal page scroll, and choosing a link, pressing Escape, or tapping outside SHALL close it.

#### Scenario: Phone
- GIVEN a window 390px wide
- WHEN any page is shown
- THEN the top header is compact (48px), the navigation is a compact single-line bar at the bottom of the screen with five slots, and the page content is not hidden behind it

#### Scenario: Dismiss More menu
- GIVEN a window 390px wide with the "More" menu open
- WHEN the user presses Escape or taps outside the menu
- THEN the "More" menu closes without changing the page

#### Scenario: Tablet
- GIVEN a window 820px wide
- WHEN any page is shown
- THEN the navigation is a narrow column at the left with the label under each icon

#### Scenario: Laptop
- GIVEN a window 1280px wide and the sidebar expanded
- WHEN any page is shown
- THEN the navigation is a sidebar at the left with the label beside each icon

#### Scenario: Laptop, collapsed
- GIVEN a window 1280px wide and the sidebar collapsed
- WHEN any page is shown
- THEN the navigation is a narrow column at the left with the label under each icon

### REQ-UI-057: Current destination
<!-- base: f37002ddd405a9deb65d2e04fe596421969a001a032df5adf19224e805ce67b2 -->
The "Main" navigation SHALL mark the link of the page being shown with `aria-current="page"` and a visible highlight: Overview on `/`, Beads on `/beads`, My work on `/my-tasks`, Milestones on `/milestones` and `/milestones/<project>/<id>`, Requirements on every path under `/requirements`, Tests on `/tests` and `/tests/...`, Reports on `/reports`. On a bead page it SHALL mark the link of the page the user opened the bead from in this browser tab (REQ-UI-073: Overview, My work, Milestones, Requirements or Reports), and Beads when the bead was opened from the Beads page, another bead page, or by its address. Below 768px, WHILE the current destination is one of the links folded into "More" (Requirements, Tests, Reports, or a bead opened from Requirements or Reports), the "More" button SHALL show a visible active highlight and the matching link inside the opened "More" menu SHALL carry `aria-current="page"`. It SHALL mark no link on the page of REQ-UI-125 and SHALL mark no other link.

#### Scenario: Bead page by address
- GIVEN the URL `/beads/alpha/a-1` opened in a new tab
- WHEN the page loads
- THEN only the Beads link has `aria-current="page"`

#### Scenario: Bead page from My work
- GIVEN the user opened `a-1` from the My work page
- WHEN the bead page is shown
- THEN only the My work link has `aria-current="page"`

#### Scenario: Milestone page
- GIVEN the URL `/milestones/alpha/m-1`
- WHEN the page loads
- THEN only the Milestones link has `aria-current="page"`

#### Scenario: Reports page on phone
- GIVEN a window 390px wide and the URL `/reports?project=alpha`
- WHEN the page loads and the user opens "More"
- THEN the "More" button shows the active highlight, none of the four primary links has `aria-current="page"`, and inside the opened menu only the Reports link has `aria-current="page"`

#### Scenario: Address of a retired page
- GIVEN the URL `/sessions/alpha/s-1`
- WHEN the page loads
- THEN the page of REQ-UI-125 is shown and no link has `aria-current="page"` and the "More" button is not highlighted

#### Scenario: Change page via More menu
- GIVEN the My work page is shown in a window 390px wide
- WHEN the user opens "More" and clicks "Reports"
- THEN the menu closes, the Reports page opens, and the "More" button shows the active highlight

#### Scenario: Bead page from Overview
- GIVEN the user opened `a-1` from the Overview page
- WHEN the bead page is shown
- THEN only the Overview link has `aria-current="page"`

#### Scenario: Bead page from Requirements on phone
- GIVEN a window 390px wide and the user opened `a-1` from the Matrix section
- WHEN the bead page is shown
- THEN the "More" button shows the active highlight and inside the opened menu only the Requirements link has `aria-current="page"`

## REMOVED

## RETIRED
