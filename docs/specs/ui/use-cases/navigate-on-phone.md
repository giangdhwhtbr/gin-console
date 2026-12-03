# Navigate on phone

Actor: Console user
Trigger: The user opens a page on a phone screen (<768px) and taps a destination in the bottom navigation bar.
Requirements: REQ-UI-055, REQ-UI-056, REQ-UI-057, REQ-UI-062

## Goal
Reach any top-level destination of the console on a phone screen using compact top and bottom bars without crowding or label wrapping.

## Preconditions
- The user is signed in and viewing any page of the console at a viewport narrower than `768px`.

## Main flow
1. The user views the compact bottom navigation bar showing Overview, Beads, My work, Milestones, and More.
2. The user taps More to reach a folded destination (Requirements, Tests, or Reports).
3. The console opens a popover menu anchored above the More button listing Requirements, Tests, and Reports with their full labels and current project query.
4. The user taps a destination in the menu.
5. The console closes the menu, navigates to the destination without a full reload, highlights the More button as active, and marks the destination link with `aria-current="page"` when the menu is reopened.

## Alternative flows
### 2a. User taps a primary destination
1. The user taps Overview, Beads, My work, or Milestones directly in the bottom bar.
2. The console navigates to that destination without a full reload and marks that link with `aria-current="page"`.
3. Use case ends.

### 4a. User dismisses the More menu without navigating
1. The user presses Escape or taps outside the popover menu.
2. The console closes the menu and stays on the current page.
3. Use case ends.

## Business rules
- Primary vs. folded destinations and project query propagation follow REQ-UI-055 and REQ-UI-124.
- Responsive bar layout and dismissal follow REQ-UI-056.
- Active highlight and `aria-current="page"` follow REQ-UI-057.
- Minimum 44px touch targets and reduced motion follow REQ-UI-062.

## Postconditions
- The user is on the chosen destination (or remains on the previous page if the menu was dismissed), with the bottom bar accurately reflecting the active destination.
