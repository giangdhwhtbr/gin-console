import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BurndownChart, BurndownTooltip, buildBurndownSeries } from "./BurndownChart";
import { burndownMilestone, burndownReport, burndownSummary } from "./burndownFixtures";

afterEach(cleanup);

const scenarioReport = burndownReport({
  today: "2026-11-13",
  project_start: "2026-11-02",
  project_end: "2026-12-18",
  summary: burndownSummary({
    scope_points: 200,
    scope_at_start: 180,
    burned_points: 70,
    remaining_points: 130,
    working_days: 35,
    elapsed_days: 10,
    days_left: 25,
    burn_rate: 7.0,
    needed_rate: 5.2,
    forecast_finish: "2027-01-05",
    overflow_days: 12,
  }),
  series: [
    { day: "2026-11-02", scope_points: 180, burned_points: 0, remaining_points: 180 },
    { day: "2026-11-06", scope_points: 180, burned_points: 30, remaining_points: 150 },
    { day: "2026-11-13", scope_points: 200, burned_points: 70, remaining_points: 130 },
  ],
  milestones: [
    burndownMilestone("m1", { title: "Foundation", status: "closed", start: "2026-11-02", end: "2026-11-13", closed_on: "2026-11-13" }),
    burndownMilestone("m2", { title: "Checkout v2", status: "active", start: "2026-11-16", end: "2026-12-04", closed_on: null }),
    burndownMilestone("m3", { title: "Launch", status: "planned", start: "2026-12-07", end: "2026-12-18", closed_on: null }),
  ],
});

