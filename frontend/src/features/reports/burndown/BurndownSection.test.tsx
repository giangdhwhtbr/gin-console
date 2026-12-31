import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HintProvider } from "@/components/HintProvider";
import { BurndownSection } from "./BurndownSection";
import { burndownMilestone, burndownReport, burndownSummary } from "./burndownFixtures";

afterEach(cleanup);

describe("BurndownSection", () => {
  it("REQ-REPORTS-048 Active project with five milestones: renders figures with warning colours and highlights selected milestone row", () => {
    const report = burndownReport({
      project: "alpha",
      today: "2026-11-13",
      project_start: "2026-11-02",
      project_end: "2027-01-22",
      summary: burndownSummary({
        scope_points: 200,
        scope_at_start: 180,
        burned_points: 70,
        remaining_points: 130,
        working_days: 60,
        elapsed_days: 35,
        days_left: 25,
        burn_rate: 2.0,
        needed_rate: 2.6,
        forecast_finish: "2027-02-10",
        overflow_days: 12,
      }),
      milestones: [
        burndownMilestone("m1", {
          title: "Phase 1",
          status: "closed",
          start: "2026-11-02",
          end: "2026-11-13",
          closed_on: "2026-11-13",
          scope_points: 40,
          burned_points: 40,
          remaining_points: 0,
          projected_burn: null,
          projected_remaining_at_end: 130,
        }),
        burndownMilestone("m2", {
          title: "Checkout v2",
          status: "active",
          start: "2026-11-16",
          end: "2026-12-04",
          scope_points: 50,
          burned_points: 30,
          remaining_points: 20,
          projected_burn: 30,
          projected_remaining_at_end: 100,
        }),
        burndownMilestone("m3", { title: "Payments", status: "planned", start: "2026-12-07", end: "2026-12-18" }),
        burndownMilestone("m4", { title: "Billing", status: "scheduled", start: "2026-12-21", end: "2027-01-08" }),
        burndownMilestone("m5", { title: "GA Launch", status: "planned", start: "2027-01-11", end: "2027-01-22" }),
      ],
    });

    render(
      <HintProvider>
        <BurndownSection project="alpha" state={{ status: "ok", report }} selected="m2" onRetry={vi.fn()} />
      </HintProvider>,
    );

    const group = screen.getByRole("group", { name: "Key figures" });
    expect(group).toHaveClass("grid-cols-1", "sm:grid-cols-2", "lg:grid-cols-5");
    expect(group.querySelectorAll("[data-hint]").length).toBe(5);

    expect(within(group).getByText("200 pts")).toBeInTheDocument();
    expect(within(group).getByText("+20 since start")).toHaveClass("text-state-blocked");
    expect(within(group).getByText("70 pts")).toBeInTheDocument();
    expect(within(group).getByText("35% of scope")).not.toHaveClass("text-state-blocked");
    expect(within(group).getByText("130 pts")).toBeInTheDocument();
    expect(within(group).getByText("4 open milestones")).toBeInTheDocument();
    expect(within(group).getByText("2.0 pts/day")).toBeInTheDocument();
    expect(within(group).getByText("needs 2.6 to end on 22 Jan 2027")).toHaveClass("text-state-blocked");
    expect(within(group).getByText("10 Feb 2027")).toBeInTheDocument();
    expect(within(group).getByText("12 working days late")).toHaveClass("text-state-blocked");

    expect(screen.getByRole("heading", { name: "Milestones & forecast" })).toBeInTheDocument();
    const table = screen.getByRole("table");
    const m2Link = within(table).getByRole("link", { name: "Checkout v2" });
    expect(m2Link).toHaveAttribute("href", "/milestones/alpha/m2");
    const m2Row = m2Link.closest("tr");
    expect(m2Row).toHaveAttribute("aria-current", "true");
    expect(m2Row).toHaveClass("bg-muted");
    expect(within(table).getByText("Closed")).toBeInTheDocument();
    expect(within(table).getByText("Active")).toBeInTheDocument();
    expect(within(table).getByText("Scheduled")).toBeInTheDocument();
    expect(within(table).getAllByText("Planned")).toHaveLength(2);
    expect(table.closest("[data-slot='table-container']")).toHaveClass("overflow-x-auto");
  });

  it("REQ-REPORTS-048 handles shrunk/unchanged scope, single/closed milestones, on-track finish, and null burn/forecast", () => {
    const shrunkOnTrack = burndownReport({
      project: "alpha",
      today: "2026-11-13",
      project_end: "2026-12-18",
      summary: burndownSummary({
        scope_points: 90,
        scope_at_start: 100,
        burned_points: 45,
        remaining_points: 45,
        burn_rate: 3.0,
        needed_rate: 1.8,
        forecast_finish: "2026-12-04",
        overflow_days: 0,
      }),
      milestones: [burndownMilestone("m1", { status: "active" })],
    });
    const { rerender } = render(
      <BurndownSection project="alpha" state={{ status: "ok", report: shrunkOnTrack }} selected={null} onRetry={vi.fn()} />,
    );
    const group = screen.getByRole("group", { name: "Key figures" });
    expect(within(group).getByText("−10 since start")).not.toHaveClass("text-state-blocked");
    expect(within(group).getByText("1 open milestone")).toBeInTheDocument();
    expect(within(group).getByText("needs 1.8 to end on 18 Dec")).not.toHaveClass("text-state-blocked");
    expect(within(group).getByText("on track")).not.toHaveClass("text-state-blocked");

    const allClosedZeroBurn = burndownReport({
      project: "alpha",
      summary: burndownSummary({
        scope_points: 0,
        scope_at_start: 0,
        burned_points: 0,
        remaining_points: 0,
        burn_rate: null,
        needed_rate: null,
        forecast_finish: null,
        overflow_days: 0,
      }),
      milestones: [burndownMilestone("m1", { status: "closed", projected_burn: null, projected_remaining_at_end: null })],
    });
    rerender(<BurndownSection project="alpha" state={{ status: "ok", report: allClosedZeroBurn }} selected={null} onRetry={vi.fn()} />);
    expect(within(group).getByText("unchanged since start")).toBeInTheDocument();
    expect(within(group).getByText("all milestones closed")).toBeInTheDocument();
    expect(within(group).getByText("needs burned points")).toBeInTheDocument();
    expect(within(group).getAllByText("—")).toHaveLength(3);
  });

  it("REQ-REPORTS-048 Transparency notes: hides notes when zero and shows all three when positive", () => {
    const clean = burndownReport({
      project: "alpha",
      undated_milestones: 0,
      unestimated_epics: 0,
      unassigned_points: 0,
    });
    const { rerender } = render(
      <BurndownSection project="alpha" state={{ status: "ok", report: clean }} selected={null} onRetry={vi.fn()} />,
    );
    expect(screen.queryByText(/without start and end dates/)).toBeNull();
    expect(screen.queryByText(/have no story points/)).toBeNull();
    expect(screen.queryByText(/outside dated milestones/)).toBeNull();

    const withNotes = burndownReport({
      project: "alpha",
      undated_milestones: 1,
      unestimated_epics: 3,
      unassigned_points: 13,
    });
    rerender(<BurndownSection project="alpha" state={{ status: "ok", report: withNotes }} selected={null} onRetry={vi.fn()} />);
    expect(screen.getByText("1 milestones without start and end dates are not included")).toBeInTheDocument();
    expect(screen.getByText("3 open epics have no story points")).toBeInTheDocument();
    expect(screen.getByText("13 points on epics outside dated milestones are not included")).toBeInTheDocument();
  });

  it("REQ-REPORTS-050 handles loading, error with Retry, stale project guard, no milestones, pre-start, and zero scope", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    // Loading
    const { rerender } = render(
      <BurndownSection project="alpha" state={{ status: "loading" }} selected={null} onRetry={onRetry} />,
    );
    expect(screen.getByText("Loading burndown…")).toBeInTheDocument();

    // Error + Retry
    rerender(
      <BurndownSection
        project="alpha"
        state={{ status: "error", message: "Snapshot unreadable" }}
        selected={null}
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText("Snapshot unreadable")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    // Late / stale answer for another project is never displayed
    rerender(
      <BurndownSection
        project="beta"
        state={{ status: "ok", report: burndownReport({ project: "alpha" }) }}
        selected={null}
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText("Loading burndown…")).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Key figures" })).toBeNull();

    // No milestones
    const empty = burndownReport({
      project: "beta",
      project_start: null,
      project_end: null,
      milestones: [],
      series: [],
    });
    rerender(<BurndownSection project="beta" state={{ status: "ok", report: empty }} selected={null} onRetry={onRetry} />);
    expect(screen.getByRole("heading", { name: "beta has no milestones yet" })).toBeInTheDocument();
    expect(screen.getByText("gin milestone create")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Key figures" })).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();

    // Not started yet (series empty, milestones non-empty)
    const preStart = burndownReport({
      project: "alpha",
      today: "2026-12-31",
      project_start: "2027-01-11",
      project_end: "2027-02-05",
      series: [],
      summary: burndownSummary({
        scope_points: 40,
        scope_at_start: 40,
        burned_points: 0,
        remaining_points: 40,
        elapsed_days: 0,
        burn_rate: null,
        forecast_finish: null,
        overflow_days: 0,
      }),
      milestones: [burndownMilestone("m1", { title: "Kickoff", status: "planned", start: "2027-01-11", end: "2027-02-05" })],
    });
    rerender(<BurndownSection project="alpha" state={{ status: "ok", report: preStart }} selected={null} onRetry={onRetry} />);
    expect(screen.getByText("Starts 11 Jan 2027")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Key figures" })).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Overall burndown" })).toBeNull();

    // Zero scope (series non-empty, scope_points 0)
    const zeroScope = burndownReport({
      project: "alpha",
      summary: burndownSummary({
        scope_points: 0,
        scope_at_start: 0,
        burned_points: 0,
        remaining_points: 0,
        burn_rate: 0,
        needed_rate: null,
        forecast_finish: null,
        overflow_days: 0,
      }),
      series: [{ day: "2026-11-02", scope_points: 0, burned_points: 0, remaining_points: 0 }],
    });
    rerender(<BurndownSection project="alpha" state={{ status: "ok", report: zeroScope }} selected={null} onRetry={onRetry} />);
    expect(screen.getByText("No estimated points yet")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Key figures" })).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Overall burndown" })).toBeNull();
  });
});
