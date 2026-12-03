# Design: Phone nav overflow

Epic: gin-console-tk3

## Architecture
All changes live in the existing shell component `frontend/src/app/Layout.tsx` (and its test suite `frontend/src/app/Layout.test.tsx`), with no backend or routing changes.

1. **Navigation metadata split (`NAV`)**:
   - Mark each entry in `NAV` with `overflow: boolean` (or split into `PRIMARY_NAV` = Overview, Beads, My work, Milestones and `OVERFLOW_NAV` = Requirements, Tests, Reports, concatenated in order for `NAV`).
   - Inside `<nav aria-label="Main">`, all 7 links are still rendered in order: primary items remain visible across all viewports (`flex`), while overflow items use `hidden md:flex` so they are hidden on phones (`<768px`) and rendered identically in the tablet icon rail (`md:`) and desktop sidebar (`lg:`), preserving nested Requirements/Reports section lists and `"REQs"` rail labels untouched.

2. **Compact phone chrome (`<768px`)**:
   - Top `<header>` (`md:hidden`): `h-12` (`48px`, reduced from `h-14`). `ICON_BUTTON` remains `size-11` (`44px`), fitting comfortably within `48px` while meeting `REQ-UI-062`.
   - Bottom `<nav aria-label="Main">`: `LINK` changes from `min-h-16 gap-1` to `min-h-[52px] min-w-0 gap-0.5 px-0.5 py-1 text-xs leading-none whitespace-nowrap` below `md:`, keeping `md:min-h-14` and `lg:min-h-10` unchanged.
   - `<main>` bottom padding changes from `pb-[calc(5rem+env(safe-area-inset-bottom))]` to `pb-[calc(4.25rem+env(safe-area-inset-bottom))]` (`md:p-6` unchanged).

3. **Phone `More` overflow popover (`md:hidden`)**:
   - Rendered at the end of `<nav aria-label="Main">` using `@base-ui/react/popover` (`Popover.Root`, `Popover.Trigger`, `Popover.Portal`, `Popover.Positioner`, `Popover.Popup`), controlled with `const [moreOpen, setMoreOpen] = useState(false)`.
   - Trigger button uses `Ellipsis` (`lucide-react`) + `"More"`, shares the phone slot styling (`LINK` + `md:hidden`), and sets `data-active={moreActive ? "true" : undefined}` when any overflow item's `current(place)` is true, applying the same top `--identity` active indicator and foreground highlight.
   - `Popover.Positioner` uses `side="top" align="end" sideOffset={8} collisionPadding={8} className="z-30"`.
   - `Popover.Popup` renders a compact card menu (`min-w-48 rounded-lg border bg-popover p-1 shadow-md`) listing the 3 overflow destinations as `<Link>` items with full labels (`Requirements`, `Tests`, `Reports`), icons, `min-h-11` (`44px`) touch height, `aria-current={isCurrent ? "page" : undefined}`, and `onClick={() => setMoreOpen(false)}`.

## Data Flow
See `docs/specs/ui/diagrams/phone-nav-overflow-activity.md` and `docs/specs/ui/use-cases/navigate-on-phone.md`.

State is minimal and local to `Layout`:
- `place` (`pathname` + `beadOrigin`) already computes the active destination; `moreActive = OVERFLOW_NAV.some((item) => item.current(place))`.
- `moreOpen` toggles via Base UI `Popover.Root` (`open={moreOpen}`, `onOpenChange={setMoreOpen}`), closing on link activation, `Escape`, or outside pointer interaction.
- Project query propagation reuses `to(project)` (`projectHref`) identically to desktop links.

## Error Handling
- No network requests are added.
- If `project` is empty (no configured projects), `projectHref` omits `?project=` as before.
- If the viewport is resized across `768px` while the popover is open, Base UI dismisses on outside interaction and the trigger hides via `md:hidden`; closing `moreOpen` on route change ensures no stale menu lingers.

## Testing
- **Unit/component (`frontend/src/app/Layout.test.tsx`)**:
  - Assert the 4 primary links and `More` button are present in `<nav aria-label="Main">`, and the 3 overflow items carry `hidden md:flex` on the nav bar while appearing with full labels and `?project=<current>` when `More` is opened.
  - Assert clicking a folded link navigates to the target URL and closes the popover.
  - Assert pressing `Escape` closes the popover without navigating.
  - Assert `data-active="true"` on the `More` button and `aria-current="page"` on the matching folded link when on `/requirements`, `/tests`, `/reports/status`, or `/beads/<project>/<id>` opened from Requirements/Reports, and not active on primary routes or 404.
  - Assert all 7 links remain rendered directly in `<nav>` with existing rail/sidebar classes and `"REQs"` rail label.
- **Style & build checks**:
  - `pnpm -C frontend test --run` (includes `style-guard.test.ts` verifying allowed font sizes), `pnpm -C frontend typecheck`, `pnpm -C frontend lint`, `pnpm -C frontend build`.

## Open Technical Questions
