# Graph & Lanes Interactive Canvas and Focus Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the Beads `Graph` (`GraphCanvas`, `LaneGraphCanvas`) and `Lanes` (`LanesCanvas`) views on `/beads` and Epic detail tabs with a shared Miro/n8n-style 2D pan/zoom/expand canvas, floating Details drawer, quick node jump, and an explicit Focus mode that blurs unrelated elements and smoothly pans & zooms onto the focused node.

**Architecture:** Build a zero-dependency shared camera & viewport layer (`canvasCamera.ts`, `useCanvasCamera.ts`, `CanvasViewport.tsx`, `CanvasControls.tsx`, `NodeJump.tsx`, `FocusBanner.tsx`, `focusTone.ts`) sitting directly on top of the existing layout engines (`graph.ts`, `laneGraph.ts`, `lanes.ts`). Both `GraphView` and `LanesView` host `DetailsPanel` as a floating right-hand drawer inside `CanvasViewport`, preserving all existing arrow-key navigation, screen-reader lists, and read-only console constraints.

**Tech Stack:** React 19, TypeScript (strict), Tailwind CSS 4, Lucide icons, Vitest + Testing Library (`--configLoader native` in sandbox).

## Global Constraints

- **Read-only console:** Never mutate projects or Beads; node positions remain deterministic and non-draggable.
- **Zero new npm dependencies:** Implement all camera math, pan/zoom, dot-grid, and popovers using existing React 19 + Tailwind 4 + Lucide + Base UI stack.
- **Style-guard compliance (`frontend/src/app/style-guard.test.ts`):**
  - Allowed font sizes only: `text-xs` (12px), `text-13` (13px), `text-sm` (14px), `text-base` (16px), `text-xl` (20px), `text-2xl` (28px), `text-4xl` (40px).
  - Never include the middle dot character (`·`) in any non-title `.ts`/`.tsx` source file (use flex spacing or border dividers instead).
  - Never use `uppercase` or `underline` (other than `decoration-dotted`).
