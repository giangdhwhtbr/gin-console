# Graph & Lanes Interactive Canvas and Focus Mode Design

**Date:** 2026-12-29  
**Scope:** Beads `Graph` view (`GraphCanvas`, `LaneGraphCanvas`) and `Lanes` view (`LanesCanvas`), on both `/beads` and Epic detail page tabs.  
**Status:** Draft for user review

---

## 1. Problem Statement

On projects and epics with dense dependency graphs or many parallel lanes, the current `Graph` and `Lanes` views are hard to read and navigate:

1. **Weak isolation on complex dependencies:** `GraphCanvas` and `LaneGraphCanvas` only dim unrelated nodes to `opacity-30` on selection (leaving lane boxes and merge chips un-dimmed), and `LanesCanvas` has no dependency highlighting at all. Users lose track of which upstream blockers and downstream dependents actually connect to a node.
2. **Cramped, rigid viewport:** Both canvases sit inside the page flow, grow vertically with content height, only scroll horizontally, and shrink to 2/3 width whenever `DetailsPanel` opens. `LanesCanvas` has no zoom or pan.
3. **No spatial navigation:** There is no drag-to-pan, no zoom-toward-cursor, no quick node jump, and no way to zoom and center smoothly onto a node of interest.

## 2. Goals & Non-Goals

### Goals
- Provide a **Miro / n8n-style interactive 2D canvas** shared consistently across `GraphCanvas`, `LaneGraphCanvas`, and `LanesCanvas`.
- Introduce an explicit **Focus mode** (separate from lightweight single-click selection) that isolates a node's full dependency chain, heavily fades and blurs unrelated elements, and smoothly pans & zooms onto the focused node.
- Reclaim screen space via a **tall inline viewport**, an **in-app full-viewport Expand mode (`fixed inset-0`)**, and a **floating right-hand Details drawer** that never squeezes or shifts the canvas.
- Provide fast spatial navigation: **Find / Jump to node** search, **floating bottom toolbar**, and a **top-center Focus pill** with upstream/downstream counts and direct blocker/dependent hopping.
- Preserve all existing layout engines (`graph.ts`, `laneGraph.ts`, `lanes.ts`), arrow-key accessibility, screen-reader lists, and read-only console constraints.

### Non-Goals
- Editable / draggable node positions (gin-console is read-only; layout stays deterministic).
- Adopting a third-party graph framework (e.g. React Flow).
- Corner minimap (intentionally omitted to keep canvas chrome light).
- Separate modal dialog mode (full-viewport expand covers the space need without losing margin area).

---

## 3. User Experience & Interaction Design

### 3.1 Two-Level Selection Model: Selected vs. Focused

| State | Trigger | Visual Treatment | Camera | Details Drawer |
| --- | --- | --- | --- | --- |
| **Idle** | No selection (`select` empty or `"none"`) | All nodes, boxes, edges, and markers at 100% opacity | Unchanged | Closed |
| **Selected** | Single-click a node, `Enter` on focused card, or arrow-key move in Lanes | Full upstream + downstream chain stays 100% with `2px` edges; unrelated nodes, edges, lane boxes, and merge markers dim softly (`opacity-40`, **no blur**) so surrounding context remains readable | Unchanged (user controls pan/zoom) | Opens as floating right-hand drawer |
| **Focused** | Click **Focus** (drawer header or floating toolbar), press **`F`** with a node selected, or pick a node from **Find / Jump** | Focused node has an emphasized ring (`ring-2 ring-identity shadow-md`); related upstream/downstream nodes, edges, and merge chips/markers stay 100% and sharp; unrelated nodes, edges, empty/unrelated lane boxes, and merge markers heavily fade and blur (`opacity-15 blur-[2px]`) | Smoothly pans & zooms onto the focused node (accounting for drawer width) | Open (or stays in current open state) |

- **Double-click** on any node keeps existing `REQ-UI-147` behavior: opens the bead detail page without changing scope.
- **Clicking an unrelated (blurred) node** while in Focus mode switches selection to that node and updates Focus to the new node (smoothly panning/zooming to it), so users can pivot without exiting Focus first.
- **Clicking empty canvas background** (short click, movement `< 4px`): exits Focus mode if active; does not require dragging.

