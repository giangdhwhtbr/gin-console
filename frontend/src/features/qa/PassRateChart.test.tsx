import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { formatPassRateTooltip, PassRateChart, PassRateTooltip } from "./PassRateChart";

afterEach(cleanup);

describe("PassRateChart", () => {
  it("REQ-QA-018 nine capabilities: a name with a dot is drawn and the 9th line cycles back to the first colour", () => {
    const names = ["a.b", "c", "d", "e", "f", "g", "h", "i", "j"];
    const rows = names.map((name) => ({
      name,
      points: [
        { date: "2026-06-01", passed: 1, failed: 0, rate: 1 },
        { date: "2026-06-02", passed: 1, failed: 0, rate: 1 },
      ],
    }));
    const { container } = render(<PassRateChart rows={rows} days={["2026-06-01", "2026-06-02"]} />);
    const strokes = [...container.querySelectorAll("path.recharts-line-curve")].map((path) => path.getAttribute("stroke"));
    expect(strokes).toHaveLength(9);
    expect(strokes[8]).toBe("var(--series-1)");
  });

  it("REQ-QA-018 renders heading, description, accessible label, and legend entries for each capability", () => {
    const rows = [
      {
        name: "beads",
        points: [
          { date: "2026-06-01", passed: 0, failed: 0, rate: null },
          { date: "2026-06-02", passed: 1, failed: 1, rate: 0.5 },
        ],
      },
      {
        name: "ui",
        points: [
          { date: "2026-06-01", passed: 2, failed: 0, rate: 1 },
          { date: "2026-06-02", passed: 3, failed: 1, rate: 0.75 },
        ],
      },
    ];
    render(<PassRateChart rows={rows} days={["2026-06-01", "2026-06-02"]} />);
    expect(screen.getByRole("heading", { name: "Pass rate by capability" })).toBeInTheDocument();
    expect(screen.getByText("Share of passing runs per day for each capability. Gaps mark days with no runs.")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Pass rate per day by capability, 2026-06-01 to 2026-06-02" })).toBeInTheDocument();
    const legend = screen.getByRole("list", { name: "Pass rate legend" });
    expect(within(legend).getByText("beads")).toBeInTheDocument();
    expect(within(legend).getByText("ui")).toBeInTheDocument();
  });

  it("REQ-QA-018 formats tooltip entries with percentage and passed/total counts or no runs", () => {
    expect(formatPassRateTooltip("ui", { passed: 3, failed: 1, rate: 0.75 })).toBe("ui: 75% (3/4)");
    expect(formatPassRateTooltip("beads", { passed: 0, failed: 0, rate: null })).toBe("beads: no runs");
    expect(formatPassRateTooltip("beads", undefined)).toBe("beads: no runs");

    const rows = [
      { name: "beads", points: [{ date: "2026-06-01", passed: 0, failed: 0, rate: null }] },
      { name: "ui", points: [{ date: "2026-06-01", passed: 3, failed: 1, rate: 0.75 }] },
    ];
    const colors = new Map([
      ["beads", "var(--series-1)"],
      ["ui", "var(--series-2)"],
    ]);
    render(<PassRateTooltip active label="2026-06-01" rows={rows} colors={colors} />);
    expect(screen.getByText("2026-06-01")).toBeInTheDocument();
    expect(screen.getByText("ui: 75% (3/4)")).toBeInTheDocument();
    expect(screen.getByText("beads: no runs")).toBeInTheDocument();
  });
});

