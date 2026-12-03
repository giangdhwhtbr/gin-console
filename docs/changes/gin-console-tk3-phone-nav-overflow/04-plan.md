# Plan: Phone nav overflow

- **Goal**: Slim the phone (`<768px`) top header (`48px`) and bottom "Main" navigation bar (`~52px`, 5 single-line slots: Overview, Beads, My work, Milestones, More) and fold Requirements, Tests, and Reports into an anchored `More` popover menu while keeping tablet (`768px–1023px`) and desktop (`1024px+`) navigation unchanged.
- **Architecture**: Single-component frontend change in `frontend/src/app/Layout.tsx` (with unit/component tests in `frontend/src/app/Layout.test.tsx`). No backend, API, or routing changes.
- **Tech Stack**: React 19, TypeScript, Tailwind CSS 4, `@base-ui/react/popover` (`^1.9.0`), `lucide-react` (`^1.55.0`), Vitest + Testing Library.
- **Global Constraints**:
  - Read-only console; no backend or routing changes.
  - Preserve ≥44px touch targets on phone controls (`REQ-UI-062`).
  - Keep `"Main"` navigation as the single `<nav aria-label="Main">` element across all breakpoints (`REQ-UI-056`).
  - Do not change tablet (`768px–1023px`) or desktop (`1024px+`) navigation structure, order, nested Requirements/Reports section lists, or `"REQs"` icon-rail label.
  - Do not fold top-header actions (Refresh, Theme, Sign out, Project switcher) into the `More` menu.
  - Comply with `frontend/src/app/style-guard.test.ts` (allowed type scale, no banned utility classes).

## Objective
On phone viewports (`<768px`), reduce top header height from `56px` (`h-14`) to `48px` (`h-12`), reduce bottom navigation bar height to `min-h-[52px]` with five non-wrapping slots (Overview, Beads, My work, Milestones, More), and provide an anchored `More` popover listing Requirements, Tests, and Reports with full labels, `?project=<current project>` links, active highlighting, and dismissal on navigation, `Escape`, or outside tap — while keeping tablet and desktop navigation identical.

## Route Rubric
- Choose the weakest model that can do the work.
- Raise the model for broad context or design judgement.
- Raise the effort for intrinsic difficulty: intricate logic, many edge cases, or long chains of steps.

| Kind of work | Model |
|---|---|
| Mechanical edits, documentation, boilerplate | weakest (`haiku`) |
| Bounded implementation with a clear spec | middle (`sonnet`) |
| Cross-module change, security, migration, concurrency | strongest (`opus`) |

Unclear requirements never raise the model.

## Requirement Analysis
- **Problem statement**: Below `768px`, the `56px` header and `64px+` 7-column bottom nav bar consume excessive vertical space and cause narrow columns and label wrapping.
- **Success criteria**:
  - At `390px` viewport, top header is `48px` (`h-12`), bottom bar shows 5 non-wrapping slots (Overview, Beads, My work, Milestones, More) at `min-h-[52px]` with ≥44px touch targets, and `<main>` bottom clearance prevents content from being hidden behind the fixed bar.
  - Opening `More` shows Requirements, Tests, and Reports with full labels and `?project=<current project>`; selecting a link navigates without full reload and closes the popover; `Escape` or outside tap closes it without navigating.
  - When on Requirements, Tests, Reports, or a bead opened from Requirements or Reports, the `More` button shows the active highlight (`data-active="true"`) and the matching popover link carries `aria-current="page"`. On retired/404 pages, neither any link nor `More` is active.
  - At `820px` and `1280px`, all 7 links remain rendered directly in `<nav aria-label="Main">` in their existing order with `"REQs"` on the icon rail and no `More` button visible.
  - `pnpm -C frontend typecheck`, `pnpm -C frontend lint`, `pnpm -C frontend test --run`, and `pnpm -C frontend build` pass.
- **Constraints**:
  - Must use `@base-ui/react/popover` (already installed and used in `ProjectSwitcher.tsx`, `Legend.tsx`, `FilterChip.tsx`, `MoreFilters.tsx`).
  - Must pass `style-guard.test.ts` (`text-xs`, `min-h-[52px]`, `pb-[calc(4.25rem+env(safe-area-inset-bottom))]`, `leading-none` are all permitted).