### 3.2 Focus Camera Behavior
- Entering Focus on a node smoothly animates the camera to center the node inside the **visible unobstructed canvas area** (excluding the right-hand floating Details drawer width when open, and excluding the left lane-header rail width in `LanesCanvas`).
- Target zoom scale when focusing a single node:
  - If current `scale < 0.9`, zoom smoothly to `1.0` (`100%`) so node text is comfortably readable.
  - If current `scale >= 0.9`, keep the current scale so users who zoomed in to `130%` aren't jarred back out.
- **Fit chain** button inside the Focus pill computes the bounding box of all nodes in the focused chain and smoothly fits them inside the unobstructed viewport (clamped to `[0.25, 1.0]`).
- All programmatic camera animations (`focusOn`, `fitAll`, `fitChain`, `resetZoom`) use a short CSS transform transition (`200ms ease-out`) and disable animation when `prefers-reduced-motion: reduce` is active or during interactive pointer drag / wheel zoom.

### 3.3 Top-Center Focus Pill (`FocusBanner`)
Shown at top-center of the canvas only while Focus mode is active:
- Displays: focused bead ID (monospace) and truncated title.
- Shows interactive upstream / downstream counters:
  - **Upstream (`N`)**: when `N > 0`, opens a compact popover listing direct blockers (ID, title, state); clicking one immediately focuses and pans to that node.
  - **Downstream (`M`)**: when `M > 0`, opens a compact popover listing direct dependents; clicking one immediately focuses and pans to that node.
- **Fit chain** button: fits the entire focused dependency chain into view.
- **Exit focus** button (also triggered by `Esc`).

### 3.4 Viewport, Pan, Zoom & Full-Viewport Expand
- **Inline viewport:** Bounded container with `h-[72vh] min-h-[460px] max-h-[820px]` on desktop (`h-[65vh] min-h-[380px]` on narrow screens), `rounded border bg-background overflow-hidden relative`.
- **Dot-grid background:** Radial-gradient dot pattern rendered on the viewport surface whose `background-size` (`24 * scale` px, clamped for readability when zoomed far out) and `background-position` (`x` px, `y` px) track the camera. Uses subtle border/muted theme tokens that adapt automatically to light and dark themes.
- **Expanded full-viewport mode:**
  - Triggered by the **Expand** button in the floating toolbar or pressing `E` (when no input/textarea/select has focus).
  - Promotes the same `CanvasViewport` container to a `fixed inset-0 z-40 flex flex-col rounded-none border-0` shell (locks body scroll while expanded).
  - Preserves camera `{ x, y, scale }`, current selection, Focus mode, and open Details drawer seamlessly.
  - A slim dedicated top bar (`flex items-center justify-between border-b bg-card px-4 py-2 shrink-0`) above the canvas stage shows the current scope title/trail on the left and a **Collapse** button (`Esc`) on the right — ensuring zero overlap with the floating Details drawer, `NodeJump`, or `FocusBanner` inside the canvas stage below it.
- **Pan & Drag:**
  - Left-click drag on empty canvas pans in 2D (`cursor-grab` / `cursor-grabbing`).
  - Middle-mouse drag pans anywhere (even over nodes).
  - Holding `Space` switches the canvas into hand-pan mode so left-click drag pans even when starting over a node.
  - Drag threshold is `4px`; pointer release below `4px` does not suppress node clicks or double-clicks.
- **Context-smart wheel zoom:**
  - **Inline mode:** `Ctrl/Cmd + wheel` zooms anchored to the pointer position; plain wheel passes through to scroll the page (preventing scroll traps on `/beads` and Epic pages).
  - **Expanded mode:** Plain wheel (and `Ctrl/Cmd + wheel`) zooms directly anchored to the pointer position, matching Miro / n8n.
- **Zoom range:** `25%` (`0.25`) to `200%` (`2.0`), step `10%` (`0.1`).

### 3.5 Lanes View Header Alignment (`LanesCanvas`)
- In `LanesCanvas`, lane headers (lane name, State, Held by, Lease, Tracks strand) remain pinned to the left edge of the viewport inside a clipped left rail (`width: headerW * scale`, `border-r bg-card/95`).
- The rail translates vertically with `y` and scales with `scale` (`transform: translate3d(0, ${y}px, 0) scale(${scale})`, `transformOrigin: "0 0"`) so every lane header stays aligned pixel-for-pixel with its horizontal row while cards pan freely underneath along `x`.
- Initial `fitAll` places `x` starting at `headerW * scale + padding`, ensuring the first column of cards never hides behind the left rail.
- In Selected / Focused mode, lane rows whose cards have zero overlap with the active chain dim (`opacity-40`) or fade/blur (`opacity-15 blur-[2px]`) consistently in both the left header rail and the row band.

