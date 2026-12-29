import { useState } from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BeadSummary } from "./api";
import { bead, json, stubBeads } from "./beadFixtures";
import { parseFilters, type BeadFilters } from "./filters";
import { GraphView } from "./GraphView";
import { e12, g2 } from "./laneFixtures";

const m2 = bead("m2", { issue_type: "milestone" });
const e1 = bead("e1", { issue_type: "epic", parent: "m2", milestone: "m2" });
const t1 = bead("e1.1", { parent: "e1", milestone: "m2", assignee: "bao" });
const e2 = bead("e2", { issue_type: "epic", parent: "m2", milestone: "m2", blocked_by: ["x"] });
const x = bead("x", { issue_type: "epic", milestone: "m3" });
const all = [m2, e1, t1, e2, x];
const noMilestones = all.filter((b) => b.issue_type !== "milestone");

function view(
  over: { beads?: BeadSummary[]; matched?: BeadSummary[]; milestone?: string; filters?: Partial<BeadFilters> } = {},
) {
  const onChange = vi.fn();
  const filters = { ...parseFilters("?view=graph"), ...over.filters };
  stubDetails(over.beads ?? all);
  render(
    <GraphView
      project="p"
      beads={over.beads ?? all}
      matched={over.matched ?? noMilestones}
      milestone={over.milestone ?? "all"}
      filters={filters}
      onChange={onChange}
    />,
  );
  return onChange;
}
function rerenderable(over: { milestone: string }) {
  const props = { project: "p", beads: all, matched: noMilestones, milestone: over.milestone, filters: parseFilters("?view=graph"), onChange: vi.fn() };
  stubBeads(() => json([]));
  const { rerender } = render(<GraphView {...props} />);
  return { props, rerender: (next: typeof props) => rerender(<GraphView {...next} />) };
}
const node = (id: string) => screen.queryByRole("button", { name: new RegExp(`^${id}`) });

beforeEach(() => window.history.replaceState(null, "", "/beads?project=p&view=graph"));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Answer a bead page request (`/api/beads/p/<id>`) with the bead itself, so the panel settles. */
function stubDetails(list: readonly BeadSummary[]) {
  const fetchMock = stubBeads(() => json([]));
  const base = fetchMock.getMockImplementation();
  if (base === undefined) throw new Error("no stub");
  fetchMock.mockImplementation((input) => {
    const text = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const found = /^\/api\/beads\/p\/([^/]+)$/.exec(new URL(text, "http://localhost").pathname);
    const id = decodeURIComponent(found?.[1] ?? "");
    const one = list.find((b) => b.id === id);
    if (one === undefined) return base(input);
    return Promise.resolve(
      json({ ...one, description: null, design: null, notes: null, acceptance_criteria: null, close_reason: null, dependencies: [], dependents: [], children: [], bugs: [] }),
    );
  });
}