- **Accessibility & existing selectors:**
  - Keep `data-testid="graph-canvas"` on Graph/LaneGraph canvases and `data-testid="lanes-canvas"` on Lanes canvas.
  - Keep `role="group" aria-label="Zoom"` with buttons `"Zoom out"`, `"Zoom in"`, `"Fit to view"`.
  - Keep `data-node` exclusively on bead card buttons; do NOT add extra `role="region"` wrappers with headings inside `CanvasViewport` (would conflict with `LanesView.test.tsx`'s `getAllByRole("region")` lane assertions).
  - Keep `selected` (non-focused) `GraphNodeButton` free of `ring-2` (`GraphNode.test.tsx` asserts `REQ-UI-148`).
- **Repository rules (`AGENTS.md`):** Do **not** run `git commit`, `git push`, or `bd dolt push` unless explicitly asked by the user.
- **Sandboxed verification commands:**
  - Typecheck: `pnpm -C frontend exec tsc --noEmit -p tsconfig.app.json`
  - Lint: `pnpm -C frontend lint`
  - Unit tests: `pnpm -C frontend exec vitest --run --configLoader native <files>`

---

## File Structure

### New files (`frontend/src/features/beads/`)
- `canvasCamera.ts` + `canvasCamera.test.ts` — Pure 2D camera math (`clampScale`, `fitRect`, `zoomAt`, `centerOnRect`, `boundsOf`).
- `focusTone.ts` — Shared `FocusTone` union (`"none" | "related" | "dim" | "blur" | "focused"`), `FocusNeighbors` type, and Tailwind class helpers for nodes, boxes, and edges.
- `useCanvasCamera.ts` + `useCanvasCamera.test.ts` — Pointer drag-to-pan, `Space`+drag, middle-mouse drag, context-smart wheel zoom, and animated programmatic camera moves.
- `CanvasControls.tsx` — Floating bottom-center zoom/fit/focus/expand pill toolbar.
- `NodeJump.tsx` + `NodeJump.test.tsx` — Top-left searchable node quick-jump popover.
- `FocusBanner.tsx` + `FocusBanner.test.tsx` — Top-center Focus status pill with upstream/downstream quick-hop popovers, Fit chain, and Exit focus.
- `CanvasViewport.tsx` + `CanvasViewport.test.tsx` — Shared Miro/n8n interactive viewport shell (dot-grid, inline vs. `fixed inset-0` expand, optional left rail, floating Details drawer slot, keyboard shortcuts, layered `Esc`).

### Modified files
- `frontend/src/features/beads/graph.ts` + `graph.test.ts` — Add `graphNeighbors(graph, id)`.
- `frontend/src/features/beads/laneGraph.ts` + `laneGraph.test.ts` — Add `laneGraphNeighbors(graph, id)`.
- `frontend/src/features/beads/lanes.ts` + `lanes.test.ts` — Add `laneBoardChain(board, id)`.
- `frontend/src/features/beads/GraphNode.tsx` + `GraphNode.test.tsx` — Support `tone?: FocusTone`.
- `frontend/src/features/beads/LaneBox.tsx` + `LaneBox.test.tsx` — Support `tone?: "none" | "dim" | "blur"`.
- `frontend/src/features/beads/DetailsPanel.tsx` + `DetailsPanel.test.tsx` — Add optional `floating` drawer layout and `focusAction` toggle button.
- `frontend/src/features/beads/GraphCanvas.tsx` + `GraphCanvas.test.tsx` — Use `CanvasViewport` + `FocusTone`.
- `frontend/src/features/beads/LaneGraphCanvas.tsx` + `LaneGraphCanvas.test.tsx` — Use `CanvasViewport` + `FocusTone` (dimming/blurring boxes & chips too).
- `frontend/src/features/beads/GraphView.tsx` + `GraphView.test.tsx` — Own `focused`/`expanded` state and pass floating `DetailsPanel` into canvases.
- `frontend/src/features/beads/LanesCanvas.tsx` + `LanesCanvas.test.tsx` — Use `CanvasViewport` with left-pinned synced header rail and `laneBoardChain` focus/dim/blur.
- `frontend/src/features/beads/LanesView.tsx` + `LanesView.test.tsx` — Own `focused`/`expanded` state and pass floating `DetailsPanel` into `LanesCanvas`.
- `docs/specs/ui/spec.md` — Update `REQ-UI-122` and document Focus mode & interactive viewport.

---

### Task 1: Pure 2D Camera Math (`canvasCamera.ts`)

**Files:**
- Create: `frontend/src/features/beads/canvasCamera.ts`
- Test: `frontend/src/features/beads/canvasCamera.test.ts`

**Interfaces:**
- Consumes: none
- Produces:
  - `export type Camera = { x: number; y: number; scale: number }`
  - `export type Rect = { x: number; y: number; width: number; height: number }`
  - `export type Size = { width: number; height: number }`
  - `export type Insets = { top?: number; right?: number; bottom?: number; left?: number }`
  - `export const CAMERA_ZOOM = { min: 0.25, max: 2, step: 0.1 } as const`
  - `export function clampScale(scale: number): number`
  - `export function fitRect(content: Rect, viewport: Size, padding?: number, insets?: Insets): Camera`
  - `export function zoomAt(camera: Camera, nextScale: number, anchor: { x: number; y: number }): Camera`
  - `export function centerOnRect(target: Rect, viewport: Size, currentScale: number, opts?: { minScale?: number; insets?: Insets }): Camera`
  - `export function boundsOf(rects: readonly Rect[]): Rect | null`

- [ ] **Step 1: Write the failing test in `frontend/src/features/beads/canvasCamera.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { boundsOf, CAMERA_ZOOM, centerOnRect, clampScale, fitRect, zoomAt } from "./canvasCamera";

describe("canvasCamera", () => {
  it("clamps scale to 25%-200% rounded to whole percent", () => {
    expect(clampScale(0.1)).toBe(CAMERA_ZOOM.min);
    expect(clampScale(3.5)).toBe(CAMERA_ZOOM.max);
    expect(clampScale(0.876)).toBe(0.88);
  });

  it("fitRect centers small content at 100% and scales down large content to fit both axes", () => {
    const small = fitRect({ x: 0, y: 0, width: 200, height: 100 }, { width: 1000, height: 600 }, 24);
    expect(small).toEqual({ x: 400, y: 250, scale: 1 });

    const wide = fitRect({ x: 0, y: 0, width: 2000, height: 400 }, { width: 1048, height: 600 }, 24);
    expect(wide.scale).toBe(0.5);
    expect(wide.x).toBe(24);
    expect(wide.y).toBe(200);
  });

  it("fitRect respects left and right insets and handles zero sizes safely", () => {
    const withRail = fitRect(
      { x: 0, y: 0, width: 400, height: 200 },
      { width: 1000, height: 600 },
      20,
      { left: 200, right: 200 },
    );
    expect(withRail.scale).toBe(1);
    expect(withRail.x).toBe(300);
    expect(withRail.y).toBe(200);

    expect(fitRect({ x: 0, y: 0, width: 400, height: 200 }, { width: 0, height: 0 })).toEqual({ x: 0, y: 0, scale: 1 });
    expect(fitRect({ x: 0, y: 0, width: 0, height: 0 }, { width: 800, height: 600 })).toEqual({ x: 0, y: 0, scale: 1 });
  });

  it("zoomAt keeps the world point under the pointer stationary", () => {
    const cam = { x: 100, y: 50, scale: 1 };
    const anchor = { x: 300, y: 250 };
    const worldBefore = { x: (anchor.x - cam.x) / cam.scale, y: (anchor.y - cam.y) / cam.scale };
    const next = zoomAt(cam, 1.5, anchor);
    const worldAfter = { x: (anchor.x - next.x) / next.scale, y: (anchor.y - next.y) / next.scale };
    expect(next.scale).toBe(1.5);
    expect(worldAfter.x).toBeCloseTo(worldBefore.x, 5);
    expect(worldAfter.y).toBeCloseTo(worldBefore.y, 5);
  });

  it("centerOnRect raises low scale to 1.0, preserves >= 0.9 scale, and accounts for right drawer inset", () => {
    const zoomedOut = centerOnRect({ x: 400, y: 300, width: 184, height: 64 }, { width: 1200, height: 800 }, 0.5, {
      insets: { right: 400 },
    });
    expect(zoomedOut.scale).toBe(1);
    // visible center x = 800 / 2 = 400; node center x = 492 => x = 400 - 492 = -92
    expect(zoomedOut.x).toBe(-92);
    expect(zoomedOut.y).toBe(400 - 332);

    const zoomedIn = centerOnRect({ x: 0, y: 0, width: 100, height: 100 }, { width: 1000, height: 600 }, 1.4);
    expect(zoomedIn.scale).toBe(1.4);
    expect(zoomedIn.x).toBeCloseTo(500 - 50 * 1.4, 5);
    expect(zoomedIn.y).toBeCloseTo(300 - 50 * 1.4, 5);
  });

  it("boundsOf computes the enclosing rectangle or null when empty", () => {
    expect(boundsOf([])).toBeNull();
    expect(
      boundsOf([
        { x: 100, y: 200, width: 50, height: 40 },
        { x: 20, y: 80, width: 30, height: 200 },
      ]),
    ).toEqual({ x: 20, y: 80, width: 130, height: 200 });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/beads/canvasCamera.test.ts`
Expected: FAIL — cannot resolve `./canvasCamera`.

- [ ] **Step 3: Implement `frontend/src/features/beads/canvasCamera.ts`**

```ts
export type Camera = { x: number; y: number; scale: number };
export type Rect = { x: number; y: number; width: number; height: number };
export type Size = { width: number; height: number };
export type Insets = { top?: number; right?: number; bottom?: number; left?: number };

export const CAMERA_ZOOM = { min: 0.25, max: 2, step: 0.1 } as const;

export const clampScale = (scale: number): number =>
  Math.min(CAMERA_ZOOM.max, Math.max(CAMERA_ZOOM.min, Math.round(scale * 100) / 100));

function usableBox(viewport: Size, insets: Insets = {}) {
  const left = insets.left ?? 0;
  const right = insets.right ?? 0;
  const top = insets.top ?? 0;
  const bottom = insets.bottom ?? 0;
  return {
    left,
    top,
    width: Math.max(0, viewport.width - left - right),
    height: Math.max(0, viewport.height - top - bottom),
  };
}

/** Fit `content` centered inside `viewport` (minus `insets` and `padding`), never exceeding 100% scale. */
export function fitRect(content: Rect, viewport: Size, padding = 24, insets?: Insets): Camera {
  if (content.width <= 0 || content.height <= 0 || viewport.width <= 0 || viewport.height <= 0) {
    return { x: 0, y: 0, scale: 1 };
  }
  const box = usableBox(viewport, insets);
  const availW = Math.max(1, box.width - padding * 2);
  const availH = Math.max(1, box.height - padding * 2);
  const raw = Math.min(1, availW / content.width, availH / content.height);
  const scale = clampScale(Math.floor(raw * 100 + 1e-6) / 100);
  const x = box.left + (box.width - content.width * scale) / 2 - content.x * scale;
  const y = box.top + (box.height - content.height * scale) / 2 - content.y * scale;
  return { x, y, scale };
}

/** Zoom to `nextScale` while keeping the canvas point under `anchor` stationary in viewport space. */
export function zoomAt(camera: Camera, nextScale: number, anchor: { x: number; y: number }): Camera {
  const scale = clampScale(nextScale);
  if (scale === camera.scale) return camera;
  const worldX = (anchor.x - camera.x) / camera.scale;
  const worldY = (anchor.y - camera.y) / camera.scale;
  return {
    x: anchor.x - worldX * scale,
    y: anchor.y - worldY * scale,
    scale,
  };
}

/** Center `target` in the unobstructed viewport area; lifts scale to 1.0 when currently below `minScale` (default 0.9). */
export function centerOnRect(
  target: Rect,
  viewport: Size,
  currentScale: number,
  opts: { minScale?: number; insets?: Insets } = {},
): Camera {
  if (viewport.width <= 0 || viewport.height <= 0) return { x: 0, y: 0, scale: clampScale(currentScale) };
  const minScale = opts.minScale ?? 0.9;
  const scale = clampScale(currentScale < minScale ? 1 : currentScale);
  const box = usableBox(viewport, opts.insets);
  const cx = target.x + target.width / 2;
  const cy = target.y + target.height / 2;
  return {
    x: box.left + box.width / 2 - cx * scale,
    y: box.top + box.height / 2 - cy * scale,
    scale,
  };
}

/** Smallest bounding rectangle enclosing all `rects`, or `null` when empty. */
export function boundsOf(rects: readonly Rect[]): Rect | null {
  if (rects.length === 0) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const r of rects) {
    minX = Math.min(minX, r.x);
    minY = Math.min(minY, r.y);
    maxX = Math.max(maxX, r.x + r.width);
    maxY = Math.max(maxY, r.y + r.height);
  }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/beads/canvasCamera.test.ts`
Expected: PASS (5 tests).

---

### Task 2: Dependency Chain & Direct Neighbor Helpers (`graph.ts`, `laneGraph.ts`, `lanes.ts`)

**Files:**
- Modify: `frontend/src/features/beads/graph.ts:305-313`
- Modify: `frontend/src/features/beads/laneGraph.ts:520-541`
- Modify: `frontend/src/features/beads/lanes.ts:305-324`
- Test: `frontend/src/features/beads/graph.test.ts`
- Test: `frontend/src/features/beads/laneGraph.test.ts`
- Test: `frontend/src/features/beads/lanes.test.ts`

**Interfaces:**
- Produces:
  - `graph.ts`: `export function graphNeighbors(graph: Graph, id: string): { blockers: BeadSummary[]; dependents: BeadSummary[] }`
  - `laneGraph.ts`: `export function laneGraphNeighbors(graph: LaneGraph, id: string): { blockers: BeadSummary[]; dependents: BeadSummary[] }`
  - `lanes.ts`: `export function laneBoardChain(board: LaneBoard, id: string): { nodes: Set<string>; arrows: Set<string>; markers: Set<string>; blockers: BeadSummary[]; dependents: BeadSummary[] }` (where arrow key is `` `${a.from}>${a.to}>${a.gate?.id ?? ""}` `` and marker key is `` `${m.gate.id}>${m.to}` ``)

- [ ] **Step 1: Write failing tests in `graph.test.ts`, `laneGraph.test.ts`, and `lanes.test.ts`**

Append to `frontend/src/features/beads/graph.test.ts`:
```ts
describe("graphNeighbors", () => {
  it("returns direct blockers and dependents of a node without duplicates", () => {
    const g = scopeGraph(
      [
        bead("e", { issue_type: "epic" }),
        bead("a", { parent: "e" }),
        bead("b", { parent: "e", blocked_by: ["a"] }),
        bead("c", { parent: "e", blocked_by: ["b"] }),
      ],
      "e",
      { onlyLinked: false },
    );
    const n = graphNeighbors(g, "b");
    expect(n.blockers.map((b) => b.id)).toEqual(["a"]);
    expect(n.dependents.map((b) => b.id)).toEqual(["c"]);
  });
});
```

Append to `frontend/src/features/beads/laneGraph.test.ts`:
```ts
describe("laneGraphNeighbors", () => {
  it("returns direct upstream blockers and downstream dependents in lane graph", () => {
    const g = laneGraph(e12, E12, new Set(e12.map((b) => b.id)), new Date("2026-11-20T10:00:00Z"));
    const n = laneGraphNeighbors(g, `${E12}.4`);
    expect(n.blockers.map((b) => b.id).sort()).toEqual([`${E12}.2`, `${E12}.3`]);
    expect(n.dependents).toEqual([]);
  });
});
```

Append to `frontend/src/features/beads/lanes.test.ts`:
```ts
describe("laneBoardChain", () => {
  it("returns transitive chain, arrow keys, gate marker keys, and direct neighbors", () => {
    const board = lanesOf(e12, E12, new Set(tracks.map((t) => t.id)), new Date("2026-11-20T10:00:00Z"));
    const chain = laneBoardChain(board, `${E12}.4`);
    expect([...chain.nodes].sort()).toEqual([`${E12}.1`, `${E12}.2`, `${E12}.3`, `${E12}.4`]);
    expect(chain.blockers.map((b) => b.id).sort()).toEqual([`${E12}.2`, `${E12}.3`]);
    expect(chain.dependents).toEqual([]);
    expect(chain.arrows.size).toBeGreaterThanOrEqual(3);
    expect(chain.markers.size).toBeGreaterThanOrEqual(2);
  });

  it("handles cycles without infinite loops", () => {
    const ep = bead("cyc", { issue_type: "epic" });
    const x = bead("cyc.1", { parent: "cyc", lane: "a", blocked_by: ["cyc.2"] });
    const y = bead("cyc.2", { parent: "cyc", lane: "b", blocked_by: ["cyc.1"] });
    const board = lanesOf([ep, x, y], "cyc", new Set(["cyc.1", "cyc.2"]), new Date("2026-11-20T10:00:00Z"));
    const chain = laneBoardChain(board, "cyc.1");
    expect([...chain.nodes].sort()).toEqual(["cyc.1", "cyc.2"]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/beads/graph.test.ts src/features/beads/laneGraph.test.ts src/features/beads/lanes.test.ts`
Expected: FAIL — `graphNeighbors`, `laneGraphNeighbors`, `laneBoardChain` are not exported.

- [ ] **Step 3: Implement the three helpers**

In `frontend/src/features/beads/graph.ts` right after `chainOf`:
```ts
/** Direct upstream blockers and downstream dependents of `id` in `graph`. */
export function graphNeighbors(graph: Graph, id: string): { blockers: BeadSummary[]; dependents: BeadSummary[] } {
  const byId = new Map(graph.nodes.map((n) => [n.bead.id, n.bead]));
  const blockerIds = new Set<string>();
  const dependentIds = new Set<string>();
  for (const e of graph.edges) {
    if (e.to === id && byId.has(e.from)) blockerIds.add(e.from);
    if (e.from === id && byId.has(e.to)) dependentIds.add(e.to);
  }
  return {
    blockers: [...blockerIds].map((k) => byId.get(k)!),
    dependents: [...dependentIds].map((k) => byId.get(k)!),
  };
}
```

In `frontend/src/features/beads/laneGraph.ts` right after `laneGraphChain`:
```ts
/** Direct upstream blockers and downstream dependents of `id` in a `LaneGraph`. */
export function laneGraphNeighbors(graph: LaneGraph, id: string): { blockers: BeadSummary[]; dependents: BeadSummary[] } {
  const byId = new Map(graph.cards.map((c) => [c.bead.id, c.bead]));
  const blockerIds = new Set<string>();
  const dependentIds = new Set<string>();
  for (const a of graph.arrows) {
    if (a.to === id && byId.has(a.from)) blockerIds.add(a.from);
    if (a.from === id && byId.has(a.to)) dependentIds.add(a.to);
  }
  return {
    blockers: [...blockerIds].map((k) => byId.get(k)!),
    dependents: [...dependentIds].map((k) => byId.get(k)!),
  };
}
```

In `frontend/src/features/beads/lanes.ts` at the end of the file:
```ts
export const laneArrowKey = (arrow: Pick<LaneArrow, "from" | "to" | "gate">) => `${arrow.from}>${arrow.to}>${arrow.gate?.id ?? ""}`;
export const laneMarkerKey = (marker: Pick<LaneMarker, "gate" | "to">) => `${marker.gate.id}>${marker.to}`;

/** The card, its full upstream/downstream dependency chain, active arrow/marker keys, and direct neighbors. */
export function laneBoardChain(
  board: LaneBoard,
  id: string,
): {
  nodes: Set<string>;
  arrows: Set<string>;
  markers: Set<string>;
  blockers: BeadSummary[];
  dependents: BeadSummary[];
} {
  const byId = new Map(board.rows.flatMap((r) => r.cards.map((c) => [c.bead.id, c.bead] as const)));
  const reach = (forward: boolean) => {
    const seen = new Set([id]);
    for (const todo = [id]; todo.length > 0; ) {
      const at = todo.pop();
      for (const a of board.arrows) {
        const [near, far] = forward ? [a.from, a.to] : [a.to, a.from];
        if (near === at && !seen.has(far)) {
          seen.add(far);
          todo.push(far);
        }
      }
    }
    return seen;
  };
  const up = reach(false);
  const down = reach(true);
  const nodes = new Set([...up, ...down]);
  const hotArrows = board.arrows.filter((a) => (up.has(a.from) && up.has(a.to)) || (down.has(a.from) && down.has(a.to)));
  const arrows = new Set(hotArrows.map(laneArrowKey));
  const hotGateTargets = new Set(hotArrows.flatMap((a) => (a.gate === null ? [] : [`${a.gate.id}>${a.to}`])));
  const markers = new Set(
    board.markers
      .filter((m) => hotGateTargets.has(laneMarkerKey(m)) || (m.to === id && !board.arrows.some((a) => a.gate?.id === m.gate.id && a.to === m.to)))
      .map(laneMarkerKey),
  );
  const blockerIds = new Set<string>();
  const dependentIds = new Set<string>();
  for (const a of board.arrows) {
    if (a.to === id && byId.has(a.from)) blockerIds.add(a.from);
    if (a.from === id && byId.has(a.to)) dependentIds.add(a.to);
  }
  return {
    nodes,
    arrows,
    markers,
    blockers: [...blockerIds].map((k) => byId.get(k)!),
    dependents: [...dependentIds].map((k) => byId.get(k)!),
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/beads/graph.test.ts src/features/beads/laneGraph.test.ts src/features/beads/lanes.test.ts`
Expected: PASS.

---

### Task 3: Visual Isolation Tones & Floating Details Drawer (`focusTone.ts`, `GraphNode.tsx`, `LaneBox.tsx`, `DetailsPanel.tsx`)

**Files:**
- Create: `frontend/src/features/beads/focusTone.ts`
- Modify: `frontend/src/features/beads/GraphNode.tsx:12-52`
- Modify: `frontend/src/features/beads/LaneBox.tsx:10-25`
- Modify: `frontend/src/features/beads/DetailsPanel.tsx:8-38`
- Test: `frontend/src/features/beads/GraphNode.test.tsx`
- Test: `frontend/src/features/beads/LaneBox.test.tsx`
- Test: `frontend/src/features/beads/DetailsPanel.test.tsx`

**Interfaces:**
- Produces:
  - `focusTone.ts`:
    - `export type FocusTone = "none" | "related" | "dim" | "blur" | "focused"`
    - `export type SurfaceTone = "none" | "dim" | "blur"`
    - `export type FocusNeighbor = { id: string; title: string; state: string }`
    - `export function nodeTone(id: string, selected: string, focused: boolean, chainNodes: ReadonlySet<string> | null): FocusTone`
    - `export function surfaceTone(related: boolean, active: boolean, focused: boolean): SurfaceTone`
    - `export function surfaceToneClass(tone: SurfaceTone): string`
  - `GraphNodeButton`: adds optional `tone?: FocusTone` prop (falls back to `dimmed ? "dim" : "none"` when omitted), sets `data-focus-tone={resolvedTone}` and keeps `data-dimmed={resolvedTone === "dim" || resolvedTone === "blur"}`.
  - `LaneBox`: adds optional `tone?: SurfaceTone` prop, sets `data-focus-tone={tone}`.
  - `DetailsPanel`: adds optional `floating?: boolean` and `focusAction?: { active: boolean; onToggle: () => void }` props.

- [ ] **Step 1: Write failing tests in `GraphNode.test.tsx`, `LaneBox.test.tsx`, and `DetailsPanel.test.tsx`**

Append to `frontend/src/features/beads/GraphNode.test.tsx`:
```tsx
describe("GraphNodeButton focus tones", () => {
  const mkNode = () => ({
    bead: bead("e-1", { status: "open" }),
    external: false,
    layer: 0,
    order: 0,
    group: "layer" as const,
    hasKids: false,
    counts: { done: 0, inProgress: 0, blocked: 0, ready: 0, deferred: 0 },
  });

  it("applies blur and heavy fade when tone is blur, soft dim when dim, and identity ring only when focused", () => {
    const { rerender } = render(<GraphNodeButton node={mkNode()} at={{ x: 0, y: 0 }} selected={false} dimmed={false} tone="blur" tabStop choose={fakeChoose()} />);
    const btn = screen.getByRole("button");
    expect(btn).toHaveAttribute("data-focus-tone", "blur");
    expect(btn).toHaveAttribute("data-dimmed", "true");
    expect(btn.className).toContain("opacity-15");
    expect(btn.className).toContain("blur-[2px]");

    rerender(<GraphNodeButton node={mkNode()} at={{ x: 0, y: 0 }} selected dimmed={false} tone="focused" tabStop choose={fakeChoose()} />);
    expect(btn).toHaveAttribute("data-focus-tone", "focused");
    expect(btn).toHaveAttribute("data-dimmed", "false");
    expect(btn).toHaveClass("ring-2", "ring-identity");
  });
});
```

Append to `frontend/src/features/beads/LaneBox.test.tsx`:
```tsx
  it("dims or blurs a lane box according to tone", () => {
    const { rerender } = render(<LaneBox box={sampleBox} tone="dim" />);
    const boxEl = screen.getByRole("region", { name: /^Lane / });
    expect(boxEl).toHaveAttribute("data-focus-tone", "dim");
    expect(boxEl.className).toContain("opacity-40");

    rerender(<LaneBox box={sampleBox} tone="blur" />);
    expect(boxEl).toHaveAttribute("data-focus-tone", "blur");
    expect(boxEl.className).toContain("opacity-15");
    expect(boxEl.className).toContain("blur-[2px]");
  });
```
*(Read `LaneBox.test.tsx` first during execution to use its existing fixture variable instead of `sampleBox`.)*

Append to `frontend/src/features/beads/DetailsPanel.test.tsx`:
```tsx
  it("supports floating drawer mode and Focus toggle button", async () => {
    const onToggle = vi.fn();
    render(
      <DetailsPanel
        project="p"
        id="b-1"
        floating
        focusAction={{ active: false, onToggle }}
        onClose={vi.fn()}
      />,
    );
    const aside = screen.getByRole("complementary", { name: "Bead details" });
    expect(aside.className).toContain("shadow-lg");
    const focusBtn = screen.getByRole("button", { name: "Focus in graph" });
    await userEvent.click(focusBtn);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/beads/GraphNode.test.tsx src/features/beads/LaneBox.test.tsx src/features/beads/DetailsPanel.test.tsx`
Expected: FAIL — `tone`, `floating`, and `focusAction` not yet implemented.

- [ ] **Step 3: Create `focusTone.ts` and update `GraphNode.tsx`, `LaneBox.tsx`, and `DetailsPanel.tsx`**

Create `frontend/src/features/beads/focusTone.ts`:
```ts
export type FocusTone = "none" | "related" | "dim" | "blur" | "focused";
export type SurfaceTone = "none" | "dim" | "blur";
export type FocusNeighbor = { id: string; title: string; state: string };

export function nodeTone(
  id: string,
  selected: string,
  focused: boolean,
  chainNodes: ReadonlySet<string> | null,
): FocusTone {
  if (chainNodes === null) return "none";
  if (focused && id === selected) return "focused";
  if (chainNodes.has(id)) return "related";
  return focused ? "blur" : "dim";
}

export function surfaceTone(related: boolean, active: boolean, focused: boolean): SurfaceTone {
  if (!active || related) return "none";
  return focused ? "blur" : "dim";
}

export function surfaceToneClass(tone: SurfaceTone): string {
  if (tone === "blur") return "opacity-15 blur-[2px]";
  if (tone === "dim") return "opacity-40";
  return "";
}
```

Update `frontend/src/features/beads/GraphNode.tsx`:
- Add optional `tone?: FocusTone` prop.
- Compute `const resolvedTone: FocusTone = tone ?? (dimmed ? "dim" : "none");` and `const isDimmed = resolvedTone === "dim" || resolvedTone === "blur";`
- Set `data-dimmed={isDimmed}` and `data-focus-tone={resolvedTone}`.
- Update classes on `<button>`:
```tsx
      className={cn(
        "absolute flex flex-col justify-center overflow-hidden gap-0.5 rounded border px-2 text-left text-xs transition-[opacity,filter,box-shadow] motion-reduce:transition-none",
        (node.external || gate !== null) && "border-dashed",
        node.external && resolvedTone === "none" && "opacity-60",
        resolvedTone === "dim" && "opacity-40",
        resolvedTone === "blur" && "opacity-15 blur-[2px]",
        resolvedTone === "focused" && "z-10 ring-2 ring-identity shadow-md",
        selected ? "bg-identity-wash shadow-[inset_3px_0_0_var(--identity)]" : "bg-card",
      )}
```

Update `frontend/src/features/beads/LaneBox.tsx`:
- Add optional `tone?: SurfaceTone` (`default = "none"`), `data-focus-tone={tone}`, and append `"transition-[opacity,filter] motion-reduce:transition-none"` + `surfaceToneClass(tone)` to `className`.

Update `frontend/src/features/beads/DetailsPanel.tsx`:
- Import `Crosshair` from `lucide-react`.
- Add optional `floating?: boolean` and `focusAction?: { active: boolean; onToggle: () => void }` props.
- When `floating` is true, render the `<aside>` with `"min-w-0 h-full overflow-y-auto rounded-lg border bg-card/95 p-3 shadow-lg backdrop-blur-sm"` (no `hidden lg:block` so it also works cleanly on medium screens inside the canvas overlay); otherwise keep `"hidden min-w-0 rounded border p-3 lg:block"` + `SIDE_PANEL`.
- In the top bar next to Close button, when `focusAction !== undefined`, render:
```tsx
<Button
  variant={focusAction.active ? "secondary" : "outline"}
  size="sm"
  aria-pressed={focusAction.active}
  aria-label={focusAction.active ? "Exit focus" : "Focus in graph"}
  onClick={focusAction.onToggle}
  className="h-8 gap-1.5 px-2.5 text-xs"
>
  <Crosshair aria-hidden className="size-3.5" />
  {focusAction.active ? "Focused" : "Focus"}
</Button>
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/beads/GraphNode.test.tsx src/features/beads/LaneBox.test.tsx src/features/beads/DetailsPanel.test.tsx`
Expected: PASS.

---

### Task 4: Camera Interaction Hook (`useCanvasCamera.ts`)

**Files:**
- Create: `frontend/src/features/beads/useCanvasCamera.ts`
- Test: `frontend/src/features/beads/useCanvasCamera.test.tsx`

**Interfaces:**
- Consumes: `canvasCamera.ts` (`Camera`, `CAMERA_ZOOM`, `Insets`, `Rect`, `Size`, `boundsOf`, `centerOnRect`, `clampScale`, `fitRect`, `zoomAt`)
- Produces:
  - `export function useCanvasCamera(opts: { contentSize: Size; expanded: boolean; resetKey: string; leftRailWidth?: (scale: number) => number; rightInset?: number })` returning:
    - `boxRef: RefObject<HTMLDivElement | null>`
    - `camera: Camera`
    - `panning: boolean`
    - `spacePan: boolean`
    - `animated: boolean`
    - `wasDragRef: RefObject<boolean>` (true when last pointer sequence dragged `>= 4px`, so canvas background clicks don't misfire)
    - `zoomIn: () => void`
    - `zoomOut: () => void`
    - `resetZoom: () => void`
    - `fitAll: () => void`
    - `focusOn: (target: Rect, insets?: Insets) => void`
    - `fitBounds: (rects: readonly Rect[], insets?: Insets) => void`
    - `handlers: { onPointerDown; onPointerMove; onPointerUp; onPointerCancel }`

- [ ] **Step 1: Write failing tests in `frontend/src/features/beads/useCanvasCamera.test.tsx`**

```tsx
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useCanvasCamera } from "./useCanvasCamera";

function Harness({ expanded = false, resetKey = "a" }: { expanded?: boolean; resetKey?: string }) {
  const cam = useCanvasCamera({ contentSize: { width: 400, height: 200 }, expanded, resetKey });
  return (
    <div>
      <div
        ref={cam.boxRef}
        data-testid="box"
        data-panning={String(cam.panning)}
        data-animated={String(cam.animated)}
        {...cam.handlers}
      >
        <button type="button" data-node="n1">
          Node 1
        </button>
      </div>
      <output data-testid="state">{`${Math.round(cam.camera.x)},${Math.round(cam.camera.y)},${Math.round(cam.camera.scale * 100)}`}</output>
      <button type="button" onClick={cam.zoomIn}>in</button>
      <button type="button" onClick={cam.zoomOut}>out</button>
      <button type="button" onClick={cam.resetZoom}>reset</button>
      <button type="button" onClick={cam.fitAll}>fit</button>
      <button type="button" onClick={() => cam.focusOn({ x: 300, y: 100, width: 100, height: 60 })}>focus</button>
    </div>
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("useCanvasCamera", () => {
  it("fits content on open and zooms inline only with Ctrl/Cmd, expanded with plain wheel", () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
    const { rerender } = render(<Harness expanded={false} />);
    expect(screen.getByTestId("state")).toHaveTextContent("300,200,100");

    const box = screen.getByTestId("box");
    // plain wheel inline is NOT prevented (page scrolls)
    expect(fireEvent.wheel(box, { deltaY: -100 })).toBe(true);
    expect(screen.getByTestId("state")).toHaveTextContent(",100");

    // Ctrl+wheel inline zooms
    expect(fireEvent.wheel(box, { deltaY: -100, ctrlKey: true, clientX: 500, clientY: 300 })).toBe(false);
    expect(screen.getByTestId("state")).toHaveTextContent(",110");

    // Plain wheel in expanded mode zooms directly
    rerender(<Harness expanded />);
    expect(fireEvent.wheel(box, { deltaY: -100, clientX: 500, clientY: 300 })).toBe(false);
    expect(screen.getByTestId("state")).toHaveTextContent(",120");
  });

  it("drags empty canvas after 4px threshold and leaves node clicks untouched", () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
    render(<Harness />);
    const box = screen.getByTestId("box");
    fireEvent.pointerDown(box, { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(box, { pointerId: 1, clientX: 150, clientY: 130 });
    expect(box).toHaveAttribute("data-panning", "true");
    expect(screen.getByTestId("state")).toHaveTextContent("350,230,100");
    fireEvent.pointerUp(box, { pointerId: 1, clientX: 150, clientY: 130 });
    expect(box).toHaveAttribute("data-panning", "false");
  });

  it("focusOn smoothly centers on target rect", () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "focus" }));
    expect(screen.getByTestId("state")).toHaveTextContent("150,170,100");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/beads/useCanvasCamera.test.tsx`
Expected: FAIL — cannot resolve `./useCanvasCamera`.

- [ ] **Step 3: Implement `frontend/src/features/beads/useCanvasCamera.ts`**

```ts
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  boundsOf,
  CAMERA_ZOOM,
  centerOnRect,
  clampScale,
  fitRect,
  zoomAt,
  type Camera,
  type Insets,
  type Rect,
  type Size,
} from "./canvasCamera";

const DRAG_THRESHOLD = 4;

const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

const reducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useCanvasCamera({
  contentSize,
  expanded,
  resetKey,
  leftRailWidth,
  rightInset = 0,
}: {
  contentSize: Size;
  expanded: boolean;
  resetKey: string;
  leftRailWidth?: (scale: number) => number;
  rightInset?: number;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, scale: 1 });
  const [panning, setPanning] = useState(false);
  const [spacePan, setSpacePan] = useState(false);
  const [animated, setAnimated] = useState(false);
  const animTimer = useRef<number | null>(null);
  const wasDragRef = useRef(false);
  const dragRef = useRef<{ pointerId: number; startX: number; startY: number; camX: number; camY: number; moved: boolean } | null>(null);
  const contentRef = useRef(contentSize);
  const railRef = useRef(leftRailWidth);
  const rightRef = useRef(rightInset);
  contentRef.current = contentSize;
  railRef.current = leftRailWidth;
  rightRef.current = rightInset;

  const viewportSize = useCallback((): Size => {
    const el = boxRef.current;
    return el === null ? { width: 0, height: 0 } : { width: el.clientWidth, height: el.clientHeight };
  }, []);

  const triggerAnim = useCallback(() => {
    if (reducedMotion()) {
      setAnimated(false);
      return;
    }
    setAnimated(true);
    if (animTimer.current !== null) window.clearTimeout(animTimer.current);
    animTimer.current = window.setTimeout(() => {
      setAnimated(false);
      animTimer.current = null;
    }, 240);
  }, []);

  useEffect(() => () => {
    if (animTimer.current !== null) window.clearTimeout(animTimer.current);
  }, []);

  const computeFit = useCallback((animate: boolean) => {
    const vp = viewportSize();
    const content = contentRef.current;
    const baseInsets: Insets = { right: rightRef.current };
    const first = fitRect({ x: 0, y: 0, width: content.width, height: content.height }, vp, 24, baseInsets);
    const railW = railRef.current?.(first.scale) ?? 0;
    const next =
      railW > 0
        ? fitRect({ x: 0, y: 0, width: content.width, height: content.height }, vp, 24, { ...baseInsets, left: railW })
        : first;
    if (animate) triggerAnim();
    setCamera(next);
  }, [triggerAnim, viewportSize]);

  // Fit whenever the scope/resetKey changes (initial mount included)
  useLayoutEffect(() => {
    computeFit(false);
  }, [resetKey, computeFit]);

  const zoomStep = useCallback(
    (delta: number) => {
      const vp = viewportSize();
      const anchor = { x: vp.width / 2, y: vp.height / 2 };
      setAnimated(false);
      setCamera((c) => zoomAt(c, clampScale(c.scale + delta), anchor));
    },
    [viewportSize],
  );

  const zoomIn = useCallback(() => zoomStep(CAMERA_ZOOM.step), [zoomStep]);
  const zoomOut = useCallback(() => zoomStep(-CAMERA_ZOOM.step), [zoomStep]);

  const resetZoom = useCallback(() => {
    const vp = viewportSize();
    const anchor = { x: vp.width / 2, y: vp.height / 2 };
    triggerAnim();
    setCamera((c) => zoomAt(c, 1, anchor));
  }, [triggerAnim, viewportSize]);

  const fitAll = useCallback(() => computeFit(true), [computeFit]);

  const focusOn = useCallback(
    (target: Rect, insets?: Insets) => {
      const vp = viewportSize();
      triggerAnim();
      setCamera((c) => {
        const nextScale = clampScale(c.scale < 0.9 ? 1 : c.scale);
        const merged: Insets = {
          left: insets?.left ?? railRef.current?.(nextScale) ?? 0,
          right: insets?.right ?? rightRef.current,
          top: insets?.top,
          bottom: insets?.bottom,
        };
        return centerOnRect(target, vp, c.scale, { minScale: 0.9, insets: merged });
      });
    },
    [triggerAnim, viewportSize],
  );

  const fitBounds = useCallback(
    (rects: readonly Rect[], insets?: Insets) => {
      const bounds = boundsOf(rects);
      if (bounds === null) return;
      const vp = viewportSize();
      triggerAnim();
      const base: Insets = { right: insets?.right ?? rightRef.current, top: insets?.top, bottom: insets?.bottom };
      const first = fitRect(bounds, vp, 48, base);
      const left = insets?.left ?? railRef.current?.(first.scale) ?? 0;
      setCamera(left > 0 ? fitRect(bounds, vp, 48, { ...base, left }) : first);
    },
    [triggerAnim, viewportSize],
  );

  // Context-smart wheel zoom: inline requires Ctrl/Cmd; expanded zooms on plain wheel.
  useEffect(() => {
    const el = boxRef.current;
    if (el === null) return;
    const onWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      if (!expanded && !event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const rect = el.getBoundingClientRect();
      const anchor = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      const delta =
        Math.abs(event.deltaY) < 10 ? -event.deltaY * 0.01 : event.deltaY < 0 ? CAMERA_ZOOM.step : -CAMERA_ZOOM.step;
      setAnimated(false);
      setCamera((c) => zoomAt(c, c.scale + delta, anchor));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [expanded]);

  // Hold Space for temporary hand-pan mode
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat || isEditable(event.target)) return;
      const el = boxRef.current;
      if (el === null || (!expanded && !el.contains(document.activeElement))) return;
      event.preventDefault();
      setSpacePan(true);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space") setSpacePan(false);
    };
    const onBlur = () => setSpacePan(false);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [expanded]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const isMiddle = event.button === 1;
    const isPrimary = event.button === 0;
    if (!isMiddle && !isPrimary) return;
    const target = event.target instanceof Element ? event.target : null;
    if (isPrimary && !spacePan && target?.closest("button, a, input, select, textarea, [data-canvas-ui]") !== null) {
      return;
    }
    if (isMiddle) event.preventDefault();
    wasDragRef.current = false;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      camX: camera.x,
      camY: camera.y,
      moved: false,
    };
    if (typeof event.currentTarget.setPointerCapture === "function") {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // jsdom / synthetic pointer events may not support capture
      }
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag === null || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!drag.moved) {
      drag.moved = true;
      wasDragRef.current = true;
      setAnimated(false);
      setPanning(true);
    }
    setCamera((c) => ({ ...c, x: drag.camX + dx, y: drag.camY + dy }));
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag === null || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setPanning(false);
    if (typeof event.currentTarget.releasePointerCapture === "function") {
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // ignore
      }
    }
  };

  return {
    boxRef,
    camera,
    panning,
    spacePan,
    animated,
    wasDragRef,
    zoomIn,
    zoomOut,
    resetZoom,
    fitAll,
    focusOn,
    fitBounds,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
    },
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/beads/useCanvasCamera.test.tsx`
Expected: PASS.

---

### Task 5: Floating Controls, Quick-Jump & Focus Banner (`CanvasControls.tsx`, `NodeJump.tsx`, `FocusBanner.tsx`)

**Files:**
- Create: `frontend/src/features/beads/CanvasControls.tsx`
- Create: `frontend/src/features/beads/NodeJump.tsx`
- Create: `frontend/src/features/beads/FocusBanner.tsx`
- Test: `frontend/src/features/beads/NodeJump.test.tsx`
- Test: `frontend/src/features/beads/FocusBanner.test.tsx`

**Interfaces:**
- Consumes: `FocusNeighbor` from `focusTone.ts`, `Rect` from `canvasCamera.ts`
- Produces:
  - `export type CanvasNodeItem = { id: string; title: string; lane: string | null; rect: Rect }`
  - `CanvasControls({ scale, hasSelection, focused, expanded, onOut, onIn, onResetZoom, onFit, onToggleFocus, onToggleExpand })`
  - `NodeJump({ nodes, open, onOpenChange, onPick, leftOffset })`
  - `FocusBanner({ beadId, title, blockers, dependents, onJump, onFitChain, onExit })`

- [ ] **Step 1: Write failing tests in `NodeJump.test.tsx` and `FocusBanner.test.tsx`**

Create `frontend/src/features/beads/NodeJump.test.tsx`:
```tsx
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NodeJump } from "./NodeJump";

afterEach(cleanup);

const nodes = [
  { id: "ex-1", title: "Build auth API", lane: "be", rect: { x: 0, y: 0, width: 184, height: 64 } },
  { id: "ex-2", title: "Login form", lane: "fe", rect: { x: 200, y: 0, width: 184, height: 64 } },
];

describe("NodeJump", () => {
  it("filters nodes by id, title, or lane and invokes onPick on click or Enter", async () => {
    const onPick = vi.fn();
    const onOpenChange = vi.fn();
    render(<NodeJump nodes={nodes} open onOpenChange={onOpenChange} onPick={onPick} />);
    const input = screen.getByRole("combobox", { name: "Jump to node" });
    await userEvent.type(input, "login");
    expect(screen.getByText("Login form")).toBeInTheDocument();
    expect(screen.queryByText("Build auth API")).toBeNull();
    await userEvent.keyboard("{Enter}");
    expect(onPick).toHaveBeenCalledWith("ex-2");
  });
});
```

Create `frontend/src/features/beads/FocusBanner.test.tsx`:
```tsx
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FocusBanner } from "./FocusBanner";

afterEach(cleanup);

describe("FocusBanner", () => {
  it("shows focused bead, upstream/downstream counts, quick-hop menus, Fit chain, and Exit focus", async () => {
    const onJump = vi.fn();
    const onFitChain = vi.fn();
    const onExit = vi.fn();
    render(
      <FocusBanner
        beadId="ex-2"
        title="Build UI"
        blockers={[{ id: "ex-1", title: "Auth API", state: "Done" }]}
        dependents={[{ id: "ex-3", title: "QA suite", state: "Blocked" }]}
        onJump={onJump}
        onFitChain={onFitChain}
        onExit={onExit}
      />,
    );
    expect(screen.getByText("ex-2")).toBeInTheDocument();
    expect(screen.getByText("Build UI")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /1 upstream/i }));
    await userEvent.click(screen.getByRole("button", { name: /ex-1/ }));
    expect(onJump).toHaveBeenCalledWith("ex-1");

    await userEvent.click(screen.getByRole("button", { name: "Fit chain" }));
    expect(onFitChain).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole("button", { name: "Exit focus" }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/beads/NodeJump.test.tsx src/features/beads/FocusBanner.test.tsx`
Expected: FAIL — modules not found.

- [ ] **Step 3: Implement `CanvasControls.tsx`, `NodeJump.tsx`, and `FocusBanner.tsx`**

Create `frontend/src/features/beads/CanvasControls.tsx`:
```tsx
import { Crosshair, Maximize2, Minimize2, Minus, Plus, Scan } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Floating bottom-center Miro/n8n-style toolbar for Graph and Lanes canvases. */
export function CanvasControls({
  scale,
  hasSelection,
  focused,
  expanded,
  onOut,
  onIn,
  onResetZoom,
  onFit,
  onToggleFocus,
  onToggleExpand,
}: {
  scale: number;
  hasSelection: boolean;
  focused: boolean;
  expanded: boolean;
  onOut: () => void;
  onIn: () => void;
  onResetZoom: () => void;
  onFit: () => void;
  onToggleFocus: () => void;
  onToggleExpand: () => void;
}) {
  return (
    <div
      data-canvas-ui
      className="pointer-events-auto flex items-center gap-1 rounded-lg border bg-card/95 p-1 shadow-md backdrop-blur-sm"
    >
      <div role="group" aria-label="Zoom" className="flex items-center gap-1">
        <Button size="sm" variant="ghost" aria-label="Zoom out" onClick={onOut} className="size-8 p-0">
          <Minus aria-hidden className="size-4" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-label="Reset zoom to 100%"
          title="Reset zoom to 100%"
          onClick={onResetZoom}
          className="h-8 min-w-12 px-1.5 text-xs tabular-nums"
        >
          {`${Math.round(scale * 100)}%`}
        </Button>
        <Button size="sm" variant="ghost" aria-label="Zoom in" onClick={onIn} className="size-8 p-0">
          <Plus aria-hidden className="size-4" />
        </Button>
        <Button size="sm" variant="ghost" onClick={onFit} className="h-8 gap-1.5 px-2 text-xs">
          <Scan aria-hidden className="size-3.5" />
          Fit to view
        </Button>
      </div>
      <span aria-hidden className="mx-0.5 h-4 w-px bg-border" />
      <Button
        size="sm"
        variant={focused ? "secondary" : "ghost"}
        disabled={!hasSelection}
        aria-pressed={focused}
        onClick={onToggleFocus}
        title={hasSelection ? "Focus on selected node (F)" : "Select a node to focus"}
        className={cn("h-8 gap-1.5 px-2 text-xs", focused && "text-identity")}
      >
        <Crosshair aria-hidden className="size-3.5" />
        Focus
      </Button>
      <Button
        size="sm"
        variant="ghost"
        aria-label={expanded ? "Collapse canvas" : "Expand canvas"}
        title={expanded ? "Collapse canvas (E)" : "Expand canvas (E)"}
        onClick={onToggleExpand}
        className="h-8 gap-1.5 px-2 text-xs"
      >
        {expanded ? <Minimize2 aria-hidden className="size-3.5" /> : <Maximize2 aria-hidden className="size-3.5" />}
        {expanded ? "Collapse" : "Expand"}
      </Button>
    </div>
  );
}
```

Create `frontend/src/features/beads/NodeJump.tsx`:
```tsx
import { Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Rect } from "./canvasCamera";

export type CanvasNodeItem = {
  id: string;
  title: string;
  lane: string | null;
  rect: Rect;
};

/** Top-left quick node finder that selects, focuses, and pans directly to a matching node. */
export function NodeJump({
  nodes,
  open,
  onOpenChange,
  onPick,
  leftOffset = 0,
}: {
  nodes: readonly CanvasNodeItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (id: string) => void;
  leftOffset?: number;
}) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list =
      q === ""
        ? nodes
        : nodes.filter(
            (n) =>
              n.id.toLowerCase().includes(q) ||
              n.title.toLowerCase().includes(q) ||
              (n.lane?.toLowerCase().includes(q) ?? false),
          );
    return list.slice(0, 20);
  }, [nodes, query]);

  const clampedIndex = matches.length === 0 ? 0 : Math.min(activeIndex, matches.length - 1);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const pick = (id: string) => {
    onPick(id);
    setQuery("");
    setActiveIndex(0);
    onOpenChange(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onOpenChange(false);
      return;
    }
    if (event.key === "ArrowDown" && matches.length > 0) {
      event.preventDefault();
      setActiveIndex((i) => (i + 1) % matches.length);
      return;
    }
    if (event.key === "ArrowUp" && matches.length > 0) {
      event.preventDefault();
      setActiveIndex((i) => (i - 1 + matches.length) % matches.length);
      return;
    }
    if (event.key === "Enter" && matches[clampedIndex] !== undefined) {
      event.preventDefault();
      pick(matches[clampedIndex].id);
    }
  };

  return (
    <div
      data-canvas-ui
      style={{ left: leftOffset + 12 }}
      className="pointer-events-auto absolute top-3 z-20"
    >
      {!open ? (
        <Button
          size="sm"
          variant="outline"
          onClick={() => onOpenChange(true)}
          className="h-8 gap-1.5 bg-card/95 px-2.5 text-xs text-muted-foreground shadow-sm backdrop-blur-sm hover:text-foreground"
        >
          <Search aria-hidden className="size-3.5" />
          Jump to node
        </Button>
      ) : (
        <div className="w-72 max-w-[calc(100vw-2rem)] rounded-lg border bg-card/95 p-2 shadow-lg backdrop-blur-sm">
          <div className="flex items-center gap-1.5 rounded-md border bg-background px-2">
            <Search aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-label="Jump to node"
              aria-expanded={open}
              aria-controls="canvas-node-jump-list"
              placeholder="Filter by ID, title, or lane..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={onKeyDown}
              className="h-8 min-w-0 flex-1 border-0 bg-transparent text-xs outline-none"
            />
            <button
              type="button"
              aria-label="Close node jump"
              onClick={() => onOpenChange(false)}
              className="text-muted-foreground hover:text-foreground"
            >
              <X aria-hidden className="size-3.5" />
            </button>
          </div>
          <ul id="canvas-node-jump-list" role="listbox" className="mt-1.5 max-h-60 overflow-y-auto">
            {matches.length === 0 ? (
              <li className="px-2 py-2 text-xs text-muted-foreground">No matching nodes</li>
            ) : (
              matches.map((n, index) => (
                <li key={n.id} role="option" aria-selected={index === clampedIndex}>
                  <button
                    type="button"
                    onClick={() => pick(n.id)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs",
                      index === clampedIndex ? "bg-muted text-foreground" : "hover:bg-muted/60",
                    )}
                  >
                    <span className="shrink-0 font-mono text-muted-foreground">{n.id}</span>
                    <span className="min-w-0 flex-1 truncate font-medium">{n.title}</span>
                    {n.lane !== null && <span className="shrink-0 text-muted-foreground">{n.lane}</span>}
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
```

Create `frontend/src/features/beads/FocusBanner.tsx`:
```tsx
import { ArrowDownRight, ArrowUpLeft, Crosshair, Scan, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { FocusNeighbor } from "./focusTone";

/** Top-center floating status pill active during Focus mode with upstream/downstream quick-hop popovers. */
export function FocusBanner({
  beadId,
  title,
  blockers,
  dependents,
  onJump,
  onFitChain,
  onExit,
}: {
  beadId: string;
  title: string;
  blockers: readonly FocusNeighbor[];
  dependents: readonly FocusNeighbor[];
  onJump: (id: string) => void;
  onFitChain: () => void;
  onExit: () => void;
}) {
  const [menu, setMenu] = useState<"up" | "down" | null>(null);
  const items = menu === "up" ? blockers : menu === "down" ? dependents : [];

  return (
    <div
      data-canvas-ui
      role="status"
      aria-label="Focus mode"
      onKeyDown={(event) => {
        if (event.key === "Escape" && menu !== null) {
          event.stopPropagation();
          setMenu(null);
        }
      }}
      className="pointer-events-auto absolute top-3 left-1/2 z-20 flex max-w-[min(90vw,42rem)] -translate-x-1/2 flex-col items-center gap-1.5"
    >
      <div className="flex max-w-full flex-wrap items-center gap-1.5 rounded-lg border bg-card/95 px-2.5 py-1.5 text-xs shadow-md backdrop-blur-sm">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Crosshair aria-hidden className="size-3.5 shrink-0 text-identity" />
          <span className="shrink-0 font-mono text-muted-foreground">{beadId}</span>
          <span className="max-w-48 truncate font-medium text-foreground" title={title}>
            {title}
          </span>
        </span>
        <span aria-hidden className="h-3.5 w-px bg-border" />
        <Button
          size="sm"
          variant={menu === "up" ? "secondary" : "ghost"}
          disabled={blockers.length === 0}
          onClick={() => setMenu((m) => (m === "up" ? null : "up"))}
          className="h-6 gap-1 px-1.5 text-xs tabular-nums"
        >
          <ArrowUpLeft aria-hidden className="size-3" />
          {`${blockers.length} upstream`}
        </Button>
        <Button
          size="sm"
          variant={menu === "down" ? "secondary" : "ghost"}
          disabled={dependents.length === 0}
          onClick={() => setMenu((m) => (m === "down" ? null : "down"))}
          className="h-6 gap-1 px-1.5 text-xs tabular-nums"
        >
          <ArrowDownRight aria-hidden className="size-3" />
          {`${dependents.length} downstream`}
        </Button>
        <span aria-hidden className="h-3.5 w-px bg-border" />
        <Button size="sm" variant="ghost" onClick={onFitChain} className="h-6 gap-1 px-1.5 text-xs">
          <Scan aria-hidden className="size-3" />
          Fit chain
        </Button>
        <Button size="sm" variant="ghost" aria-label="Exit focus" onClick={onExit} className="h-6 gap-1 px-1.5 text-xs">
          <X aria-hidden className="size-3" />
          Exit
        </Button>
      </div>
      {menu !== null && items.length > 0 && (
        <ul className="max-h-56 w-72 overflow-y-auto rounded-lg border bg-card/95 p-1 shadow-lg backdrop-blur-sm">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  setMenu(null);
                  onJump(item.id);
                }}
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs hover:bg-muted"
              >
                <span className="shrink-0 font-mono text-muted-foreground">{item.id}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{item.title}</span>
                <span className="shrink-0 text-muted-foreground">{item.state}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/beads/NodeJump.test.tsx src/features/beads/FocusBanner.test.tsx`
Expected: PASS.

---

### Task 6: Shared Interactive Viewport Shell (`CanvasViewport.tsx`)

**Files:**
- Create: `frontend/src/features/beads/CanvasViewport.tsx`
- Test: `frontend/src/features/beads/CanvasViewport.test.tsx`

**Interfaces:**
- Consumes: `useCanvasCamera`, `CanvasControls`, `NodeJump`, `CanvasNodeItem`, `FocusBanner`, `FocusNeighbor`, `Camera`, `Rect`, `Size`
- Produces:
  - `export type FocusInfo = { beadId: string; title: string; blockers: readonly FocusNeighbor[]; dependents: readonly FocusNeighbor[]; chainRects: readonly Rect[] }`
  - `export function CanvasViewport(props)`

- [ ] **Step 1: Write failing tests in `frontend/src/features/beads/CanvasViewport.test.tsx`**

```tsx
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { CanvasViewport } from "./CanvasViewport";

afterEach(cleanup);

function Demo({ initialFocused = false, initialExpanded = false }: { initialFocused?: boolean; initialExpanded?: boolean }) {
  const [selected, setSelected] = useState("n1");
  const [focused, setFocused] = useState(initialFocused);
  const [expanded, setExpanded] = useState(initialExpanded);
  return (
    <CanvasViewport
      testId="graph-canvas"
      contentSize={{ width: 600, height: 300 }}
      resetKey="scope-1"
      nodes={[
        { id: "n1", title: "Alpha", lane: null, rect: { x: 20, y: 20, width: 184, height: 64 } },
        { id: "n2", title: "Beta", lane: null, rect: { x: 260, y: 20, width: 184, height: 64 } },
      ]}
      selected={selected}
      focused={focused}
      focusInfo={
        focused
          ? {
              beadId: selected,
              title: selected === "n1" ? "Alpha" : "Beta",
              blockers: [],
              dependents: [{ id: "n2", title: "Beta", state: "Ready" }],
              chainRects: [
                { x: 20, y: 20, width: 184, height: 64 },
                { x: 260, y: 20, width: 184, height: 64 },
              ],
            }
          : null
      }
      expanded={expanded}
      expandedTitle={<span>Scope Trail</span>}
      drawer={selected !== "" ? <aside aria-label="Bead details">Details {selected}</aside> : undefined}
      onExpandedChange={setExpanded}
      onFocusNode={(id) => {
        setSelected(id);
        setFocused(true);
      }}
      onExitFocus={() => setFocused(false)}
      onCloseDetails={() => setSelected("")}
    >
      <button type="button" data-node="n1" onClick={() => setSelected("n1")}>
        Alpha
      </button>
    </CanvasViewport>
  );
}

describe("CanvasViewport", () => {
  it("unwinds Escape cleanly in layers: NodeJump -> Focus -> Details -> Expand", async () => {
    render(<Demo initialFocused initialExpanded />);
    const canvas = screen.getByTestId("graph-canvas");
    expect(screen.getByRole("status", { name: "Focus mode" })).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "Bead details" })).toBeInTheDocument();
    expect(screen.getByText("Scope Trail")).toBeInTheDocument();

    // Open NodeJump first
    await userEvent.click(screen.getByRole("button", { name: "Jump to node" }));
    expect(screen.getByRole("combobox", { name: "Jump to node" })).toBeInTheDocument();

    // 1. Esc closes NodeJump only
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("combobox", { name: "Jump to node" })).toBeNull();
    expect(screen.getByRole("status", { name: "Focus mode" })).toBeInTheDocument();

    // Focus inside canvas then 2. Esc exits Focus (keeps details + expanded)
    canvas.focus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("status", { name: "Focus mode" })).toBeNull();
    expect(screen.getByRole("complementary", { name: "Bead details" })).toBeInTheDocument();

    // 3. Esc closes Details (keeps expanded)
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
    expect(screen.getByText("Scope Trail")).toBeInTheDocument();

    // 4. Esc exits Expanded mode
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByText("Scope Trail")).toBeNull();
  });

  it("toggles Focus via F shortcut and Expand via E shortcut", async () => {
    render(<Demo />);
    const nodeBtn = screen.getByRole("button", { name: "Alpha" });
    nodeBtn.focus();
    await userEvent.keyboard("f");
    expect(screen.getByRole("status", { name: "Focus mode" })).toBeInTheDocument();
    await userEvent.keyboard("e");
    expect(screen.getByText("Scope Trail")).toBeInTheDocument();
  });

  it("NodeJump selection enters Focus mode on the chosen node", async () => {
    render(<Demo />);
    await userEvent.click(screen.getByRole("button", { name: "Jump to node" }));
    await userEvent.type(screen.getByRole("combobox", { name: "Jump to node" }), "Beta");
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("status", { name: "Focus mode" })).toHaveTextContent("Beta");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/beads/CanvasViewport.test.tsx`
Expected: FAIL — cannot resolve `./CanvasViewport`.

- [ ] **Step 3: Implement `frontend/src/features/beads/CanvasViewport.tsx`**

```tsx
import { Minimize2 } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Camera, Rect, Size } from "./canvasCamera";
import { CanvasControls } from "./CanvasControls";
import { FocusBanner } from "./FocusBanner";
import type { FocusNeighbor } from "./focusTone";
import { NodeJump, type CanvasNodeItem } from "./NodeJump";
import { useCanvasCamera } from "./useCanvasCamera";

export type FocusInfo = {
  beadId: string;
  title: string;
  blockers: readonly FocusNeighbor[];
  dependents: readonly FocusNeighbor[];
  chainRects: readonly Rect[];
};

const DRAWER_INSET = 396;
const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

export function CanvasViewport({
  testId,
  contentSize,
  resetKey,
  nodes,
  selected,
  focused,
  focusInfo,
  expanded,
  expandedTitle,
  drawer,
  leftRail,
  leftRailWidth,
  onExpandedChange,
  onFocusNode,
  onExitFocus,
  onCloseDetails,
  onKeyDown,
  children,
}: {
  testId: string;
  contentSize: Size;
  resetKey: string;
  nodes: readonly CanvasNodeItem[];
  selected: string;
  focused: boolean;
  focusInfo: FocusInfo | null;
  expanded: boolean;
  expandedTitle?: ReactNode;
  drawer?: ReactNode;
  leftRail?: (camera: Camera) => ReactNode;
  leftRailWidth?: (scale: number) => number;
  onExpandedChange: (expanded: boolean) => void;
  onFocusNode: (id: string) => void;
  onExitFocus: () => void;
  onCloseDetails: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
  children: ReactNode;
}) {
  const [jumpOpen, setJumpOpen] = useState(false);
  const drawerOpen = drawer !== undefined && drawer !== null && drawer !== false;
  const rightInset = drawerOpen ? DRAWER_INSET : 0;

  const cam = useCanvasCamera({
    contentSize,
    expanded,
    resetKey,
    leftRailWidth,
    rightInset,
  });

  // Automatically center & zoom when Focus mode activates or switches target node
  const lastFocusedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!focused || selected === "") {
      lastFocusedRef.current = null;
      return;
    }
    if (lastFocusedRef.current === selected) return;
    const item = nodes.find((n) => n.id === selected);
    if (item === undefined) return;
    lastFocusedRef.current = selected;
    cam.focusOn(item.rect, { right: rightInset });
  }, [focused, selected, nodes, rightInset, cam.focusOn]);

  // Lock page scroll while expanded full-viewport
  useEffect(() => {
    if (!expanded) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [expanded]);

  const handleEscape = () => {
    if (jumpOpen) return setJumpOpen(false);
    if (focused) return onExitFocus();
    if (drawerOpen || selected !== "") return onCloseDetails();
    if (expanded) return onExpandedChange(false);
    onCloseDetails();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isEditable(event.target)) return;
    if (event.key === "Escape") {
      event.preventDefault();
      handleEscape();
      return;
    }
    if (!event.ctrlKey && !event.metaKey && !event.altKey) {
      if (event.key === "f" || event.key === "F") {
        const targetId =
          selected ||
          (event.target instanceof HTMLElement ? event.target.dataset.node ?? "" : "");
        if (targetId !== "") {
          event.preventDefault();
          if (focused && targetId === selected) onExitFocus();
          else onFocusNode(targetId);
          return;
        }
      }
      if (event.key === "e" || event.key === "E") {
        event.preventDefault();
        onExpandedChange(!expanded);
        return;
      }
      if (event.key === "0") {
        event.preventDefault();
        cam.fitAll();
        return;
      }
      if (event.key === "+" || event.key === "=") {
        event.preventDefault();
        cam.zoomIn();
        return;
      }
      if (event.key === "-") {
        event.preventDefault();
        cam.zoomOut();
        return;
      }
    }
    onKeyDown?.(event);
  };

  const handleBackgroundClick = (event: MouseEvent<HTMLDivElement>) => {
    if (cam.wasDragRef.current) {
      cam.wasDragRef.current = false;
      return;
    }
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("button, a, input, [data-canvas-ui], aside") !== null) return;
    if (jumpOpen) setJumpOpen(false);
    else if (focused) onExitFocus();
  };

  const dotStep = Math.max(12, Math.round(24 * cam.camera.scale));
  const gridStyle: CSSProperties = {
    backgroundImage: "radial-gradient(circle, color-mix(in srgb, var(--border) 90%, transparent) 1.25px, transparent 1.25px)",
    backgroundSize: `${dotStep}px ${dotStep}px`,
    backgroundPosition: `${cam.camera.x}px ${cam.camera.y}px`,
  };

  const railWidth = leftRailWidth?.(cam.camera.scale) ?? 0;

  return (
    <div
      data-expanded={expanded ? "true" : "false"}
      className={cn(
        "flex flex-col bg-background",
        expanded ? "fixed inset-0 z-40 rounded-none border-0" : "rounded-lg border",
      )}
    >
      {expanded && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-b bg-card px-4 py-2">
          <div className="min-w-0 flex-1">{expandedTitle}</div>
          <Button size="sm" variant="outline" onClick={() => onExpandedChange(false)} className="h-8 gap-1.5 text-xs">
            <Minimize2 aria-hidden className="size-3.5" />
            Collapse
          </Button>
        </div>
      )}
      <div
        ref={cam.boxRef}
        data-testid={testId}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        onClick={handleBackgroundClick}
        {...cam.handlers}
        style={gridStyle}
        className={cn(
          "relative isolate min-w-0 overflow-hidden select-none outline-none",
          expanded ? "flex-1" : "h-[65vh] min-h-[380px] sm:h-[72vh] sm:min-h-[460px] sm:max-h-[820px]",
          cam.panning ? "cursor-grabbing" : cam.spacePan ? "cursor-grab" : "cursor-grab",
        )}
      >
        <div
          data-canvas-world
          className={cn(
            "absolute top-0 left-0 origin-top-left will-change-transform",
            cam.animated && "transition-transform duration-200 ease-out motion-reduce:transition-none",
          )}
          style={{
            width: contentSize.width,
            height: contentSize.height,
            transform: `translate3d(${cam.camera.x}px, ${cam.camera.y}px, 0) scale(${cam.camera.scale})`,
          }}
        >
          {children}
        </div>

        {leftRail !== undefined && leftRail(cam.camera)}

        <NodeJump
          nodes={nodes}
          open={jumpOpen}
          onOpenChange={setJumpOpen}
          onPick={onFocusNode}
          leftOffset={railWidth}
        />

        {focused && focusInfo !== null && (
          <FocusBanner
            beadId={focusInfo.beadId}
            title={focusInfo.title}
            blockers={focusInfo.blockers}
            dependents={focusInfo.dependents}
            onJump={onFocusNode}
            onFitChain={() => cam.fitBounds(focusInfo.chainRects, { right: rightInset })}
            onExit={onExitFocus}
          />
        )}

        <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3">
          <CanvasControls
            scale={cam.camera.scale}
            hasSelection={selected !== "" && nodes.some((n) => n.id === selected)}
            focused={focused}
            expanded={expanded}
            onOut={cam.zoomOut}
            onIn={cam.zoomIn}
            onResetZoom={cam.resetZoom}
            onFit={cam.fitAll}
            onToggleFocus={() => {
              if (focused) onExitFocus();
              else if (selected !== "") onFocusNode(selected);
            }}
            onToggleExpand={() => onExpandedChange(!expanded)}
          />
        </div>

        {drawerOpen && (
          <div
            data-canvas-ui
            className="pointer-events-auto absolute top-3 right-3 bottom-3 z-30 w-[380px] max-w-[calc(100%-1.5rem)]"
          >
            {drawer}
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/beads/CanvasViewport.test.tsx`
Expected: PASS.

---

### Task 7: Upgrade `GraphCanvas`, `LaneGraphCanvas`, and `GraphView`

**Files:**
- Modify: `frontend/src/features/beads/GraphCanvas.tsx`
- Modify: `frontend/src/features/beads/LaneGraphCanvas.tsx`
- Modify: `frontend/src/features/beads/GraphView.tsx`
- Test: `frontend/src/features/beads/GraphCanvas.test.tsx`
- Test: `frontend/src/features/beads/LaneGraphCanvas.test.tsx`
- Test: `frontend/src/features/beads/GraphView.test.tsx`

**Interfaces:**
- Consumes: `CanvasViewport`, `FocusInfo`, `CanvasNodeItem`, `nodeTone`, `surfaceTone`, `surfaceToneClass`, `graphNeighbors`, `laneGraphNeighbors`, `DetailsPanel` (`floating`, `focusAction`)
- Produces:
  - `GraphCanvas` accepts optional `focused?: boolean`, `expanded?: boolean`, `resetKey?: string`, `expandedTitle?: ReactNode`, `drawer?: ReactNode`, `onExpandedChange?: (next: boolean) => void`, `onFocusNode?: (id: string) => void`, `onExitFocus?: () => void` (all optional with safe defaults so standalone tests continue working smoothly).
  - `LaneGraphCanvas` accepts the same optional canvas props.
  - `GraphView` manages `focused` and `expanded`, clears `focused` when `selected` leaves drawn nodes, and renders `DetailsPanel` inside the floating drawer slot.

- [ ] **Step 1: Update and add tests in `GraphCanvas.test.tsx`, `LaneGraphCanvas.test.tsx`, and `GraphView.test.tsx`**

Update the zoom floor (`25%` min instead of `40%`) and `REQ-UI-122` interactive viewport tests in `GraphCanvas.test.tsx` and `LaneGraphCanvas.test.tsx`:
- In `GraphCanvas.test.tsx`:
  - Update `"stays at 40% and at 200%"` -> `"stays at 25% and at 200%"` (zoom out floor `25%`).
  - Update `"REQ-UI-122 Wheel over the Graph view"` -> verify bounded interactive viewport (`overflow-hidden`), plain wheel inline not prevented (`true`), `Ctrl+wheel` zooms (`false`), and Focus mode blurs unrelated nodes (`data-focus-tone="blur"`, `blur-[2px]`) while ringing the focused node (`data-focus-tone="focused"`, `ring-2`).
- In `LaneGraphCanvas.test.tsx`:
  - Update `"REQ-UI-122 Wheel over the Graph view"` -> verify bounded interactive viewport (`overflow-hidden`), plain wheel inline not prevented, and add Focus mode test verifying unrelated lane boxes (`data-focus-tone="blur"`), merge gate chips (`blur-[2px]`), arrows, and cards blur while the focused card & its dependency chain remain sharp.
- In `GraphView.test.tsx`:
  - Add test: clicking a node selects it (light dim, no blur, floating Details drawer opens with Focus button); clicking **Focus** activates Focus mode (`role="status" name="Focus mode"`, unrelated nodes blurred); pressing `Escape` exits Focus while keeping Details open; pressing `Escape` again closes Details.

- [ ] **Step 2: Run tests to verify the new assertions fail**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/beads/GraphCanvas.test.tsx src/features/beads/LaneGraphCanvas.test.tsx src/features/beads/GraphView.test.tsx`
Expected: FAIL on the new Focus/viewport assertions.

- [ ] **Step 3: Implement updates in `GraphCanvas.tsx`, `LaneGraphCanvas.tsx`, and `GraphView.tsx`**

Key changes in `GraphCanvas.tsx`:
- Keep `export { fitWidth, ZOOM } from "./useZoom";` so `GraphCanvas.test.tsx`'s `fitWidth` unit test stays intact.
- Compute `chain = at.has(selected) ? chainOf(graph, selected) : null;`
- Build `nodes: CanvasNodeItem[]` from `graph.nodes` + `at`.
- Build `focusInfo: FocusInfo | null` when `focused && chain !== null` using `graphNeighbors(graph, selected)` and `STATE_LABEL[stateOf(b)]`.
- Render inside `<CanvasViewport testId="graph-canvas" contentSize={{ width, height }} ...>`:
  - On each edge `<g>`, apply `surfaceToneClass(surfaceTone(hot, chain !== null, focused))` (`opacity-40` when selected, `opacity-15 blur-[2px]` when focused).
  - On each `<GraphNodeButton>`, pass `tone={nodeTone(node.bead.id, selected, focused, chain?.nodes ?? null)}`.
  - Keep the `sr-only` `<ul aria-label="Dependencies">` outside/below `CanvasViewport`.

Key changes in `LaneGraphCanvas.tsx`:
- Compute `chain = graph.cards.some((c) => c.bead.id === selected) ? laneGraphChain(graph, selected) : null;`
- Build `nodes: CanvasNodeItem[]` from `graph.cards` (`rect: { x: c.x, y: c.y, width: NODE.w, height: NODE.h }`).
- Build `focusInfo: FocusInfo | null` when `focused && chain !== null` using `laneGraphNeighbors(graph, selected)`.
- Render inside `<CanvasViewport testId="graph-canvas" contentSize={{ width: graph.width, height: graph.height }} ...>`:
  - On each `<LaneBox>`, compute `const boxRelated = graph.cards.some((c) => c.lane === b.lane && (chain?.nodes.has(c.bead.id) ?? false));` and pass `tone={surfaceTone(boxRelated, chain !== null, focused)}`.
  - On each arrow `<path>`, apply `surfaceToneClass(surfaceTone(hot, chain !== null, focused))`.
  - On each merge-gate `chip`, check if any hot arrow carries `chip.gate.id` (or loose chip on a related box) and apply `surfaceToneClass(surfaceTone(chipRelated, chain !== null, focused))`.
  - On each `<GraphNodeButton>`, pass `tone={nodeTone(c.bead.id, selected, focused, chain?.nodes ?? null)}`.

Key changes in `GraphView.tsx`:
- Add `const [focused, setFocused] = useState(false);` and `const [expanded, setExpanded] = useState(false);`.
- Derive `const activeFocused = focused && known.has(selected);` (automatically clears if filtered out or deselected).
- Remove the `lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]` grid wrapper so the canvas always gets 100% width.
- Pass `drawer` as:
```tsx
panel !== "" ? (
  <DetailsPanel
    project={project}
    id={panel}
    floating
    focusAction={known.has(panel) ? { active: activeFocused, onToggle: () => setFocused((f) => !f) } : undefined}
    note={selected === panel ? undefined : "Not in the current list"}
    graphLink={false}
    onShowChildren={trail && hasChildren(beads, panel) ? () => onChange({ ...filters, scope: panel, select: "" }) : undefined}
    onClose={close}
  />
) : undefined
```
- Pass `onFocusNode={(id) => { if (id !== selected) onChange({ ...filters, select: id }); setFocused(true); }}`, `onExitFocus={() => setFocused(false)}`, `expanded`, `onExpandedChange={setExpanded}`, `resetKey={scopeId ?? ""}`, and `expandedTitle` (`<ScopeTrail label="Graph scope" top={top} rest={rest} onScope={to} />` when `trail` else `<span>{nameOf(scopeId ?? "")}</span>`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/beads/GraphCanvas.test.tsx src/features/beads/LaneGraphCanvas.test.tsx src/features/beads/GraphView.test.tsx`
Expected: PASS.

---

### Task 8: Upgrade `LanesCanvas` and `LanesView`

**Files:**
- Modify: `frontend/src/features/beads/LanesCanvas.tsx`
- Modify: `frontend/src/features/beads/LanesView.tsx`
- Test: `frontend/src/features/beads/LanesCanvas.test.tsx`
- Test: `frontend/src/features/beads/LanesView.test.tsx`

**Interfaces:**
- Consumes: `CanvasViewport`, `laneBoardChain`, `laneArrowKey`, `laneMarkerKey`, `nodeTone`, `surfaceTone`, `surfaceToneClass`, `DetailsPanel` (`floating`, `focusAction`)
- Produces:
  - `LanesCanvas` uses `CanvasViewport` with `leftRail` rendering the left-pinned lane header column synced to `camera.y` and `camera.scale` (`width: headerW * scale`, inner column `width: headerW`, `transform: translate3d(0, ${camera.y}px, 0) scale(${camera.scale})`), and `leftRailWidth={(s) => headerW * s}`.
  - Clicking/selecting a card in Lanes view now lightly highlights its dependency chain (`opacity-40` on unrelated cards, arrows, markers, row bands, and lane headers).
  - Entering Focus mode blurs unrelated cards/arrows/markers/headers (`opacity-15 blur-[2px]`) and smoothly pans & zooms onto the focused card.

- [ ] **Step 1: Update and add tests in `LanesCanvas.test.tsx` and `LanesView.test.tsx`**

In `LanesCanvas.test.tsx`:
- Update `"REQ-UI-111 the header column is opaque and sticky"` -> verify opaque left rail (`bg-card`, `left-0`, `width: 240px` / `168px` under 1024px) and cards positioned at `placed.x` / `placed.y`.
- Update `"REQ-UI-122 Wheel over the Lanes view"` -> verify bounded interactive viewport (`overflow-hidden`), plain wheel inline not prevented, `Ctrl+wheel` zooms.
- Add tests for selection chain dimming (`data-dimmed="true"` on unrelated card, `false` on upstream/downstream) and Focus mode blur (`data-focus-tone="blur"` on unrelated card, arrow, marker, and lane header; `data-focus-tone="focused"` + `ring-2` on focused card).

In `LanesView.test.tsx`:
- Add test verifying Focus button in floating Details drawer activates Focus mode and `Escape` unwinds Focus then Details.

- [ ] **Step 2: Run tests to verify new assertions fail**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/beads/LanesCanvas.test.tsx src/features/beads/LanesView.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement updates in `LanesCanvas.tsx` and `LanesView.tsx`**

Key details in `LanesCanvas.tsx`:
- Compute `chain = selected !== "" && allCards.some((c) => c.bead.id === selected) ? laneBoardChain(board, selected) : null;`
- Build `nodes: CanvasNodeItem[]` from all `board.rows` cards (`rect: { x: c.x, y: c.y, width: LANE.cardW, height: LANE.cardH }`).
- Build `focusInfo: FocusInfo | null` when `focused && chain !== null`.
- Define `leftRail`:
```tsx
const leftRail = (camera: Camera) => (
  <div
    data-canvas-ui
    className="pointer-events-auto absolute top-0 bottom-0 left-0 z-10 overflow-hidden border-r bg-card"
    style={{ width: headerW * camera.scale }}
  >
    <div
      className="relative origin-top-left bg-card"
      style={{
        width: headerW,
        height: board.height,
        transform: `translate3d(0, ${camera.y}px, 0) scale(${camera.scale})`,
      }}
    >
      {board.rows.map((row) => {
        const related = row.cards.some((c) => chain?.nodes.has(c.bead.id) ?? false);
        const rowTone = surfaceTone(related, chain !== null, focused);
        return (
          <section
            key={row.lane ?? ""}
            aria-label={`Lane ${row.lane ?? "No lane"}`}
            data-focus-tone={rowTone}
            className={cn(
              "absolute flex flex-col gap-1 overflow-hidden px-3 py-2 transition-[opacity,filter] motion-reduce:transition-none",
              surfaceToneClass(rowTone),
            )}
            style={{ top: row.top, height: LANE.rowH, width: headerW }}
          >
            <h3 className="shrink-0 truncate text-sm font-semibold" title={row.lane ?? "No lane"}>
              {row.lane ?? "No lane"}
            </h3>
            <FactList facts={factsOf(row)} layout="inline" />
          </section>
        );
      })}
    </div>
  </div>
);
```
- Render row background bands, arrows (`<polyline>` with `strokeWidth={hot ? 2 : 1}` and `surfaceToneClass`), merge markers (with `surfaceToneClass`), and `<GraphNodeButton>` (with `tone={nodeTone(...)}`) inside `<CanvasViewport testId="lanes-canvas" contentSize={{ width: board.width, height: board.height }} leftRail={leftRail} leftRailWidth={(s) => headerW * s} ...>`.
- Note: Keep `style={{ width: headerW }}` directly on the lane header inner container (parent of `<section aria-label="Lane be">`) so `LanesCanvas.test.tsx`'s `header.style.width` check (`240px` / `168px`) remains accurate and clean!

Key details in `LanesView.tsx`:
- Add `focused` and `expanded` state, derive `activeFocused = focused && cards.includes(selected)`, remove `lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]`, and pass floating `DetailsPanel` into `LanesCanvas` identically to `GraphView.tsx`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/beads/LanesCanvas.test.tsx src/features/beads/LanesView.test.tsx`
Expected: PASS.

---

### Task 9: Spec Update & Full Verification (`docs/specs/ui/spec.md`)

**Files:**
- Modify: `docs/specs/ui/spec.md` (`REQ-UI-122` and add Focus/Canvas requirement details)

- [ ] **Step 1: Update `REQ-UI-122` in `docs/specs/ui/spec.md`**

Update `REQ-UI-122: Canvas scrolling` (around line 2333) to describe the bounded interactive pan/zoom viewport, inline `Ctrl/Cmd + wheel` zoom (plain wheel scrolls page), full-viewport Expand (`plain wheel` zooms), drag-to-pan, floating Details drawer, `NodeJump`, and Focus mode (`opacity-15 blur-[2px]` on unrelated items, `FocusBanner` with upstream/downstream quick-hop, Fit chain, and layered `Esc`).

- [ ] **Step 2: Run full static checks, tests, and style-guard**

Run:
1. `pnpm -C frontend exec tsc --noEmit -p tsconfig.app.json`
2. `pnpm -C frontend lint`
3. `pnpm -C frontend exec vitest --run --configLoader native src/features/beads/canvasCamera.test.ts src/features/beads/useCanvasCamera.test.tsx src/features/beads/NodeJump.test.tsx src/features/beads/FocusBanner.test.tsx src/features/beads/CanvasViewport.test.tsx src/features/beads/graph.test.ts src/features/beads/laneGraph.test.ts src/features/beads/lanes.test.ts src/features/beads/GraphNode.test.tsx src/features/beads/LaneBox.test.tsx src/features/beads/DetailsPanel.test.tsx src/features/beads/GraphCanvas.test.tsx src/features/beads/LaneGraphCanvas.test.tsx src/features/beads/GraphView.test.tsx src/features/beads/LanesCanvas.test.tsx src/features/beads/LanesView.test.tsx src/features/beads/EpicPage.test.tsx src/features/beads/BeadsPage.test.tsx`
4. `pnpm -C frontend exec vitest --run --configLoader native src/app/style-guard.test.ts` (verify zero violations in any new or modified files).

Expected: Typecheck passes, lint passes, all beads/canvas tests pass, zero style-guard violations in any file we created or edited.

- [ ] **Step 3: Build frontend & verify live deployment (when asked or ready to serve)**

Run (requires `BypassSandbox: true` to write `frontend/dist` and restart systemd service):
1. `pnpm -C frontend build`
2. `systemctl --user restart gin-console.service`
3. `curl -fsS http://127.0.0.1:8700/ | head -c 300`

*(Do NOT commit or push unless explicitly requested by the user.)*