### 3.6 Floating Controls & Quick-Jump
- **Top-left (`NodeJump`):** Compact button/input `"Jump to node..."` inside the canvas stage, offset right of `leftRailWidth` in `LanesCanvas` so it never covers the first lane's header.
  - Clicking opens a lightweight searchable list of all drawn nodes in the current canvas (matching ID, title, or lane case-insensitively).
  - Keyboard `ArrowDown` / `ArrowUp` + `Enter` selects the highlighted node, enters Focus mode on it, pans/zooms smoothly to it, and closes the dropdown.
- **Bottom-center (`CanvasControls`):** Translucent floating pill (`bg-card/95 backdrop-blur-sm border shadow-md rounded-lg`) with:
  - Zoom out (`−`)
  - Percentage button (e.g. `100%`; clicking resets zoom to `100%` centered on current view)
  - Zoom in (`+`)
  - **Fit all** (`Maximize` / fit icon)
  - **Focus** toggle (enabled when a node is selected; shows active state when focused)
  - **Expand** / **Collapse** full-viewport toggle

### 3.7 Floating Details Drawer
- In `GraphView` and `LanesView`, `DetailsPanel` no longer splits the page grid (`lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]`).
- Instead, `DetailsPanel` renders inside `CanvasViewport`'s right overlay slot (`absolute top-3 right-3 bottom-3 z-20 w-[380px] max-w-[calc(100%-1.5rem)] overflow-y-auto rounded-lg border bg-card/95 shadow-lg backdrop-blur-sm`).
- Drawer header includes a **Focus** / **Exit focus** button next to the **Close** (`X`) button (hidden if the selected bead is not currently drawn in the canvas).
- On List, Board, and Focus views, `DetailsPanel` keeps its existing inline side-panel layout unchanged.

### 3.8 Keyboard Shortcuts & Layered `Esc` Precedence
Active when focus is inside the canvas (or on the page in Expanded mode) and no text input/textarea/select is focused:
- `F`: toggle Focus mode on the currently selected node (or currently keyboard-focused `[data-node]` card if none selected).
- `E`: toggle Expanded full-viewport mode.
- `0`: Fit all.
- `+` / `=`: Zoom in; `-`: Zoom out.
- `Space` (hold): temporary hand-pan mode.
- Existing `ArrowLeft` / `ArrowRight` / `ArrowUp` / `ArrowDown` navigation across nodes (`step`, `laneGraphStep`, `laneStep`) and `Enter` remain intact.

**Layered `Esc` precedence** (each press unwinds one layer):
1. Close `NodeJump` dropdown (or FocusBanner hop popover) if open.
2. Else exit **Focus mode** if active (selection and Details drawer remain open).
3. Else close **Details drawer** (`select=none`) if open.
4. Else exit **Expanded full-viewport mode** if active.

---

## 4. Architecture & Component Boundaries

All new files live under `frontend/src/features/beads/` to preserve the bounded-context structure.

### 4.1 Pure Camera Math — `canvasCamera.ts`
Zero React dependencies; fully deterministic and unit-testable.

```ts
export type Camera = { x: number; y: number; scale: number };
export type Rect = { x: number; y: number; width: number; height: number };
export type Size = { width: number; height: number };
export type Insets = { top?: number; right?: number; bottom?: number; left?: number };

export const CAMERA_ZOOM = { min: 0.25, max: 2, step: 0.1 } as const;

export function clampScale(scale: number): number;
export function fitRect(content: Rect, viewport: Size, padding?: number, insets?: Insets): Camera;
export function zoomAt(camera: Camera, nextScale: number, anchor: { x: number; y: number }): Camera;
export function centerOnRect(target: Rect, viewport: Size, currentScale: number, opts?: { minScale?: number; insets?: Insets }): Camera;
export function boundsOf(rects: readonly Rect[]): Rect | null;
```