- **Non-goals**:
  - Changing tablet (`768px–1023px`) or desktop (`1024px+`) navigation structure, order, or styling.
  - Folding top-header actions into `More`.
  - User-configurable pinned phone nav items.
  - Changing in-page sub-navigation bars.

## Approach Options
### Option 1: Single `<nav>` with responsive `hidden md:flex` on overflow links + `@base-ui/react/popover` `More` trigger (`md:hidden`)
- **Summary**: Keep all 7 links rendered in order inside `<nav aria-label="Main">`, hiding the 3 overflow links below `md:` via `hidden md:flex`, and render a `md:hidden` `More` button using `@base-ui/react/popover` at the end of `<nav>` whose popup lists the 3 overflow links.
- **Pros**: Preserves the single `<nav aria-label="Main">` element (`REQ-UI-056`), leaves tablet/desktop rendering and nested Requirements/Reports section lists completely untouched, requires no JS viewport media-query listeners (no hydration/resize flicker), and reuses existing `@base-ui/react/popover` conventions.
- **Cons**: Overflow links exist in the DOM inside `<nav>` (hidden with CSS `display: none` below `md:`) and also inside the popover portal when opened.

### Option 2: JS `matchMedia("(min-width: 768px)")` conditional rendering
- **Summary**: Conditionally render either 4 links + `More` or all 7 links based on a JS media-query hook.
- **Pros**: Only one set of overflow `<Link>` elements in the DOM at a time.
- **Cons**: Introduces viewport listener state, complicates jsdom testing (requires mocking `matchMedia` across existing tests), and risks layout shift if viewport crosses `768px`.

### Recommended Approach
- **Selected option**: Option 1
- **Rationale**: Matches `03-design.md`, satisfies the single-element rule in `REQ-UI-056`, keeps tablet/desktop code paths and existing `Layout.test.tsx` assertions intact, and uses pure CSS responsive visibility plus Base UI's accessible Popover.

## Scope
- **In scope**:
  - `frontend/src/app/Layout.tsx`: `NAV` overflow metadata, `h-12` phone header, compact `min-h-[52px]` bottom nav slot styling, `<main>` bottom padding adjustment, `@base-ui/react/popover` `More` trigger and popover menu with active state and close-on-route-change behavior.
  - `frontend/src/app/Layout.test.tsx`: update existing `min-h-16` assertion in `REQ-UI-062` test and add comprehensive tests for `REQ-UI-055`, `REQ-UI-056`, and `REQ-UI-057` phone overflow scenarios.
- **Out of scope**:
  - Backend files, routing (`router.tsx`), other components, or tablet/desktop navigation changes.

## Execution Strategy

```yaml
execution_strategy:
  mode: direct
  workers:
    mode: sequential
  rationale: Single bounded frontend track touching Layout.tsx and Layout.test.tsx; no parallelizable independent tracks exist.
```

## Tasks
### Track 1: Compact phone chrome and More overflow popover in Layout
- **Dependencies**: none
- **Requirements**: REQ-UI-055, REQ-UI-056, REQ-UI-057
- **Files**:
  - Modify `frontend/src/app/Layout.tsx:1-265` (add `overflow` metadata on `NAV`, slim mobile `<header>` to `h-12`, slim mobile `LINK` slots to `min-h-[52px]`, adjust `<main>` bottom padding, add `@base-ui/react/popover` `More` button and menu)
  - Test `frontend/src/app/Layout.test.tsx:1-450` (update `REQ-UI-062` touch-target test for `min-h-[52px]` and add phone overflow, dismissal, active-state, and navigation tests)
- **Provider role**: `frontend`
- **Model:** `sonnet`
- **Why:** bounded implementation in one module (`Layout.tsx` + `Layout.test.tsx`) with a clear spec, design doc, and existing `@base-ui/react/popover` patterns in the codebase.
- **Acceptance criteria**:
  - All scenarios in `REQ-UI-055`, `REQ-UI-056`, and `REQ-UI-057` pass in `frontend/src/app/Layout.test.tsx`.
  - `pnpm -C frontend typecheck`, `pnpm -C frontend lint`, `pnpm -C frontend test --run`, and `pnpm -C frontend build` all exit 0.
  - Code review approved with no unresolved findings.