describe("BurndownChart", () => {
  it("REQ-REPORTS-049 Lines, markers, and overflow wash: builds ideal/forecast series, renders markers, legend, wash, and accessible label", () => {
    const { rows, afterEnd, lastDay, forecastStart } = buildBurndownSeries(scenarioReport);

    expect(rows[0]).toMatchObject({ day: "2026-11-02", remaining: 180, burned: 0, scope: 180, ideal: 200 });
    expect(rows.find((r) => r.day === "2026-11-13")).toMatchObject({ remaining: 130, burned: 70, scope: 200, forecast: 130 });
    expect(rows.find((r) => r.day === "2026-12-18")).toMatchObject({ ideal: 0 });
    expect(rows.find((r) => r.day === "2027-01-05")).toMatchObject({ forecast: 0 });
    expect(rows.some((r) => r.day === "2026-12-04")).toBe(true);
    expect(forecastStart).toBe("2026-11-13");
    expect(afterEnd).toBe("2026-12-21");
    expect(lastDay).toBe("2027-01-05");

    const { container } = render(<BurndownChart report={scenarioReport} selected="m2" />);
    expect(screen.getByRole("heading", { name: "Overall burndown" })).toBeInTheDocument();
    expect(
      screen.getByText("Remaining points across all dated milestones, with ideal pace and burn-rate forecast."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Overall burndown: 70 of 200 points burned; 130 points remaining" }),
    ).toBeInTheDocument();

    for (const label of ["Remaining", "Ideal pace", "Forecast"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }

    expect(container.textContent).toContain("Today");
    expect(container.textContent).toContain("Foundation");
    expect(container.textContent).toContain("Checkout v2");
    expect(container.textContent).toContain("Launch");
    expect(container.querySelector(".recharts-reference-area")).not.toBeNull();
    // Both Today and the selected milestone m2 reference lines use the identity colour
    expect(container.querySelectorAll('.recharts-reference-line line[stroke="var(--color-identity)"]').length).toBe(2);
  });

  it("REQ-REPORTS-049 Tooltip shows scope alongside remaining on actual days and forecast on future days", () => {
    const { rerender } = render(
      <BurndownTooltip
        active
        today="2026-11-13"
        payload={[
          {
            payload: {
              day: "2026-11-11",
              remaining: 17,
              burned: 4,
              scope: 21,
              ideal: 18.5,
              forecast: null,
            },
          },
        ]}
      />,
    );
    expect(screen.getByText("11 Nov")).toBeInTheDocument();
    expect(screen.getByText("Remaining 17 pts")).toBeInTheDocument();
    expect(screen.getByText("Burned 4 pts")).toBeInTheDocument();
    expect(screen.getByText("Total scope 21 pts")).toBeInTheDocument();
    expect(screen.getByText("Ideal remaining 18.5 pts")).toBeInTheDocument();

    rerender(
      <BurndownTooltip
        active
        today="2026-11-13"
        payload={[
          {
            payload: {
              day: "2026-12-28",
              remaining: null,
              burned: null,
              scope: null,
              ideal: null,
              forecast: 24,
            },
          },
        ]}
      />,
    );
    expect(screen.getByText("28 Dec")).toBeInTheDocument();
    expect(screen.getByText("Forecast 24 pts")).toBeInTheDocument();
    expect(screen.queryByText(/Remaining/)).toBeNull();
  });

  it("REQ-REPORTS-049 omits Forecast when forecast_finish is null or remaining_points is 0, and omits overflow wash when on track", () => {
    const noForecast = burndownReport({
      ...scenarioReport,
      summary: burndownSummary({ ...scenarioReport.summary, burn_rate: 0, forecast_finish: null, overflow_days: 0 }),
    });
    const nullResult = buildBurndownSeries(noForecast);
    expect(nullResult.forecastStart).toBeNull();
    expect(nullResult.afterEnd).toBeNull();
    expect(nullResult.rows.every((r) => r.forecast === null)).toBe(true);

    const allDone = burndownReport({
      ...scenarioReport,
      summary: burndownSummary({
        ...scenarioReport.summary,
        burned_points: 200,
        remaining_points: 0,
        forecast_finish: "2026-11-13",
        overflow_days: 0,
      }),
    });
    const doneResult = buildBurndownSeries(allDone);
    expect(doneResult.forecastStart).toBeNull();
    expect(doneResult.afterEnd).toBeNull();
    expect(doneResult.rows.every((r) => r.forecast === null)).toBe(true);

    const onTrack = burndownReport({
      ...scenarioReport,
      summary: burndownSummary({
        ...scenarioReport.summary,
        forecast_finish: "2026-12-10",
        overflow_days: 0,
      }),
    });
    const onTrackResult = buildBurndownSeries(onTrack);
    expect(onTrackResult.afterEnd).toBeNull();
    expect(onTrackResult.rows.find((r) => r.day === "2026-12-10")).toMatchObject({ forecast: 0 });

    const { container } = render(<BurndownChart report={onTrack} selected={null} />);
    expect(container.querySelector(".recharts-reference-area")).toBeNull();
  });

  it("REQ-REPORTS-049 keeps Remaining line continuous across a weekend milestone end inside the series span", () => {
    const weekendMilestone = burndownReport({
      today: "2026-11-13",
      project_start: "2026-11-02",
      project_end: "2026-11-20",
      summary: burndownSummary({
        scope_points: 100,
        scope_at_start: 100,
        burned_points: 40,
        remaining_points: 60,
        forecast_finish: "2026-11-20",
        overflow_days: 0,
      }),
      series: [
        { day: "2026-11-02", scope_points: 100, burned_points: 0, remaining_points: 100 },
        { day: "2026-11-06", scope_points: 100, burned_points: 20, remaining_points: 80 },
        { day: "2026-11-09", scope_points: 100, burned_points: 30, remaining_points: 70 },
        { day: "2026-11-13", scope_points: 100, burned_points: 40, remaining_points: 60 },
      ],
      milestones: [
        burndownMilestone("m1", { title: "Weekend End", status: "closed", start: "2026-11-02", end: "2026-11-07", closed_on: "2026-11-06" }),
        burndownMilestone("m2", { title: "Finish", status: "active", start: "2026-11-09", end: "2026-11-20", closed_on: null }),
      ],
    });

    const { rows } = buildBurndownSeries(weekendMilestone);
    expect(rows.find((r) => r.day === "2026-11-07")).toMatchObject({ remaining: null });

    const { container } = render(<BurndownChart report={weekendMilestone} selected={null} />);
    const remainingCurve = container.querySelector('path.recharts-line-curve[stroke="var(--state-progress)"]');
    expect(remainingCurve).not.toBeNull();
    const d = remainingCurve?.getAttribute("d") ?? "";
    expect(d.match(/M/g)).toHaveLength(1);
  });

  it("REQ-REPORTS-049 draws overflow warning wash when completed late with remaining_points 0 and forecast_finish after project_end", () => {
    const completedLate = burndownReport({
      today: "2026-11-20",
      project_start: "2026-11-02",
      project_end: "2026-11-13",
      summary: burndownSummary({
        scope_points: 100,
        scope_at_start: 100,
        burned_points: 100,
        remaining_points: 0,
        working_days: 10,
        elapsed_days: 13,
        days_left: 0,
        burn_rate: 7.69,
        needed_rate: null,
        forecast_finish: "2026-11-18",
        overflow_days: 3,
      }),
      series: [
        { day: "2026-11-02", scope_points: 100, burned_points: 0, remaining_points: 100 },
        { day: "2026-11-13", scope_points: 100, burned_points: 80, remaining_points: 20 },
        { day: "2026-11-18", scope_points: 100, burned_points: 100, remaining_points: 0 },
      ],
      milestones: [
        burndownMilestone("m1", { title: "Late Release", status: "closed", start: "2026-11-02", end: "2026-11-13", closed_on: "2026-11-18" }),
      ],
    });

    const { rows, afterEnd, lastDay, forecastStart } = buildBurndownSeries(completedLate);
    expect(forecastStart).toBeNull();
    expect(rows.every((r) => r.forecast === null)).toBe(true);
    expect(afterEnd).toBe("2026-11-16");
    expect(lastDay).toBe("2026-11-20");
    expect(rows.some((r) => r.day === "2026-11-18")).toBe(true);

    const { container } = render(<BurndownChart report={completedLate} selected={null} />);
    expect(container.querySelector(".recharts-reference-area")).not.toBeNull();
    expect(container.querySelector('path.recharts-line-curve[stroke="var(--state-done)"]')).toBeNull();
  });
});