### 4.2 Camera Interaction Hook — `useCanvasCamera.ts`
Encapsulates camera state and DOM pointer/wheel/resize listeners:
- Inputs: `contentSize: Size`, `expanded: boolean`, `leftRailWidth?: (scale: number) => number`, `resetKey: string` (resets and fits when scope changes).
- Returns:
  - `boxRef`: ref attached to the viewport container.
  - `camera: Camera`
  - `panning: boolean` (true during active drag; disables CSS transition and sets `cursor-grabbing`).
  - `spacePan: boolean` (true while Space is held).
  - `animated: boolean` (true briefly during programmatic moves, false during drag/wheel or reduced motion).
  - Actions: `zoomIn()`, `zoomOut()`, `resetZoom()`, `fitAll()`, `focusOn(rect, insets?)`, `fitBounds(rects, insets?)`.
  - Event handlers: `onPointerDown`, `onPointerMove`, `onPointerUp`, `onPointerCancel`.

### 4.3 Shared Viewport Shell — `CanvasViewport.tsx`
Provides the unified Miro/n8n frame for all three canvases:
- Props:
  - `testId: string` (`"graph-canvas"` or `"lanes-canvas"` to preserve existing test selectors).
  - `contentSize: Size`
  - `resetKey: string`
  - `nodes: readonly CanvasNodeItem[]` (`{ id, title, lane, state, rect }` — powers `NodeJump` and camera focus targeting).
  - `selected: string`
  - `focused: boolean`
  - `focusInfo: FocusInfo | null` (focused bead + upstream/downstream direct neighbors + chain rects for `FocusBanner`).
  - `expanded: boolean` + `onExpandedChange: (next: boolean) => void`
  - `expandedTitle?: ReactNode` (scope trail / title shown in top bar when expanded)
  - `drawer?: ReactNode` (floating `DetailsPanel`)
  - `leftRail?: (camera: Camera) => ReactNode` (optional left-pinned lane header rail for `LanesCanvas`)
  - `leftRailWidth?: (scale: number) => number`
  - `onSelect: (id: string) => void`
  - `onFocusNode: (id: string) => void`
  - `onExitFocus: () => void`
  - `onCloseDetails: () => void`
  - `onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void` (existing arrow-key traversal)
  - `children: ReactNode` (the positioned graph/lanes surface inside the transformed world layer)

### 4.4 Supporting Components
- **`CanvasControls.tsx`**: Floating bottom-center toolbar (`Zoom out`, `% / Reset`, `Zoom in`, `Fit all`, `Focus`, `Expand/Collapse`).
- **`NodeJump.tsx`**: Top-left quick node search trigger + keyboard-navigable popover.
- **`FocusBanner.tsx`**: Top-center pill with focused node info, upstream/downstream hop popovers, `Fit chain`, and `Exit focus`.

### 4.5 Chain & Visual Tone Extensions
- **`FocusTone`**: `"none" | "related" | "dim" | "blur" | "focused"`
  - `"none"` / `"related"`: `opacity-100`
  - `"dim"` (selected, unrelated): `opacity-40`
  - `"blur"` (focused, unrelated): `opacity-15 blur-[2px]`
  - `"focused"`: `opacity-100 ring-2 ring-identity shadow-md z-10`
- **`GraphNode.tsx`**: Accepts `tone?: FocusTone` (keeping `dimmed?: boolean` mapped cleanly for compatibility) and applies the corresponding class + `data-focus-tone={tone}` attribute for testing.
- **`LaneBox.tsx`**: Accepts `tone?: "none" | "dim" | "blur"` so lane containers without any card in the active chain dim or blur along with their contents.
- **`lanes.ts`**: Add `laneBoardChain(board: LaneBoard, id: string)` returning `{ nodes: Set<string>; arrows: Set<string>; markers: Set<string>; blockers: BeadSummary[]; dependents: BeadSummary[] }` using the same upstream/downstream traversal pattern as `chainOf` (`graph.ts`) and `laneGraphChain` (`laneGraph.ts`).
- **`graph.ts` & `laneGraph.ts`**: Add small helpers to return direct `blockers` and `dependents` alongside the existing full chain sets so `FocusBanner` works identically across all three canvases.
- **`DetailsPanel.tsx`**: Add optional `floating?: boolean` and `focusAction?: { active: boolean; onToggle: () => void }` props.
- **`GraphView.tsx` & `LanesView.tsx`**:
  - Own `focused: boolean` and `expanded: boolean` local UI state (automatically clearing `focused` when `scopeId` changes or when the selected bead is no longer drawn).
  - Pass `DetailsPanel` (with `floating` and `focusAction`) into the canvas instead of rendering the 2/3 + 1/3 split grid.
  - Because `BeadsView` reuses `GraphView` and `LanesView` on both `/beads` and Epic detail page tabs (`fixed={{ view, scope }}`), both surfaces gain the enhanced canvas automatically.