describe("GraphView", () => {
  it("REQ-UI-106 milestone scope: its epics, and an outside blocker dashed with an arrow", () => {
    view({ milestone: "m2" });
    expect(node("e1")).toBeInTheDocument();
    expect(node("e2")).toBeInTheDocument();
    expect(node("x")?.className).toContain("border-dashed");
    expect(screen.getByText("Dashed nodes are outside this milestone.")).toBeInTheDocument();
  });

  it("REQ-UI-106 REQ-UI-081 project scope: top-level beads, Only linked on", () => {
    view();
    expect(screen.getByRole("switch", { name: "Only linked" })).toBeChecked();
    expect(node("m2")).toBeNull();
    expect(node("x")).toBeInTheDocument();
    expect(node("e1")).toBeNull();
    expect(screen.getByText("1 without dependencies")).toBeInTheDocument();
  });

  it("REQ-UI-106 Filters apply to the nodes", () => {
    view({ milestone: "m2", matched: [t1] });
    expect(node("e1")).toBeInTheDocument();
    expect(node("e2")).toBeNull();
  });

  it("REQ-UI-106 nothing matches", () => {
    view({ milestone: "m2", matched: [] });
    expect(screen.getByText("No beads match these filters")).toBeInTheDocument();
  });

  it("REQ-UI-106 REQ-UI-147 Open a node with children: a double click opens its page and never changes the scope", async () => {
    const onChange = view({ milestone: "m2" });
    await userEvent.dblClick(node("e1")!);
    expect(window.location.pathname).toBe("/beads/p/e1");
    expect(onChange).not.toHaveBeenCalledWith(expect.objectContaining({ scope: "e1" }));
  });

  it("REQ-UI-147 Enter twice on a node: the first selects, on the selected node it opens", async () => {
    const onChange = view({ milestone: "m2" });
    screen.getByRole("button", { name: /^e1/ }).focus();
    await userEvent.keyboard("{Enter}");
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ select: "e1" }));
    expect(window.location.pathname).toBe("/beads");
    cleanup();
    view({ milestone: "m2", filters: { select: "e1" } });
    screen.getByRole("button", { name: /^e1/ }).focus();
    await userEvent.keyboard("{Enter}");
    expect(window.location.pathname).toBe("/beads/p/e1");
  });

  it("REQ-UI-106 the trail returns from an epic to the milestone", async () => {
    const back = view({ milestone: "m2", filters: { scope: "e1" } });
    const trail = screen.getByRole("navigation", { name: "Graph scope" });
    expect(within(trail).getAllByRole("button").map((b) => b.textContent)).toEqual(["Title m2", "Title e1"]);
    await userEvent.click(within(trail).getByRole("button", { name: "Title m2" }));
    expect(back).toHaveBeenLastCalledWith(expect.objectContaining({ scope: "" }));
    expect(node("e1.1")).toBeInTheDocument();
  });

  it("REQ-UI-106 opening a bead without children goes to its page", async () => {
    view({ milestone: "m2", filters: { scope: "e1" } });
    await userEvent.dblClick(node("e1.1")!);
    expect(window.location.pathname).toBe("/beads/p/e1.1");
  });

  it("REQ-UI-081 selecting a node sets select; the details panel shows the bead", async () => {
    const onChange = view({ milestone: "m2" });
    await userEvent.click(node("e1")!);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ select: "e1" }));
    cleanup();
    view({ milestone: "m2", filters: { select: "e1" } });
    expect(screen.getByRole("complementary", { name: "Bead details" })).toBeInTheDocument();
    expect(node("e1")).toHaveAttribute("aria-pressed", "true");
  });

  it("REQ-UI-106 the trail skips milestone beads; the project item returns to the project scope", async () => {
    const onChange = view({ milestone: "all", filters: { scope: "e1" } });
    const trail = screen.getByRole("navigation", { name: "Graph scope" });
    expect(within(trail).getAllByRole("button").map((b) => b.textContent)).toEqual(["p", "Title e1"]);
    await userEvent.click(within(trail).getByRole("button", { name: "p" }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ scope: "" }));
  });

  it("REQ-UI-106 a scope naming another milestone is ignored", () => {
    view({ milestone: "m2", beads: [...all, bead("m3", { issue_type: "milestone" }), bead("e5", { parent: "m3", milestone: "m3" })], filters: { scope: "m3" } });
    expect(node("e1")).toBeInTheDocument();
    expect(node("e5")).toBeNull();
  });

  it("REQ-UI-106 the search applied in the other views narrows the graph", () => {
    view({ milestone: "m2", matched: [e2], filters: { q: "e2" } });
    expect(node("e2")).toBeInTheDocument();
    expect(node("e1")).toBeNull();
  });

  it("REQ-UI-081 REQ-UI-106 Only linked is off on a milestone scope and on again at the project scope", () => {
    const { rerender, props } = rerenderable({ milestone: "m2" });
    expect(screen.getByRole("switch", { name: "Only linked" })).not.toBeChecked();
    rerender({ ...props, milestone: "all" });
    expect(screen.getByRole("switch", { name: "Only linked" })).toBeChecked();
  });

  it("REQ-UI-051 REQ-UI-106 No panel on opening an epic: neither the project nor a milestone scope opens the panel", () => {
    view();
    expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
    expect(screen.getByRole("switch", { name: "Only linked" }).closest(".grid")).toBeNull();
    cleanup();
    view({ milestone: "m2" });
    expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
    expect(screen.getByRole("switch", { name: "Only linked" }).closest(".grid")).toBeNull();
    cleanup();
    view({ milestone: "m2", filters: { select: "e1" } });
    const panel = screen.getByRole("complementary", { name: "Bead details" });
    expect(screen.getByTestId("graph-canvas")).toContainElement(panel);
    expect(panel.closest(".grid")).toBeNull();
  });

  it("REQ-UI-051 close writes select=none and focus returns to the node", async () => {
    const props = { project: "p", beads: all, matched: noMilestones, milestone: "m2", filters: parseFilters("?view=graph&select=e1"), onChange: vi.fn() };
    stubBeads(() => json([]));
    const { rerender } = render(<GraphView {...props} />);
    await userEvent.click(screen.getByRole("button", { name: "Close details" }));
    expect(props.onChange).toHaveBeenLastCalledWith(expect.objectContaining({ select: "none" }));
    rerender(<GraphView {...props} filters={{ ...props.filters, select: "none" }} />);
    expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
    expect(node("e1")).toHaveFocus();
  });

  it("REQ-UI-052 Escape with a selection goes to no selection", async () => {
    const onChange = view({ milestone: "m2", filters: { select: "e1" } });
    node("e1")!.focus();
    await userEvent.keyboard("{Escape}");
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ select: "none" }));
  });

  it("REQ-UI-052 Escape on the project scope closes", async () => {
    const onChange = view({ filters: { select: "x" } });
    node("x")!.focus();
    await userEvent.keyboard("{Escape}");
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ select: "none" }));
  });

  it("REQ-UI-051 the breadcrumb resets select to the new scope's default", async () => {
    const onChange = view({ milestone: "m2", filters: { scope: "e1", select: "none" } });
    await userEvent.click(within(screen.getByRole("navigation", { name: "Graph scope" })).getByRole("button", { name: "Title m2" }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ scope: "", select: "" }));
  });
});

