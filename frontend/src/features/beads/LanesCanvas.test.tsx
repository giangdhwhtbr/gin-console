import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bead, fakeChoose } from "./beadFixtures";
import { e12, E12, g2, g3, t1, t2, t3, t4, t7, tracks } from "./laneFixtures";
import { lanesOf } from "./lanes";
import { LanesCanvas } from "./LanesCanvas";

function box(width: number, height: number) {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(height);
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const board = lanesOf(e12, E12, new Set(tracks.map((t) => t.id)), new Date("2026-11-20T10:00:00Z"));
const props = { board, beads: e12, selected: "", tabStop: t4.id, choose: fakeChoose(), onSelect: vi.fn(), onEscape: vi.fn() }; // REQ-UI-147
const card = (id: string) => screen.getByRole("button", { name: new RegExp(`^${id}`) });
const zoom = () => within(screen.getByRole("group", { name: "Zoom" }));

describe("LanesCanvas", () => {
  it("REQ-UI-111 the header column is opaque and pinned left, the cards sit at the board's positions", () => {
    render(<LanesCanvas {...props} />);
    const header = screen.getByRole("region", { name: "Lane be" }).parentElement!;
    const rail = header.parentElement!;
    expect(rail.className).toContain("left-0");
    expect(rail.className).toContain("bg-card");
    expect(header.className).toContain("bg-card");
    expect(header.style.width).toBe("240px"); // the jsdom fallback
    const btn = card(t4.id);
    const placed = board.rows.flatMap((r) => r.cards).find((c) => c.bead.id === t4.id)!;
    expect(btn.style.left).toBe(`${placed.x}px`);
    expect(btn.style.top).toBe(`${placed.y}px`);
  });

  it("REQ-UI-110 the lanes canvas keeps its layers inside (isolate)", () => {
    render(<LanesCanvas {...props} />);
    expect(screen.getByTestId("lanes-canvas").className).toContain("isolate");
  });

  it("REQ-UI-122 Wheel over the Lanes view: bounded interactive viewport lets plain wheel pass and Ctrl+wheel zooms", () => {
    box(5000, 5000);
    render(<LanesCanvas {...props} />);
    const canvas = screen.getByTestId("lanes-canvas");
    expect(canvas).toHaveClass("isolate", "overflow-hidden");
    expect(zoom().getByText("100%")).toBeInTheDocument();
    expect(fireEvent.wheel(canvas, { deltaY: 600 })).toBe(true);
    expect(zoom().getByText("100%")).toBeInTheDocument();
    expect(fireEvent.wheel(canvas, { deltaY: -100, ctrlKey: true })).toBe(false);
    expect(zoom().getByText("110%")).toBeInTheDocument();
  });

  it("REQ-UI-111 the header is 168px under 1024px windows", () => {
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    render(<LanesCanvas {...props} />);
    expect(screen.getByRole("region", { name: "Lane be" }).parentElement!.style.width).toBe("168px");
  });

  it("selecting a card highlights its dependency chain and lightly dims unrelated cards, arrows, markers, and lane headers", () => {
    const { container } = render(<LanesCanvas {...props} selected={t2.id} />);
    expect(card(t2.id)).toHaveAttribute("aria-pressed", "true");
    expect(card(t2.id)).toHaveAttribute("data-dimmed", "false");
    expect(card(t2.id)).toHaveAttribute("data-focus-tone", "related");
    expect(card(t1.id)).toHaveAttribute("data-dimmed", "false");
    expect(card(t4.id)).toHaveAttribute("data-dimmed", "false");
    expect(card(t3.id)).toHaveAttribute("data-dimmed", "true");
    expect(card(t3.id)).toHaveAttribute("data-focus-tone", "dim");
    expect(card(t7.id)).toHaveAttribute("data-dimmed", "true");
    expect(card(t7.id).className).not.toContain("blur-[2px]");
    expect(screen.getByRole("region", { name: "Lane be" })).toHaveAttribute("data-focus-tone", "none");
    expect(screen.getByRole("region", { name: "Lane qa" })).toHaveAttribute("data-focus-tone", "none");
    expect(screen.getByRole("region", { name: "Lane fe" })).toHaveAttribute("data-focus-tone", "dim");
    expect(screen.getByRole("region", { name: "Lane No lane" })).toHaveAttribute("data-focus-tone", "dim");
    expect(container.querySelector(`[data-marker="${g2.id}"]`)).toHaveAttribute("data-focus-tone", "none");
    expect(container.querySelector(`[data-marker="${g3.id}"]`)).toHaveAttribute("data-focus-tone", "dim");
    expect(container.querySelector(`polyline[data-arrow="${t2.id}>${t4.id}>${g2.id}"]`)).toHaveAttribute("data-focus-tone", "none");
    expect(container.querySelector(`polyline[data-arrow="${t3.id}>${t4.id}>${g3.id}"]`)).toHaveAttribute("data-focus-tone", "dim");
  });

  it("Focus mode blurs unrelated cards, arrows, markers, and lane headers and highlights the focused card", () => {
    box(5000, 5000);
    const { container } = render(<LanesCanvas {...props} selected={t2.id} focused />);
    expect(screen.getByRole("status", { name: "Focus mode" })).toBeInTheDocument();
    expect(card(t2.id)).toHaveAttribute("data-focus-tone", "focused");
    expect(card(t2.id)).toHaveClass("ring-2");
    expect(card(t1.id)).toHaveAttribute("data-focus-tone", "related");
    expect(card(t4.id)).toHaveAttribute("data-focus-tone", "related");
    expect(card(t3.id)).toHaveAttribute("data-focus-tone", "blur");
    expect(card(t3.id).className).toContain("blur-[2px]");
    expect(card(t7.id)).toHaveAttribute("data-focus-tone", "blur");
    const feHeader = screen.getByRole("region", { name: "Lane fe" });
    expect(feHeader).toHaveAttribute("data-focus-tone", "blur");
    expect(feHeader.className).toContain("blur-[2px]");
    expect(screen.getByRole("region", { name: "Lane be" })).toHaveAttribute("data-focus-tone", "none");
    const g3Marker = container.querySelector<HTMLElement>(`[data-marker="${g3.id}"]`)!;
    expect(g3Marker).toHaveAttribute("data-focus-tone", "blur");
    expect(g3Marker.className).toContain("blur-[2px]");
    expect(container.querySelector(`[data-marker="${g2.id}"]`)).toHaveAttribute("data-focus-tone", "none");
    const unrelatedArrow = container.querySelector(`polyline[data-arrow="${t3.id}>${t4.id}>${g3.id}"]`)!;
    expect(unrelatedArrow).toHaveAttribute("data-focus-tone", "blur");
    expect(unrelatedArrow.getAttribute("class")).toContain("blur-[2px]");
    expect(container.querySelector(`polyline[data-arrow="${t2.id}>${t4.id}>${g2.id}"]`)).toHaveAttribute("data-focus-tone", "none");
    const headerCol = screen.getByRole("region", { name: "Lane be" }).parentElement!;
    expect(headerCol.className).toContain("transition-transform");
    expect(headerCol.parentElement!.className).toContain("transition-[width]");
  });

  it("REQ-UI-113 one arrow per link, and an opaque marker with its words above the arrows", () => {
    const { container } = render(<LanesCanvas {...props} />);
    expect(container.querySelectorAll("svg polyline")).toHaveLength(board.arrows.length);
    const marker = container.querySelector<HTMLElement>("[data-marker]")!;
    expect(marker.className).toContain("bg-card");
    expect(marker).toHaveTextContent(/Waiting|Merged/);
  });

  it("REQ-UI-114 keys: the list for screen readers has one item per lane and gate", () => {
    render(<LanesCanvas {...props} />);
    expect(screen.getByRole("list", { name: "Lanes" }).children).toHaveLength(board.rows.length + board.markers.length);
  });

  it("REQ-UI-114 two merge gates between the same tracks give two list items and no duplicate key warning", () => {
    const twin = bead(`${E12}.11`, { parent: E12, waits_for: g2.waits_for });
    const beads = e12.map((b) => (b.id === t4.id ? { ...b, blocked_by: [...b.blocked_by, twin.id] } : b)).concat(twin);
    const twinBoard = lanesOf(beads, E12, new Set(tracks.map((t) => t.id)), new Date("2026-11-20T10:00:00Z"));
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(<LanesCanvas {...props} board={twinBoard} beads={beads} />);
    const items = screen.getByRole("list", { name: "Lanes" }).children;
    expect(items).toHaveLength(twinBoard.rows.length + 3);
    expect(Array.from(items).filter((li) => li.textContent === "qa #4 waits for be #2: merge pending")).toHaveLength(2);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});