- **Estimated complexity**: low
- **Decisions**:
  - **Overflow metadata**: Add `overflow: boolean` to each entry of `NAV` (`false` for `Overview`, `Beads`, `My work`, `Milestones`; `true` for `Requirements`, `Tests`, `Reports`) and derive `const OVERFLOW_NAV = NAV.filter((item) => item.overflow)`.
  - **Responsive link visibility**: Keep all 7 items rendered in order inside `<nav aria-label="Main">`. Apply `overflow ? "hidden md:flex" : "flex"` (remove hardcoded `flex` from `LINK` base string or override via `cn` cleanly so overflow links have `hidden md:flex` with no conflicting `flex` class). Keep nested `<ul aria-label="Requirement sections">` and `<ul aria-label="Report sections">` and `"REQs"` icon-rail label unchanged.
  - **Compact phone header**: Change `<header>` (`Layout.tsx:115`) from `h-14` to `h-12`. Leave `ICON_BUTTON` (`size-11`, `44px`) unchanged.
  - **Compact phone bottom bar & `<main>` clearance**: Update `LINK` mobile classes from `min-h-16 ... gap-1 text-xs` to `min-h-[52px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 py-1 text-xs leading-none whitespace-nowrap font-medium text-muted-foreground` (preserving `md:min-h-14 md:flex-none md:rounded-lg md:hover:bg-muted md:aria-[current=page]:bg-muted md:aria-[current=page]:shadow-[inset_3px_0_0_var(--identity)]` and `LINK_WIDE` unchanged). Update `<main>` (`Layout.tsx:259`) from `pb-[calc(5rem+env(safe-area-inset-bottom))]` to `pb-[calc(4.25rem+env(safe-area-inset-bottom))]`.
  - **Active indicator styling on `More` trigger**: Compute `const moreActive = OVERFLOW_NAV.some((item) => item.current(place))`. Apply `data-active={moreActive ? "true" : undefined}` on `Popover.Trigger` and share the active styles (`data-[active=true]:font-semibold data-[active=true]:text-foreground data-[active=true]:shadow-[inset_0_2px_0_0_var(--identity)] data-[active=true]:[&_svg]:text-identity`) alongside `flex md:hidden` and the mobile `LINK` classes.
  - **Popover open state & route-change dismissal**: Track `const [moreOpenPath, setMoreOpenPath] = useState<string | null>(null)` with `const moreOpen = moreOpenPath === pathname` and `const setMoreOpen = (open: boolean) => setMoreOpenPath(open ? pathname : null)`. This automatically closes the popover on any `pathname` change without needing a `useEffect`, and `onClick={() => setMoreOpen(false)}` on each popover `<Link>` also handles clicking the already-current destination.
  - **Popover structure**: Use `@base-ui/react/popover` (`Popover.Root`, `Popover.Trigger`, `Popover.Portal`, `Popover.Positioner`, `Popover.Popup`) matching `ProjectSwitcher.tsx`:
    - `Popover.Trigger`: renders `<Ellipsis className="size-4 shrink-0" aria-hidden="true" />` (`Ellipsis` from `lucide-react`) + `<span>More</span>`.
    - `Popover.Positioner`: `side="top" align="end" sideOffset={8} collisionPadding={8} className="z-30"`.
    - `Popover.Popup`: `className="min-w-48 rounded-lg border bg-popover p-1 shadow-md"` containing a vertical list of `<Link>` items for `OVERFLOW_NAV`, each with `to={to(project)}`, `aria-current={current(place) ? "page" : undefined}`, `onClick={() => setMoreOpen(false)}`, full `label` (`Requirements`, `Tests`, `Reports`), icon (`size-4 shrink-0`), `min-h-11` (`44px`), and active highlight classes (`aria-[current=page]:bg-muted aria-[current=page]:font-semibold aria-[current=page]:text-foreground aria-[current=page]:[&_svg]:text-identity`).
  - **Existing `REQ-UI-062` test update**: Update `Layout.test.tsx:211-216` so it verifies `min-h-[52px]` (≥44px) on the nav links and the `More` trigger button instead of the old `min-h-16`.
