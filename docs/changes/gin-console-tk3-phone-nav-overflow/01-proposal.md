# Phone nav overflow

Epic: gin-console-tk3
Kind: capability
Points: 2 (3 modified REQs in ui, 3 stories, frontend-only phone navigation slimming and More popover; same size as gin-console-9ft = 2)
Date: 2026-12-03

## Why
On phone screens (`<768px`), the top header (`56px`) and bottom navigation bar (`64px+`) take too much vertical space, and squeezing all seven main navigation links into one bottom row causes narrow columns and label wrapping that make the bottom bar even thicker. Re-organizing phone navigation to show the four highest-value destinations directly and folding the remaining three into a `More` (`…`) menu frees vertical space and eliminates crowding while keeping tablet and desktop navigation unchanged.

## What Changes
- On screens narrower than `768px`, the bottom "Main" navigation bar shows five equal single-line slots: **Overview**, **Beads**, **My work**, **Milestones**, and a **More** (`…`) button, slimmed to a compact height (`min-h-[52px]`, preserving ≥44px touch targets per `REQ-UI-062`).
- Tapping **More** opens an anchored popover above the button listing **Requirements**, **Tests**, and **Reports** with their full labels, icons, and `?project=<current project>` links, closing on navigation, `Escape`, or outside tap.
- When the current destination is one of the folded pages (Requirements, Tests, Reports, or a bead opened from Requirements or Reports), the **More** button shows the active highlight and the active link inside the opened popover carries `aria-current="page"`.
- On screens narrower than `768px`, the top header bar is slimmed from `56px` (`h-14`) to `48px` (`h-12`), keeping Brand, Project switcher, Refresh, Theme, and Sign out/Log out in place.
- From `768px` upward (tablet icon rail and desktop collapsible sidebar), navigation remains unchanged with all seven links shown directly.

## User Stories

### US-1: Slim phone navigation bars
As a phone user, I want compact top and bottom navigation bars with single-line labels and no crowding, so that more of the screen is available for project content.
REQ: REQ-UI-055, REQ-UI-056

Acceptance criteria:
- Below `768px`, the top header is `48px` tall (`h-12`) and keeps the brand mark, project switcher, refresh, theme, and sign-out/log-out controls usable with ≥44px touch targets.
- Below `768px`, the bottom "Main" navigation bar displays exactly five single-line slots (Overview, Beads, My work, Milestones, More) at a compact height (`~52px`, ≥44px touch targets) with no label wrapping or horizontal overflow.
- Page content maintains bottom clearance so it is never hidden behind the fixed bottom bar.

### US-2: Navigate to folded destinations via More
As a phone user, I want to open Requirements, Tests, and Reports from a `More` (`…`) menu in the bottom bar, so that secondary destinations stay reachable without cluttering the bar.
REQ: REQ-UI-055, REQ-UI-056, REQ-UI-057

Acceptance criteria:
- Tapping `More` opens a popover anchored above the button containing links to Requirements, Tests, and Reports with their full labels and `?project=<current project>`.
- Selecting a link navigates without a full reload and closes the popover; pressing `Escape` or tapping outside closes the popover without navigating.
- While viewing Requirements, Tests, Reports, or a bead opened from Requirements or Reports, the `More` button displays the active highlight and the matching link inside the opened popover has `aria-current="page"`.

### US-3: Preserve tablet and desktop navigation
As a tablet or desktop user, I want the icon rail and collapsible sidebar to remain unchanged, so that my workflow is unaffected.
REQ: REQ-UI-055, REQ-UI-056, REQ-UI-057

Acceptance criteria:
- At `768px–1023px` (icon rail) and `1024px+` (collapsible sidebar), all seven links (Overview, Beads, My work, Milestones, Requirements, Tests, Reports) appear directly in the "Main" navigation in their existing order, with `"REQs"` on the icon rail and no `More` button shown.

## Capabilities Affected
- `ui` (`docs/specs/ui/spec.md`): `MODIFIED` `REQ-UI-055`, `REQ-UI-056`, `REQ-UI-057`
  - Diagram: `docs/specs/ui/diagrams/phone-nav-overflow-activity.md`
  - Use case: `docs/specs/ui/use-cases/navigate-on-phone.md`

## Non-goals
- Changing tablet (`768px–1023px`) or desktop (`1024px+`) navigation structure, order, or styling.
- Folding top-header actions (Refresh, Theme, Sign out, Project switcher) into the `More` menu.
- Making the pinned phone navigation items user-configurable.
- Changing in-page sub-navigation bars (e.g., Report sections, Requirement sections, bead/epic tabs).

## Success Criteria
- At `390px` viewport, top header is `48px` tall, bottom bar shows 5 non-wrapping slots (Overview, Beads, My work, Milestones, More) at `~52px` height with ≥44px touch targets, and no horizontal page scroll occurs.
- All folded destinations (Requirements, Tests, Reports) are reachable from `More` with correct `?project=` query and active highlighting.
- At `820px` and `1280px`, navigation matches existing behavior with all 7 links directly visible.
- `pnpm -C frontend typecheck`, `pnpm -C frontend lint`, `pnpm -C frontend test --run`, and `pnpm -C frontend build` pass.