describe("GraphView of an epic scope", () => {
  const e = bead("e-1", { issue_type: "epic" });
  const a = bead("a", { parent: "e-1" });
  const b = bead("b", { parent: "e-1", blocked_by: ["a"] });
  const z = bead("z", { parent: "e-1" });
  const set = [e, a, b, z];
  const scoped = (select = "", beads: BeadSummary[] = set) =>
    view({ beads, matched: beads, filters: { scope: "e-1", select } });

  it("REQ-UI-051 REQ-UI-106 Epic: scope e-1 with no select selects nothing, shows no panel and takes the full width", () => {
    scoped();
    expect(node("a")).toBeInTheDocument();
    expect(node("b")).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
    expect(node("a")?.closest(".grid")).toBeNull();
  });

  it("REQ-UI-051 Selected at first and Restored: select=b selects b, shows its panel and highlights its chain", () => {
    scoped("b");
    expect(node("b")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("complementary", { name: "Bead details" })).toBeInTheDocument();
    expect(node("a")).toHaveAttribute("data-dimmed", "false");
    expect(node("z")).toHaveAttribute("data-dimmed", "true");
  });

  it("REQ-UI-051 Close the panel: Close details selects none, the panel goes and focus returns to b", async () => {
    const props = { project: "p", beads: set, matched: set, milestone: "all", filters: parseFilters("?view=graph&scope=e-1&select=b"), onChange: vi.fn() };
    stubBeads(() => json([]));
    const { rerender } = render(<GraphView {...props} />);
    await userEvent.click(screen.getByRole("button", { name: "Close details" }));
    expect(props.onChange).toHaveBeenLastCalledWith(expect.objectContaining({ scope: "e-1", select: "none" }));
    rerender(<GraphView {...props} filters={{ ...props.filters, select: "none" }} />);
    expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
    expect(node("b")).toHaveFocus();
    expect(node("a")?.closest(".grid")).toBeNull();
  });

  it("REQ-UI-051 Restored: select=none keeps the panel closed on a reload", () => {
    scoped("none");
    expect(node("b")).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
  });

  it("REQ-UI-051 Highlight chain: selecting b through a click sets select=b", async () => {
    const onChange = scoped();
    await userEvent.click(node("b")!);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ scope: "e-1", select: "b" }));
  });

  it("REQ-UI-052 Escape: with b selected nothing is selected and the URL has select=none", async () => {
    const onChange = scoped("b");
    node("b")!.focus();
    await userEvent.keyboard("{Escape}");
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ select: "none" }));
  });

  it("REQ-UI-052 Follow an arrow: ArrowDown on a moves focus to b", async () => {
    scoped();
    node("a")!.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(node("b")).toHaveFocus();
  });

  it("REQ-UI-048 REQ-UI-081 Linked and unlinked: Only linked is off inside an epic and the unlinked task is drawn under its count", () => {
    scoped();
    expect(screen.getByRole("switch", { name: "Only linked" })).not.toBeChecked();
    expect(node("z")).toBeInTheDocument();
    expect(screen.getByText("1 without dependencies")).toBeInTheDocument();
    const at = (id: string) => Number.parseFloat((node(id)?.closest("[data-node]") ?? node(id))?.getAttribute("style")?.match(/top:\s*([\d.]+)/)?.[1] ?? "NaN");
    expect(at("b")).toBeGreaterThan(at("a"));
    expect(at("z")).toBeGreaterThan(at("b"));
  });

  it("REQ-UI-048 No relations: tasks that block none of each other are drawn under their count", () => {
    const tasks = ["t1", "t2", "t3", "t4", "t5", "t6", "t7"].map((id) => bead(id, { parent: "e-1" }));
    scoped("", [e, ...tasks]);
    expect(screen.getByText("7 without dependencies")).toBeInTheDocument();
    for (const t of tasks) expect(node(t.id)).toBeInTheDocument();
  });

  it("REQ-UI-050 Outside blocker: a blocker outside the scope is a dashed node; Cycle: the warning names the beads", () => {
    const out = bead("out", { issue_type: "epic" });
    const c = bead("c", { parent: "e-1", blocked_by: ["out"] });
    scoped("", [e, out, c]);
    expect(node("out")?.className).toContain("border-dashed");
    cleanup();
    const x = bead("x", { parent: "e-1", blocked_by: ["y"] });
    const y = bead("y", { parent: "e-1", blocked_by: ["x"] });
    scoped("", [e, x, y]);
    expect(screen.getByRole("status")).toHaveTextContent("Dependency cycle between Title x, Title y");
    expect(node("x")).toBeInTheDocument();
    expect(node("y")).toBeInTheDocument();
  });

  it("REQ-UI-079 Through tasks: one arrow between two epics with the label 2 links", () => {
    const e2 = bead("e-2", { issue_type: "epic" });
    const x1 = bead("x", { parent: "e-1" });
    const y = bead("y", { parent: "e-2", blocked_by: ["x"] });
    const w = bead("w", { parent: "e-2", blocked_by: ["x"] });
    view({ beads: [e, e2, x1, y, w], matched: [e, e2, x1, y, w] });
    expect(within(screen.getByRole("list", { name: "Dependencies" })).getByText("e-2 is blocked by e-1")).toBeInTheDocument();
    expect(screen.getByText("2 links")).toBeInTheDocument();
  });

  it("REQ-UI-078 the Graph view's details panel stays in view, scrolls by itself and takes focus", () => {
    scoped("b");
    const panel = screen.getByRole("complementary", { name: "Bead details" });
    expect(screen.getByTestId("graph-canvas")).toContainElement(panel);
    expect(panel).toHaveClass("h-full", "overflow-y-auto", "shadow-lg");
    expect(panel).toHaveAttribute("tabindex", "0");
  });
});