---

## 5. Edge Cases & Error Handling

1. **Focused node filtered out (search, filter, milestone, or Show closed toggled):** `focused` automatically resolves to `false` when `selected` is not in the currently drawn `nodes` set. No camera error occurs; the floating Details drawer preserves `REQ-UI-148`'s `"Not in the current list"` note.
2. **Zero-size container (initial SSR/jsdom/hidden tab):** `fitRect` and `centerOnRect` guard against `viewport.width <= 0 || viewport.height <= 0 || content.width <= 0 || content.height <= 0` and safely return `{ x: 0, y: 0, scale: 1 }` (never `NaN` or `Infinity`).
3. **Cycles in dependency graphs:** Upstream/downstream chain traversals use visited sets (matching existing `chainOf` / `laneGraphChain`), so cycles never loop infinitely.
4. **Click vs. Drag vs. Double-Click:** Pointer movement `< 4px` never enters drag state and never intercepts `click` or `dblclick` events handled by `useChoose`.
5. **Zoom out on massive graphs:** Dot grid spacing clamps to a sensible minimum visual pitch (`>= 12px`) so it never turns into solid visual noise at `25%` scale.
6. **Keyboard input isolation:** Canvas shortcuts (`F`, `E`, `0`, `+`, `-`, `Space`) ignore events whose target is inside `input`, `textarea`, `select`, or `[contenteditable]`, and ignore events with `Ctrl`/`Meta`/`Alt` modifiers.
7. **Style-guard compliance (`style-guard.test.ts`):**
   - No middle dot `·` character anywhere in new/modified source files (use flex gap or vertical divider elements instead).
   - Font sizes strictly from the allowed scale (`text-xs`, `text-13`, `text-sm`, `text-base`).
   - No `uppercase` and no `underline` classes.

---

## 6. Spec & Documentation Updates

- Update `REQ-UI-122` in `docs/specs/ui/spec.md` to reflect the interactive bounded pan/zoom viewport (inline `Ctrl/Cmd + wheel` zoom with page scroll preserved, expanded full-viewport plain wheel zoom, drag-to-pan, and floating Details drawer).
- Document Focus mode (visual blur/fade isolation, focus camera centering, `NodeJump`, `FocusBanner`, and layered `Esc`) alongside the Graph and Lanes UI requirements in `docs/specs/ui/spec.md`.

---

## 7. Testing & Verification Strategy

1. **Pure unit tests:**
   - `canvasCamera.test.ts`: `clampScale`, `fitRect` (including `leftRail` & `rightInset` drawer offset and zero-size safety), `zoomAt` (verifying anchor point stays stationary in screen space), `centerOnRect` (scale preservation vs. zoom-in floor), and `boundsOf`.
   - `lanes.test.ts`: `laneBoardChain` covering multi-hop upstream/downstream, merge gate markers, cycles, and isolated cards.
2. **Component & interaction tests:**
   - `CanvasViewport.test.tsx`: pointer drag-to-pan vs. `< 4px` click passthrough, inline `Ctrl+wheel` vs. expanded plain wheel zoom, Expand/Collapse toggle, layered `Esc` unwinding (`NodeJump` → `Focus` → `Details` → `Expand`), and keyboard shortcuts (`F`, `E`, `0`).
   - `NodeJump.test.tsx`: filtering by ID/title/lane, keyboard navigation, and triggering Focus on selection.
   - `FocusBanner.test.tsx`: upstream/downstream counts, quick-hop popover navigation, `Fit chain`, and `Exit focus`.
   - Updated `GraphCanvas.test.tsx`, `LaneGraphCanvas.test.tsx`, `LanesCanvas.test.tsx`, `GraphView.test.tsx`, and `LanesView.test.tsx`: verify Selected (`opacity-40`, no blur) vs. Focused (`opacity-15 blur-[2px]` on unrelated nodes/edges/boxes/markers, ring on focused node), floating Details drawer, and Epic page fixed-scope tabs.
3. **Static & build verification:**
   - `pnpm -C frontend exec tsc --noEmit -p tsconfig.app.json`
   - `pnpm -C frontend lint`
   - `pnpm -C frontend exec vitest --run --configLoader native ...` (including `style-guard.test.ts` checks on all new/modified files)
   - `pnpm -C frontend build` and live verification on `gin-console.service`.
