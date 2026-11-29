import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DailyPointsChart, dailyPoints } from "./DailyPointsChart";

afterEach(cleanup);

const burnup = [
  { day: "2026-11-11", scope_points: 24, done_points: 0 },
  { day: "2026-11-12", scope_points: 27, done_points: 2.5 },
  { day: "2026-11-13", scope_points: 25, done_points: 6 },
];

describe("DailyPointsChart", () => {
  it("derives points done and scope change per working day from the burn-up", () => {
    expect(dailyPoints(burnup)).toEqual([
      { day: "2026-11-12", done: 2.5, scope: 3 },
      { day: "2026-11-13", done: 3.5, scope: -2 },
    ]);
  });

  it("labels the chart with the totals", () => {
    render(<DailyPointsChart burnup={burnup} today="2026-11-13" />);
    expect(screen.getByRole("heading", { name: "Daily points" })).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Daily points: 6 points done and scope changed by 1 points over 2 working days" }),
    ).toBeInTheDocument();
  });

  it("explains an empty chart on the first working day", () => {
    render(<DailyPointsChart burnup={burnup.slice(0, 1)} today="2026-11-11" />);
    expect(screen.getByText("Shows from the second working day")).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });
});