describe("GraphView merge gates", () => {
  it("REQ-UI-116 Merge gate node: the Graph draws the gate as a gate node", () => {
    const gate = bead("g1", { title: "external: p#2", waits_for: { plan: "p", number: 2, track_id: null, lane: null } });
    const waiting = bead("w1", { blocked_by: ["g1"] });
    view({ beads: [...all, gate, waiting], matched: [...noMilestones, gate, waiting] });
    const found = node("g1");
    expect(found).toHaveClass("border-dashed");
    expect(found).toHaveTextContent("Waits for track 2 to merge");
  });

  it("REQ-UI-117 Boxes in tiers: a scope with lanes draws a box per lane, no gate node and no Only linked", () => {
    view({ beads: e12, matched: e12, filters: { scope: "ex-e12", closed: true } });
    expect(screen.getByRole("region", { name: "Lane be" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Lane qa" })).toBeInTheDocument();
    expect(node(g2.id)).toBeNull();
    expect(screen.queryByRole("switch", { name: "Only linked" })).toBeNull();
  });

  it("REQ-UI-117 Scope without lanes: layers and Only linked as before", () => {
    view({ milestone: "m2" });
    expect(screen.queryByRole("region", { name: /^Lane / })).toBeNull();
    expect(screen.getByRole("switch", { name: "Only linked" })).toBeInTheDocument();
  });

  it("REQ-UI-117 filters leave out boxes with no drawn card", () => {
    view({ beads: e12, matched: e12.filter((b) => b.lane === "be" || b.lane === null && b.id === "ex-e12"), filters: { scope: "ex-e12", closed: true } });
    expect(screen.getByRole("region", { name: "Lane be" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Lane qa" })).toBeNull();
  });

  const lane = (n: number, name: string | null, over: Partial<BeadSummary> = {}) =>
    bead(`ex-l.${n}`, { parent: "ex-l", lane: name, track: { plan: "p", number: n }, ...over });
  const lanesView = (children: BeadSummary[]) => {
    const all2 = [bead("ex-l", { issue_type: "epic" }), ...children];
    view({ beads: all2, matched: all2, filters: { scope: "ex-l", closed: true } });
  };
  const box = (name: string) => screen.getByRole("region", { name: `Lane ${name}` });
  const left = (name: string) => Number.parseFloat(box(name).style.left);
  const top = (name: string) => Number.parseFloat(box(name).style.top);

  it("REQ-UI-117 Lanes in a loop: the boxes share a tier, both arrows are drawn and the cycle line names the lanes", () => {
    const a1 = lane(1, "a");
    const b1 = lane(2, "b", { blocked_by: [a1.id] });
    const a2 = lane(3, "a", { blocked_by: [b1.id] });
    lanesView([a1, b1, a2]);
    expect(left("a")).toBe(left("b"));
    expect(top("b")).toBeGreaterThan(top("a"));
    expect(document.querySelector(`[data-arrow="${a1.id}>${b1.id}"]`)).not.toBeNull();
    expect(document.querySelector(`[data-arrow="${b1.id}>${a2.id}"]`)).not.toBeNull();
    const line = screen.getByRole("status");
    expect(line).toHaveTextContent(/^Dependency cycle between /);
    expect(line).toHaveTextContent("a");
    expect(line).toHaveTextContent("b");
  });

  it("REQ-UI-117 No lane box with dependencies: No lane sits in the tier to the right of be, with arrows to it and from it", () => {
    const be = lane(1, "be");
    const n = lane(2, null, { blocked_by: [be.id] });
    const qa = lane(3, "qa", { blocked_by: [n.id] });
    lanesView([be, n, qa]);
    expect(left("No lane")).toBeGreaterThan(left("be"));
    expect(left("qa")).toBeGreaterThan(left("No lane"));
    expect(document.querySelector(`[data-arrow="${be.id}>${n.id}"]`)).not.toBeNull();
    expect(document.querySelector(`[data-arrow="${n.id}>${qa.id}"]`)).not.toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(left("be")).toBeGreaterThanOrEqual(0);
  });

  describe("REQ-UI-149 Show children and REQ-UI-148 panel", () => {
    const g = bead("e1.1.1", { parent: "e1.1" });
    const panel = () => screen.getByRole("complementary", { name: "Bead details" });

    it("REQ-UI-149 REQ-UI-106 Show children sets the scope and clears the selection", async () => {
      const onChange = view({ milestone: "m2", filters: { select: "e1" } });
      await userEvent.click(await screen.findByRole("button", { name: "Show children" }));
      expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ scope: "e1", select: "" }));
    });

    it("REQ-UI-149 Bead without children: no Show children", async () => {
      view({ milestone: "m2", filters: { scope: "e1", select: "e1.1" } });
      expect(await screen.findByRole("link", { name: "Open page" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Show children" })).toBeNull();
    });

    it("REQ-UI-149 Tab of an epic page: no Show children without the trail", async () => {
      const props = {
        project: "p",
        beads: [...all, g],
        matched: [...noMilestones, g],
        milestone: "all",
        filters: { ...parseFilters("?view=graph"), scope: "e1", select: "e1.1" },
        onChange: vi.fn(),
      };
      stubDetails(props.beads);
      render(<GraphView {...props} trail={false} />);
      expect(await screen.findByRole("link", { name: "Open page" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Show children" })).toBeNull();
      cleanup();
      render(<GraphView {...props} />);
      expect(await screen.findByRole("button", { name: "Show children" })).toBeInTheDocument();
    });

    it("REQ-UI-148 REQ-UI-051 Floating drawer stays visible and the node stays pressed", () => {
      view({ milestone: "m2", filters: { select: "e1" } });
      expect(panel()).not.toHaveClass("hidden");
      expect(panel()).toHaveClass("shadow-lg");
      expect(node("e1")).toHaveAttribute("aria-pressed", "true");
    });

    it("REQ-UI-148 a select the view does not draw keeps the panel with the note", () => {
      view({ milestone: "m2", filters: { select: "e1.1" } });
      expect(within(panel()).getByText("Not in the current list")).toBeInTheDocument();
      expect(within(panel()).queryByRole("button", { name: "Focus in graph" })).toBeNull();
    });

    it("REQ-UI-148 empty matched list keeps the details panel with the note and close button", async () => {
      const onChange = view({ milestone: "m2", matched: [], filters: { select: "e1" } });
      expect(screen.getByText("No beads match these filters")).toBeInTheDocument();
      const details = panel();
      expect(within(details).getByText("Not in the current list")).toBeInTheDocument();
      await userEvent.click(within(details).getByRole("button", { name: "Close details" }));
      expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ select: "none" }));
    });
  });

  describe("Focus mode and floating drawer interactions", () => {
    const e = bead("e-1", { issue_type: "epic" });
    const a = bead("a", { parent: "e-1" });
    const b = bead("b", { parent: "e-1", blocked_by: ["a"] });
    const z = bead("z", { parent: "e-1" });
    const set = [e, a, b, z];

    function StatefulGraph({
      beads = set,
      matched = set,
      initial = "?view=graph&scope=e-1",
    }: {
      beads?: BeadSummary[];
      matched?: BeadSummary[];
      initial?: string;
    }) {
      const [filters, setFilters] = useState(() => parseFilters(initial));
      return (
        <GraphView
          project="p"
          beads={beads}
          matched={matched}
          milestone="all"
          filters={filters}
          onChange={setFilters}
        />
      );
    }

    it("selecting a node dims lightly and opens floating Details; clicking Focus isolates only related nodes (and can toggle to Blur others); Escape unwinds Focus then Details", async () => {
      stubDetails(set);
      render(<StatefulGraph />);

      // Click b -> selects it (light dim, no blur, floating Details opens with Focus button)
      await userEvent.click(node("b")!);
      const details = screen.getByRole("complementary", { name: "Bead details" });
      expect(screen.getByTestId("graph-canvas")).toContainElement(details);
      expect(node("b")).toHaveAttribute("aria-pressed", "true");
      expect(node("b")).toHaveAttribute("data-focus-tone", "related");
      expect(node("z")).toHaveAttribute("data-focus-tone", "dim");
      expect(node("z")?.className).not.toContain("blur-[2px]");
      expect(screen.queryByRole("status", { name: "Focus mode" })).toBeNull();

      // Click Focus in Details drawer -> isolates ONLY related nodes (a and b); unrelated z is hidden
      await userEvent.click(within(details).getByRole("button", { name: "Focus in graph" }));
      expect(screen.getByRole("status", { name: "Focus mode" })).toBeInTheDocument();
      expect(node("b")).toHaveAttribute("data-focus-tone", "focused");
      expect(node("a")).toHaveAttribute("data-focus-tone", "related");
      expect(node("z")).toBeNull();

      // Toggle Only related -> Blur others restores z blurred in full context
      await userEvent.click(screen.getByRole("button", { name: "Only related" }));
      expect(screen.getByRole("button", { name: "Blur others" })).toBeInTheDocument();
      expect(node("z")).toHaveAttribute("data-focus-tone", "blur");
      expect(node("z")?.className).toContain("blur-[2px]");

      // First Escape exits Focus while keeping Details open
      screen.getByTestId("graph-canvas").focus();
      await userEvent.keyboard("{Escape}");
      expect(screen.queryByRole("status", { name: "Focus mode" })).toBeNull();
      expect(screen.getByRole("complementary", { name: "Bead details" })).toBeInTheDocument();
      expect(node("z")).toHaveAttribute("data-focus-tone", "dim");

      // Second Escape closes Details
      await userEvent.keyboard("{Escape}");
      expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
      expect(node("z")).toHaveAttribute("data-focus-tone", "none");
    });

    it("Jump to node isolates related dependencies without opening Details drawer, and Details opens on demand", async () => {
      stubDetails(set);
      render(<StatefulGraph />);

      await userEvent.click(screen.getByRole("button", { name: "Jump to node" }));
      await userEvent.type(screen.getByRole("combobox", { name: "Jump to node" }), "b");
      await userEvent.keyboard("{Enter}");

      // Focus isolates a & b without opening the Details drawer
      expect(screen.getByRole("status", { name: "Focus mode" })).toBeInTheDocument();
      expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
      expect(node("b")).toHaveAttribute("data-focus-tone", "focused");
      expect(node("a")).toHaveAttribute("data-focus-tone", "related");
      expect(node("z")).toBeNull();

      // Clicking Details in FocusBanner opens Details, and closing Details keeps Focus active
      await userEvent.click(screen.getByRole("button", { name: "Details" }));
      const details = screen.getByRole("complementary", { name: "Bead details" });
      expect(details).toBeInTheDocument();
      await userEvent.click(within(details).getByRole("button", { name: "Close details" }));
      expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
      expect(screen.getByRole("status", { name: "Focus mode" })).toBeInTheDocument();
      expect(node("z")).toBeNull();
    });

    it("clears Focus mode when the focused node is filtered out or scope changes", async () => {
      stubDetails(set);
      const { rerender } = render(<StatefulGraph beads={set} matched={set} />);

      await userEvent.click(node("b")!);
      await userEvent.click(screen.getByRole("button", { name: "Focus in graph" }));
      expect(screen.getByRole("status", { name: "Focus mode" })).toBeInTheDocument();

      // Filter out b -> Focus mode clears automatically
      rerender(<StatefulGraph beads={set} matched={[e, a, z]} />);
      expect(screen.queryByRole("status", { name: "Focus mode" })).toBeNull();
      expect(node("z")).toHaveAttribute("data-focus-tone", "none");

      // Re-focus on b, then change scope via breadcrumb -> Focus clears
      rerender(<StatefulGraph beads={set} matched={set} />);
      await userEvent.click(node("b")!);
      await userEvent.click(screen.getByRole("button", { name: "Focus in graph" }));
      expect(screen.getByRole("status", { name: "Focus mode" })).toBeInTheDocument();
      await userEvent.click(within(screen.getByRole("navigation", { name: "Graph scope" })).getByRole("button", { name: "p" }));
      expect(screen.queryByRole("status", { name: "Focus mode" })).toBeNull();
    });

    it("expanded mode keeps a single Graph scope navigation landmark and resets when filters match 0 items", async () => {
      stubDetails(set);
      const { rerender } = render(<StatefulGraph beads={set} matched={set} />);
      expect(screen.getAllByRole("navigation", { name: "Graph scope" })).toHaveLength(1);
      await userEvent.click(screen.getByRole("button", { name: "Expand canvas" }));
      expect(screen.getAllByRole("navigation", { name: "Graph scope" })).toHaveLength(1);

      // Filtering to 0 items clears expanded so outer ScopeTrail stays visible and expanded is not armed on return
      rerender(<StatefulGraph beads={set} matched={[]} />);
      expect(screen.getByText("No beads match these filters")).toBeInTheDocument();
      expect(screen.getAllByRole("navigation", { name: "Graph scope" })).toHaveLength(1);

      rerender(<StatefulGraph beads={set} matched={set} />);
      expect(screen.queryByRole("button", { name: "Collapse" })).toBeNull();
    });
  });
});
