import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Insets, Rect } from "./canvasCamera";
import { useCanvasCamera } from "./useCanvasCamera";

function Harness({
  expanded = false,
  resetKey = "a",
  leftRailWidth,
  rightInset,
  rects = [
    { x: 100, y: 50, width: 100, height: 50 },
    { x: 300, y: 150, width: 100, height: 50 },
  ],
  focusInsets,
}: {
  expanded?: boolean;
  resetKey?: string;
  leftRailWidth?: (scale: number) => number;
  rightInset?: number;
  rects?: readonly Rect[];
  focusInsets?: Insets;
}) {
  const {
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
    handlers,
  } = useCanvasCamera({
    contentSize: { width: 400, height: 200 },
    expanded,
    resetKey,
    leftRailWidth,
    rightInset,
  });
  const [lastWasDrag, setLastWasDrag] = useState(false);
  return (
    <div>
      <div
        ref={boxRef}
        tabIndex={0}
        data-testid="box"
        data-panning={String(panning)}
        data-space-pan={String(spacePan)}
        data-animated={String(animated)}
        onClick={() => setLastWasDrag(wasDragRef.current)}
        {...handlers}
      >
        <button type="button" data-node="n1">
          Node 1
        </button>
      </div>
      <output data-testid="state">{`${Math.round(camera.x)},${Math.round(camera.y)},${Math.round(camera.scale * 100)}`}</output>
      <output data-testid="was-drag">{String(lastWasDrag)}</output>
      <button type="button" onClick={zoomIn}>in</button>
      <button type="button" onClick={zoomOut}>out</button>
      <button type="button" onClick={resetZoom}>reset</button>
      <button type="button" onClick={fitAll}>fit</button>
      <button type="button" onClick={() => focusOn({ x: 300, y: 100, width: 100, height: 60 }, focusInsets)}>
        focus
      </button>
      <button type="button" onClick={() => fitBounds(rects)}>fit-bounds</button>
    </div>
  );
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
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
    const nodeBtn = screen.getByRole("button", { name: "Node 1" });

    // Primary pointer on node button does not pan
    fireEvent.pointerDown(nodeBtn, { button: 0, pointerId: 2, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(box, { pointerId: 2, clientX: 180, clientY: 140 });
    expect(box).toHaveAttribute("data-panning", "false");
    expect(screen.getByTestId("state")).toHaveTextContent("300,200,100");

    // Under-threshold move (< 4px) does not start panning or mark wasDragRef
    fireEvent.pointerDown(box, { button: 0, pointerId: 3, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(box, { pointerId: 3, clientX: 102, clientY: 102 });
    expect(box).toHaveAttribute("data-panning", "false");
    fireEvent.pointerUp(box, { pointerId: 3, clientX: 102, clientY: 102 });
    fireEvent.click(box);
    expect(screen.getByTestId("was-drag")).toHaveTextContent("false");

    // >= 4px drag starts panning and sets wasDragRef
    fireEvent.pointerDown(box, { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(box, { pointerId: 1, clientX: 150, clientY: 130 });
    expect(box).toHaveAttribute("data-panning", "true");
    expect(screen.getByTestId("state")).toHaveTextContent("350,230,100");
    fireEvent.pointerUp(box, { pointerId: 1, clientX: 150, clientY: 130 });
    expect(box).toHaveAttribute("data-panning", "false");
    fireEvent.click(box);
    expect(screen.getByTestId("was-drag")).toHaveTextContent("true");
  });

  it("focusOn smoothly centers on target rect", () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "focus" }));
    expect(screen.getByTestId("state")).toHaveTextContent("150,170,100");
    expect(screen.getByTestId("box")).toHaveAttribute("data-animated", "true");
  });

  it("supports zoomIn, zoomOut, resetZoom, fitAll, fitBounds, and re-fits on resetKey change", () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
    const { rerender } = render(<Harness resetKey="a" />);
    expect(screen.getByTestId("state")).toHaveTextContent("300,200,100");

    fireEvent.click(screen.getByRole("button", { name: "in" }));
    expect(screen.getByTestId("state")).toHaveTextContent(",110");
    expect(screen.getByTestId("box")).toHaveAttribute("data-animated", "false");

    fireEvent.click(screen.getByRole("button", { name: "out" }));
    expect(screen.getByTestId("state")).toHaveTextContent("300,200,100");

    fireEvent.click(screen.getByRole("button", { name: "in" }));
    fireEvent.click(screen.getByRole("button", { name: "reset" }));
    expect(screen.getByTestId("state")).toHaveTextContent("300,200,100");
    expect(screen.getByTestId("box")).toHaveAttribute("data-animated", "true");

    fireEvent.click(screen.getByRole("button", { name: "fit-bounds" }));
    expect(screen.getByTestId("state")).toHaveTextContent("250,175,100");

    fireEvent.click(screen.getByRole("button", { name: "fit" }));
    expect(screen.getByTestId("state")).toHaveTextContent("300,200,100");

    fireEvent.click(screen.getByRole("button", { name: "in" }));
    rerender(<Harness resetKey="b" />);
    expect(screen.getByTestId("state")).toHaveTextContent("300,200,100");
    expect(screen.getByTestId("box")).toHaveAttribute("data-animated", "false");
  });

  it("supports Space hand-pan mode over buttons and middle-button panning", () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
    render(<Harness expanded />);
    const box = screen.getByTestId("box");
    const nodeBtn = screen.getByRole("button", { name: "Node 1" });

    fireEvent.keyDown(window, { code: "Space" });
    expect(box).toHaveAttribute("data-space-pan", "true");

    fireEvent.pointerDown(nodeBtn, { button: 0, pointerId: 4, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(box, { pointerId: 4, clientX: 120, clientY: 110 });
    expect(box).toHaveAttribute("data-panning", "true");
    expect(screen.getByTestId("state")).toHaveTextContent("320,210,100");
    fireEvent.pointerUp(box, { pointerId: 4, clientX: 120, clientY: 110 });
    fireEvent.keyUp(window, { code: "Space" });
    expect(box).toHaveAttribute("data-space-pan", "false");

    // Middle mouse button pans even over interactive element
    fireEvent.pointerDown(nodeBtn, { button: 1, pointerId: 5, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(box, { pointerId: 5, clientX: 130, clientY: 120 });
    expect(box).toHaveAttribute("data-panning", "true");
    expect(screen.getByTestId("state")).toHaveTextContent("350,230,100");
    fireEvent.pointerCancel(box, { pointerId: 5, clientX: 130, clientY: 120 });
    expect(box).toHaveAttribute("data-panning", "false");
  });

  it("applies leftRailWidth and rightInset and respects prefers-reduced-motion", () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockReturnValue({
        matches: true,
        media: "(prefers-reduced-motion: reduce)",
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }),
    );
    render(<Harness leftRailWidth={() => 200} rightInset={100} />);
    // usable width = 1000 - 200 - 100 = 700, centered at left=200 + (700-400)/2 = 350
    expect(screen.getByTestId("state")).toHaveTextContent("350,200,100");

    fireEvent.click(screen.getByRole("button", { name: "focus" }));
    expect(screen.getByTestId("box")).toHaveAttribute("data-animated", "false");
  });

  it("does not hijack Space when focused on a button and resets wasDragRef on pointercancel", () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
    render(<Harness expanded />);
    const box = screen.getByTestId("box");
    const nodeBtn = screen.getByRole("button", { name: "Node 1" });

    nodeBtn.focus();
    expect(fireEvent.keyDown(nodeBtn, { code: "Space" })).toBe(true);
    expect(box).toHaveAttribute("data-space-pan", "false");

    // pointercancel after drag clears wasDragRef so the next click is not suppressed
    fireEvent.pointerDown(box, { button: 0, pointerId: 9, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(box, { pointerId: 9, clientX: 140, clientY: 140 });
    expect(box).toHaveAttribute("data-panning", "true");
    fireEvent.pointerCancel(box, { pointerId: 9, clientX: 140, clientY: 140 });
    expect(box).toHaveAttribute("data-panning", "false");
    fireEvent.click(box);
    expect(screen.getByTestId("was-drag")).toHaveTextContent("false");
  });
});
