import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BeadSummary } from "./api";
import { bead, json, stubBeads } from "./beadFixtures";
import { parseFilters, type BeadFilters } from "./filters";
import { e12, E12, epic, t1, t2, t3, t4, t7, tracks } from "./laneFixtures";
import { LanesView } from "./LanesView";

function view(over: { beads?: BeadSummary[]; matched?: BeadSummary[]; filters?: Partial<BeadFilters> } = {}) {
  const onChange = vi.fn();
  const filters = { ...parseFilters(`?view=lanes&scope=${E12}`), ...over.filters };
  stubDetails(over.beads ?? e12);
  render(<LanesView project="p" beads={over.beads ?? e12} matched={over.matched ?? tracks} milestone="all" filters={filters} onChange={onChange} />);
  return onChange;
}
const card = (id: string) => screen.getByRole("button", { name: new RegExp(`^${id}`) });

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

describe("LanesView", () => {
  it("REQ-UI-111 a scope without lanes says so, with a link to the Graph view", () => {
    view({ beads: [epic, { ...t1, lane: null }], matched: [t1], filters: { q: "x" } });
    expect(screen.getByText("Lanes show for an epic whose tracks have lanes")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /Graph/ });
    expect(link.getAttribute("href")).toContain("view=graph");
    expect(link.getAttribute("href")).toContain("q=x");
  });

  it("REQ-UI-111 no scope (project) gets the same message", () => {
    view({ filters: { scope: "" } });
    expect(screen.getByText("Lanes show for an epic whose tracks have lanes")).toBeInTheDocument();
  });

  it("REQ-UI-111 one header and card per lane, closed cards drawn, gates not drawn", () => {
    view();
    const lanes = screen.getAllByRole("region").map((r) => within(r).getByRole("heading").textContent);
    expect(lanes).toEqual(["be", "fe", "qa", "No lane"]);
    for (const t of tracks) expect(card(t.id)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /ex-e12\.9/ })).toBeNull();
    // the cards do not repeat the lane the row names
    expect(card(t1.id).textContent).not.toContain("be");
  });

  it("REQ-UI-112 headers show State, Held by, Lease and Tracks; the No lane header only its name and Tracks", () => {
    view();
    const be = screen.getByRole("region", { name: "Lane be" });
    expect(within(be).getByText("Running")).toBeInTheDocument();
    expect(within(be).getByText("ann")).toBeInTheDocument();
    expect(within(be).getByText(/^until /)).toBeInTheDocument();
    expect(within(be).getByRole("img", { name: "1 done, 1 in progress of 2 tracks" })).toHaveTextContent("1/2");
    const qa = screen.getByRole("region", { name: "Lane qa" });
    expect(within(qa).getByText("Waiting for be")).toBeInTheDocument();
    expect(within(qa).getByText("Unclaimed")).toBeInTheDocument();
    const fe = screen.getByRole("region", { name: "Lane fe" });
    expect(within(fe).getByText("All tracks closed")).toBeInTheDocument();
    expect(within(fe).queryByText("Held by")).toBeNull();
    expect(within(fe).queryByText("Lease")).toBeNull();
    const none = screen.getByRole("region", { name: "Lane No lane" });
    expect(within(none).queryByText("State")).toBeNull();
    expect(within(none).getByRole("img", { name: /of 1 tracks/ })).toHaveTextContent("0/1");
  });

  it("REQ-UI-113 Waiting and merged markers are drawn", () => {
    view();
    expect(screen.getByText("Waiting")).toBeInTheDocument();
    expect(screen.getByText("Merged")).toBeInTheDocument();
  });

  it("REQ-UI-111 only the cards that match are drawn; a lane with none is left out", () => {
    view({ matched: [t4, t7] });
    expect(screen.queryByRole("region", { name: "Lane be" })).toBeNull();
    expect(card(t4.id)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: new RegExp(`^${t1.id}`) })).toBeNull();
  });

  it("REQ-UI-111 No beads match these filters when no card is drawn", () => {
    view({ matched: [] });
    expect(screen.getByText("No beads match these filters")).toBeInTheDocument();
  });

  it("REQ-UI-111 the scope item of the trail is the epic; the project item returns to the project", async () => {
    const onChange = view();
    const trail = screen.getByRole("navigation", { name: "Lanes scope" });
    expect(within(trail).getAllByRole("button").map((b) => b.textContent)).toEqual(["p", epic.title]);
    await userEvent.click(within(trail).getByRole("button", { name: "p" }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ scope: "", select: "" }));
  });

  it("REQ-UI-106 No panel on opening an epic: selecting a card sets select and opens the panel", async () => {
    const onChange = view();
    expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
    await userEvent.click(card(t2.id));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ select: t2.id }));
    cleanup();
    view({ filters: { select: t2.id } });
    expect(card(t2.id)).toHaveAttribute("aria-pressed", "true");
  });

  it("REQ-UI-147 Tab of an epic page: a click selects the card, a double click opens its page", async () => {
    const onChange = vi.fn();
    stubBeads(() => json([]));
    render(<LanesView project="p" beads={e12} matched={tracks} milestone="all" filters={parseFilters(`?view=lanes&scope=${E12}`)} trail={false} onChange={onChange} />);
    await userEvent.click(card(t2.id));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ select: t2.id }));
    await userEvent.dblClick(card(t2.id));
    expect(window.location.pathname).toBe(`/beads/p/${t2.id}`);
  });

  it("REQ-UI-111 opening a card goes to its page", async () => {
    view();
    await userEvent.dblClick(card(t3.id));
    expect(window.location.pathname).toBe(`/beads/p/${t3.id}`);
  });

  it("REQ-UI-111 closing the panel sets select=none", async () => {
    const onChange = view({ filters: { select: t1.id } });
    await userEvent.click(screen.getByRole("button", { name: "Close details" }));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ select: "none" }));
  });

  it("REQ-UI-111 select=none shows no panel", () => {
    view({ filters: { select: "none" } });
    expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
  });

  it("REQ-UI-114 Moving between rows: Arrow Down from track 2 moves focus and selection to track 3", async () => {
    const onChange = view({ filters: { select: t2.id } });
    card(t2.id).focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ select: t3.id }));
    expect(card(t3.id)).toHaveFocus();
  });

  it("REQ-UI-114 Arrow keys in a row, nothing at an edge, Escape and Enter as in the Graph", async () => {
    const onChange = view({ filters: { select: t1.id } });
    card(t1.id).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ select: t2.id }));
    await userEvent.keyboard("{Escape}");
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ select: "none" }));
    await userEvent.keyboard("{Enter}"); // Enter on a card that is not selected selects it (REQ-UI-147)
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ select: t2.id }));
  });

  it("REQ-UI-114 Escape from the scope's own selection closes the panel", async () => {
    const onChange = view();
    card(t1.id).focus();
    await userEvent.keyboard("{Escape}");
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ select: "none" }));
  });

  it("REQ-UI-114 the list for screen readers names lanes and merge gates", () => {
    view();
    const list = screen.getByRole("list", { name: "Lanes" });
    const text = within(list).getAllByRole("listitem").map((li) => li.textContent);
    expect(text).toContain("be: Running, held by ann, lease until 1 Jan 2099, 16:00, 1/2 closed");
    expect(text).toContain("qa #4 waits for be #2: merge pending");
    expect(text).toContain("qa #4 waits for fe #3: merged");
    expect(list.className).toContain("sr-only");
  });

  it("REQ-UI-111 only one card is a tab stop", () => {
    view();
    expect(screen.getAllByRole("button").filter((b) => b.tabIndex === 0 && b.hasAttribute("data-node"))).toHaveLength(1);
  });

  describe("REQ-UI-149 Show children and REQ-UI-148 panel", () => {
    const sub = bead(`${t2.id}.1`, { parent: t2.id });
    const panel = () => screen.getByRole("complementary", { name: "Bead details" });

    it("REQ-UI-149 REQ-UI-106 Show children sets the scope and clears the selection", async () => {
      const onChange = view({ beads: [...e12, sub], filters: { select: t2.id } });
      await userEvent.click(await screen.findByRole("button", { name: "Show children" }));
      expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ scope: t2.id, select: "" }));
    });

    it("REQ-UI-149 Bead without children: no Show children", async () => {
      view({ beads: [...e12, sub], filters: { select: t1.id } });
      expect(await screen.findByRole("link", { name: "Open page" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Show children" })).toBeNull();
    });

    it("REQ-UI-149 Tab of an epic page: no Show children without the trail", async () => {
      const props = {
        project: "p",
        beads: [...e12, sub],
        matched: tracks,
        milestone: "all",
        filters: { ...parseFilters(`?view=lanes&scope=${E12}`), select: t2.id },
        onChange: vi.fn(),
      };
      stubDetails(props.beads);
      render(<LanesView {...props} trail={false} />);
      expect(await screen.findByRole("link", { name: "Open page" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Show children" })).toBeNull();
      cleanup();
      render(<LanesView {...props} />);
      expect(await screen.findByRole("button", { name: "Show children" })).toBeInTheDocument();
    });

    it("REQ-UI-148 a select the view does not draw keeps the panel with the note", () => {
      view({ filters: { select: "ex-e12.99" } });
      expect(within(panel()).getByText("Not in the current list")).toBeInTheDocument();
    });

    it("REQ-UI-148 when filters match zero cards, a selected bead still renders its Details panel alongside the empty message", () => {
      view({ matched: [], filters: { select: t2.id } });
      expect(screen.getByText("No beads match these filters")).toBeInTheDocument();
      expect(within(panel()).getByText("Not in the current list")).toBeInTheDocument();
    });
  });

  describe("Focus mode and floating drawer interactions", () => {
    function StatefulLanes({
      beads = e12,
      matched = tracks,
      initial = `?view=lanes&scope=${E12}`,
    }: {
      beads?: BeadSummary[];
      matched?: BeadSummary[];
      initial?: string;
    }) {
      const [filters, setFilters] = useState(() => parseFilters(initial));
      return (
        <LanesView
          project="p"
          beads={beads}
          matched={matched}
          milestone="all"
          filters={filters}
          onChange={setFilters}
        />
      );
    }

    it("Focus button in floating Details drawer isolates related lanes by default, toggles to Blur others, and Escape unwinds Focus then Details", async () => {
      stubDetails(e12);
      render(<StatefulLanes />);

      // Click t2 -> selects it (light dim, floating Details opens inside lanes-canvas)
      await userEvent.click(card(t2.id));
      const details = screen.getByRole("complementary", { name: "Bead details" });
      expect(screen.getByTestId("lanes-canvas")).toContainElement(details);
      expect(card(t2.id)).toHaveAttribute("aria-pressed", "true");
      expect(card(t3.id)).toHaveAttribute("data-focus-tone", "dim");
      expect(card(t3.id).className).not.toContain("blur-[2px]");
      expect(screen.queryByRole("status", { name: "Focus mode" })).toBeNull();

      // Click Focus in Details drawer -> isolates ONLY related cards & lanes (be + qa); unrelated Lane fe / t3 omitted
      await userEvent.click(within(details).getByRole("button", { name: "Focus in graph" }));
      expect(screen.getByRole("status", { name: "Focus mode" })).toBeInTheDocument();
      expect(card(t2.id)).toHaveAttribute("data-focus-tone", "focused");
      expect(card(t1.id)).toHaveAttribute("data-focus-tone", "related");
      expect(card(t4.id)).toHaveAttribute("data-focus-tone", "related");
      expect(screen.queryByRole("button", { name: new RegExp(`^${t3.id}`) })).toBeNull();
      expect(screen.queryByRole("region", { name: "Lane fe" })).toBeNull();

      // Toggle Only related -> Blur others restores full board with unrelated lanes blurred
      await userEvent.click(screen.getByRole("button", { name: "Only related" }));
      expect(card(t3.id)).toHaveAttribute("data-focus-tone", "blur");
      expect(screen.getByRole("region", { name: "Lane fe" })).toHaveAttribute("data-focus-tone", "blur");

      // First Escape exits Focus while keeping Details open
      screen.getByTestId("lanes-canvas").focus();
      await userEvent.keyboard("{Escape}");
      expect(screen.queryByRole("status", { name: "Focus mode" })).toBeNull();
      expect(screen.getByRole("complementary", { name: "Bead details" })).toBeInTheDocument();
      expect(card(t3.id)).toHaveAttribute("data-focus-tone", "dim");

      // Second Escape closes Details and returns focus to the card
      await userEvent.keyboard("{Escape}");
      expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
      expect(card(t3.id)).toHaveAttribute("data-focus-tone", "none");
      expect(card(t2.id)).toHaveFocus();
    });

    it("Jump to node in Lanes view isolates related dependency chain without opening Details drawer", async () => {
      stubDetails(e12);
      render(<StatefulLanes />);

      await userEvent.click(screen.getByRole("button", { name: "Jump to node" }));
      await userEvent.type(screen.getByRole("combobox", { name: "Jump to node" }), t2.id);
      await userEvent.keyboard("{Enter}");

      expect(screen.getByRole("status", { name: "Focus mode" })).toBeInTheDocument();
      expect(screen.queryByRole("complementary", { name: "Bead details" })).toBeNull();
      expect(card(t2.id)).toHaveAttribute("data-focus-tone", "focused");
      expect(card(t1.id)).toHaveAttribute("data-focus-tone", "related");
      expect(card(t4.id)).toHaveAttribute("data-focus-tone", "related");
      expect(screen.queryByRole("region", { name: "Lane fe" })).toBeNull();
    });

    it("clears Focus mode when the focused card is filtered out", async () => {
      stubDetails(e12);
      const { rerender } = render(<StatefulLanes matched={tracks} />);

      await userEvent.click(card(t2.id));
      await userEvent.click(screen.getByRole("button", { name: "Focus in graph" }));
      expect(screen.getByRole("status", { name: "Focus mode" })).toBeInTheDocument();

      rerender(<StatefulLanes matched={[t1, t3, t4, t7]} />);
      expect(screen.queryByRole("status", { name: "Focus mode" })).toBeNull();
      expect(card(t3.id)).toHaveAttribute("data-focus-tone", "none");
    });

    it("expanded mode keeps a single Lanes scope navigation landmark and resets when filters match 0 cards", async () => {
      stubDetails(e12);
      const { rerender } = render(<StatefulLanes matched={tracks} />);
      expect(screen.getAllByRole("navigation", { name: "Lanes scope" })).toHaveLength(1);
      await userEvent.click(screen.getByRole("button", { name: "Expand canvas" }));
      expect(screen.getAllByRole("navigation", { name: "Lanes scope" })).toHaveLength(1);

      // Filtering to 0 cards clears expanded so outer ScopeTrail stays visible and expanded is not armed on return
      rerender(<StatefulLanes matched={[]} />);
      expect(screen.getByText("No beads match these filters")).toBeInTheDocument();
      expect(screen.getAllByRole("navigation", { name: "Lanes scope" })).toHaveLength(1);

      rerender(<StatefulLanes matched={tracks} />);
      expect(screen.queryByRole("button", { name: "Collapse" })).toBeNull();
    });
  });
});
