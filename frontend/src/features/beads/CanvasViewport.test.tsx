import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { CanvasViewport } from "./CanvasViewport";

afterEach(cleanup);

function Demo({
  initialFocused = false,
  initialExpanded = false,
  onKeyDown,
}: {
  initialFocused?: boolean;
  initialExpanded?: boolean;
  onKeyDown?: (key: string) => void;
}) {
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
      onKeyDown={onKeyDown ? (e) => onKeyDown(e.key) : undefined}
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
    await userEvent.keyboard("f");
    expect(screen.queryByRole("status", { name: "Focus mode" })).toBeNull();
    await userEvent.keyboard("e");
    expect(screen.getByText("Scope Trail")).toBeInTheDocument();
    await userEvent.keyboard("e");
    expect(screen.queryByText("Scope Trail")).toBeNull();
  });

  it("NodeJump selection enters Focus mode on the chosen node", async () => {
    render(<Demo />);
    await userEvent.click(screen.getByRole("button", { name: "Jump to node" }));
    await userEvent.type(screen.getByRole("combobox", { name: "Jump to node" }), "Beta");
    // Typing 'e' inside an editable input must not trigger the Expand shortcut
    expect(screen.queryByText("Scope Trail")).toBeNull();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("status", { name: "Focus mode" })).toHaveTextContent("Beta");
  });

  it("handles zoom shortcuts (+, -, 0), forwards unhandled keys, and locks body overflow when expanded", async () => {
    const onKeyDown = vi.fn();
    document.body.style.overflow = "auto";
    render(<Demo onKeyDown={onKeyDown} />);
    const canvas = screen.getByTestId("graph-canvas");
    Object.defineProperty(canvas, "clientWidth", { configurable: true, value: 800 });
    Object.defineProperty(canvas, "clientHeight", { configurable: true, value: 600 });

    const zoomBadge = screen.getByRole("button", { name: "Reset zoom to 100%" });
    expect(zoomBadge).toHaveTextContent("100%");

    canvas.focus();
    await userEvent.keyboard("+");
    expect(zoomBadge).toHaveTextContent("110%");

    await userEvent.keyboard("-");
    expect(zoomBadge).toHaveTextContent("100%");

    await userEvent.keyboard("-");
    expect(zoomBadge).toHaveTextContent("90%");

    // '0' fits content inside viewport minus the 396px drawer inset: floor((800 - 396 - 48) / 600 * 100) = 59%
    await userEvent.keyboard("0");
    expect(zoomBadge).toHaveTextContent("59%");

    await userEvent.keyboard("{ArrowRight}");
    expect(onKeyDown).toHaveBeenCalledWith("ArrowRight");

    // Expand locks page scroll; Collapse button restores it
    await userEvent.keyboard("e");
    expect(document.body.style.overflow).toBe("hidden");
    await userEvent.click(screen.getByRole("button", { name: "Collapse" }));
    expect(document.body.style.overflow).toBe("auto");
  });

  it("background click closes NodeJump then exits Focus, but ignores drags and drawer clicks", async () => {
    render(<Demo initialFocused />);
    const canvas = screen.getByTestId("graph-canvas");

    // Open NodeJump, then click canvas background -> closes NodeJump without exiting Focus
    await userEvent.click(screen.getByRole("button", { name: "Jump to node" }));
    expect(screen.getByRole("combobox", { name: "Jump to node" })).toBeInTheDocument();

    fireEvent.click(canvas);
    expect(screen.queryByRole("combobox", { name: "Jump to node" })).toBeNull();
    expect(screen.getByRole("status", { name: "Focus mode" })).toBeInTheDocument();

    // Clicking inside drawer does not exit Focus
    await userEvent.click(screen.getByRole("complementary", { name: "Bead details" }));
    expect(screen.getByRole("status", { name: "Focus mode" })).toBeInTheDocument();

    // Dragging on the canvas background does not exit Focus on the subsequent click
    fireEvent.pointerDown(canvas, { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 140, clientY: 120 });
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 140, clientY: 120 });
    fireEvent.click(canvas);
    expect(screen.getByRole("status", { name: "Focus mode" })).toBeInTheDocument();

    // Plain click on canvas background now exits Focus
    fireEvent.pointerDown(canvas, { button: 0, pointerId: 2, clientX: 100, clientY: 100 });
    fireEvent.pointerUp(canvas, { pointerId: 2, clientX: 100, clientY: 100 });
    fireEvent.click(canvas);
    expect(screen.queryByRole("status", { name: "Focus mode" })).toBeNull();
  });

  it("renders optional leftRail with camera state and constrains HUD overlay by leftRailWidth and open drawer", () => {
    const { rerender } = render(
      <CanvasViewport
        testId="lanes-canvas"
        contentSize={{ width: 600, height: 300 }}
        resetKey="lanes-1"
        nodes={[{ id: "n1", title: "Alpha", lane: "be", rect: { x: 20, y: 20, width: 184, height: 64 } }]}
        selected=""
        focused={false}
        focusInfo={null}
        expanded={false}
        leftRail={(camera, animated) => <div data-testid="left-rail">{`rail-${camera.scale}-${String(animated)}`}</div>}
        leftRailWidth={() => 140}
        onExpandedChange={vi.fn()}
        onFocusNode={vi.fn()}
        onExitFocus={vi.fn()}
        onCloseDetails={vi.fn()}
      >
        <div>Lane content</div>
      </CanvasViewport>,
    );

    expect(screen.getByTestId("left-rail")).toHaveTextContent("rail-1-false");
    const hud = screen.getByTestId("lanes-canvas").querySelector("[data-canvas-hud]");
    expect(hud).toHaveStyle({ left: "140px", right: "0px" });

    rerender(
      <CanvasViewport
        testId="lanes-canvas"
        contentSize={{ width: 600, height: 300 }}
        resetKey="lanes-1"
        nodes={[{ id: "n1", title: "Alpha", lane: "be", rect: { x: 20, y: 20, width: 184, height: 64 } }]}
        selected="n1"
        focused={false}
        focusInfo={null}
        expanded={false}
        drawer={<aside aria-label="Bead details">Details n1</aside>}
        leftRail={(camera, animated) => <div data-testid="left-rail">{`rail-${camera.scale}-${String(animated)}`}</div>}
        leftRailWidth={() => 140}
        onExpandedChange={vi.fn()}
        onFocusNode={vi.fn()}
        onExitFocus={vi.fn()}
        onCloseDetails={vi.fn()}
      >
        <div>Lane content</div>
      </CanvasViewport>,
    );

    expect(hud).toHaveStyle({ left: "140px", right: "396px" });
  });

  it("scopes select-none to the canvas world so floating drawer text stays selectable", () => {
    render(<Demo />);
    const canvas = screen.getByTestId("graph-canvas");
    const world = canvas.querySelector("[data-canvas-world]");
    const drawerContainer = screen.getByRole("complementary", { name: "Bead details" }).parentElement;

    expect(canvas).not.toHaveClass("select-none");
    expect(world).toHaveClass("select-none");
    expect(drawerContainer).toHaveClass("select-text");
  });

  it("unwinds Escape from document.body or Collapse button in Expanded mode and restores focus on Exit", async () => {
    render(<Demo initialFocused initialExpanded />);
    const collapseBtn = screen.getByRole("button", { name: "Collapse" });
    expect(collapseBtn.closest("[data-canvas-ui]")).not.toBeNull();

    // Pressing Escape while focus is on Collapse button unwinds Focus first
    collapseBtn.focus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("status", { name: "Focus mode" })).toBeNull();
    expect(screen.getByRole("complementary", { name: "Bead details" })).toBeInTheDocument();

    // Pressing Escape while focus is on document.body unwinds Details then Expanded
    (document.activeElement as HTMLElement | null)?.blur();
    expect(document.activeElement).toBe(document.body);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
    expect(screen.getByText("Scope Trail")).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByText("Scope Trail")).toBeNull();

    // Clicking Exit in FocusBanner returns focus to the canvas so keyboard shortcuts keep working
    cleanup();
    render(<Demo initialFocused />);
    await userEvent.click(screen.getByRole("button", { name: "Exit focus" }));
    expect(screen.queryByRole("status", { name: "Focus mode" })).toBeNull();
    expect(screen.getByTestId("graph-canvas")).toHaveFocus();
  });

  it("re-centers camera when NodeJump re-picks the already-focused node and resets FocusBanner popover on node change", async () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
    render(<Demo initialFocused />);
    const canvas = screen.getByTestId("graph-canvas");
    const world = canvas.querySelector<HTMLElement>("[data-canvas-world]")!;
    const centeredTransform = world.style.transform;

    // Pan away from the focused node
    fireEvent.pointerDown(canvas, { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 250, clientY: 220 });
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 250, clientY: 220 });
    expect(world.style.transform).not.toBe(centeredTransform);

    // Re-pick the already-focused node ("Alpha" / n1) via NodeJump -> re-centers back
    await userEvent.click(screen.getByRole("button", { name: "Jump to node" }));
    await userEvent.click(within(screen.getByRole("listbox")).getByRole("button", { name: /Alpha/ }));
    expect(world.style.transform).toBe(centeredTransform);

    // Open downstream popover on n1, then switch focus to n2 via NodeJump -> popover resets cleanly
    await userEvent.click(screen.getByRole("button", { name: /1 downstream/i }));
    expect(screen.getByRole("button", { name: /n2/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Jump to node" }));
    await userEvent.type(screen.getByRole("combobox", { name: "Jump to node" }), "Beta");
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("status", { name: "Focus mode" })).toHaveTextContent("Beta");
    expect(screen.queryByRole("button", { name: /n2 Beta Ready/i })).toBeNull();
  });
});