- **Interfaces**:
  - Imports added to `frontend/src/app/Layout.tsx`:
    - `import { Popover } from "@base-ui/react/popover";`
    - `Ellipsis` added to `lucide-react` import.
  - `NAV` entry shape in `frontend/src/app/Layout.tsx`:
    ```ts
    {
      to: (project: string) => string;
      label: string;
      short: string | null;
      icon: LucideIcon;
      current: (place: Place) => boolean;
      overflow: boolean;
    }
    ```
  - `More` trigger button attributes: `type="button"`, accessible name `"More"`, `data-active="true"` when `moreActive` is true (omitted otherwise), `aria-expanded` managed by `Popover.Trigger`.
- **Tests** (in `frontend/src/app/Layout.test.tsx`, each carrying its REQ-IDs in the test name or comment):
  - `phone bottom bar shows four primary links and More button, hiding overflow links below md (REQ-UI-055 REQ-UI-056)`: verifies Overview, Beads, My work, Milestones have `flex` (not `hidden`), Requirements/Tests/Reports have `hidden` and `md:flex`, and the `More` button is inside `<nav aria-label="Main">` with `md:hidden` and `min-h-[52px]`.
  - `opening More shows Requirements, Tests and Reports with full labels and current project query (REQ-UI-055 REQ-UI-056)`: clicks `More` on `/?project=alpha`, asserts the popover renders links `Requirements` (`/requirements?project=alpha`), `Tests` (`/tests?project=alpha`), and `Reports` (`/reports?project=alpha`) with `min-h-11` touch height.
  - `phone header is compact 48px and main content keeps bottom clearance (REQ-UI-056)`: asserts mobile `<header>` has `h-12`, `<nav>` primary links and `More` button have `min-h-[52px]` and `whitespace-nowrap`, and `<main>` has `pb-[calc(4.25rem+env(safe-area-inset-bottom))]`.
  - `dismissing More with Escape or outside click closes it without navigating (REQ-UI-056)`: opens `More` on `/my-tasks?project=alpha`, presses `Escape` and asserts popup closes and `window.location.pathname` remains `/my-tasks`; re-opens `More`, clicks outside (e.g., on `<main>`), and asserts popup closes without navigating.
  - `choosing a folded link from More navigates, closes the menu, and highlights More (REQ-UI-057)`: starts on `/my-tasks?project=alpha`, opens `More`, clicks `Reports`, asserts popup closes, `window.location.pathname` is `/reports`, `More` has `data-active="true"`, and none of the four primary links has `aria-current="page"`.
  - `More button highlights and marks matching folded link on Requirements, Tests, Reports, and beads opened from Requirements or Reports (REQ-UI-057)`: checks `/requirements?project=alpha`, `/tests?project=alpha`, `/reports?project=alpha`, `/reports/status?project=alpha`, and `/beads/alpha/a-1` with `rememberOrigin` from `requirements` and `reports`; asserts `More` has `data-active="true"`, none of the 4 primary links has `aria-current="page"`, and opening `More` marks only the matching folded link with `aria-current="page"`.
  - `More button is not highlighted on primary routes or retired 404 routes (REQ-UI-057)`: checks `/`, `/beads?project=alpha`, `/my-tasks?project=alpha`, `/milestones?project=alpha`, and `/sessions/alpha/s-1`; asserts `More` does not have `data-active="true"`.
  - Existing `REQ-UI-062` touch-target test (`Layout.test.tsx:211-216`): updated to assert `min-h-[52px]` and `flex-1` on nav links and `More` button.
  - Existing `REQ-UI-055` / `REQ-UI-056` / `REQ-UI-057` tablet/desktop tests (`REQs` short label, 7 links in `<nav>`, collapsed rail, nested section lists): remain passing unchanged.

## Integration
- **Branch**: `feat/phone-nav-overflow`
- **Merge strategy**: sequential

## Validation
- [ ] `pnpm -C frontend typecheck` passes
- [ ] `pnpm -C frontend lint` passes
- [ ] `pnpm -C frontend test --run` passes (including `Layout.test.tsx` and `style-guard.test.ts`)
- [ ] `pnpm -C frontend build` passes
- [ ] Manual check at `390px`, `820px`, and `1280px` viewports: 48px phone header, 5-slot single-line bottom bar, `More` popover positioning and dismissal, and unchanged tablet/desktop navigation

## Notes
- The user may override `Model:` before plan approval.
- Deliverable merge-holds (e.g. "remain open until human-confirmed merge") apply exclusively to the Parent Bead. Individual track beads must close upon passing tests and code review to unblock downstream dependent tracks.
