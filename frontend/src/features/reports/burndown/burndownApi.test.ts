import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchBurndown, isBurndownReport } from "./burndownApi";
import { burndownMilestone, burndownReport, burndownSummary } from "./burndownFixtures";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const stub = (response: Response) => {
  const mock = vi.fn(() => Promise.resolve(response.clone()));
  vi.stubGlobal("fetch", mock);
  return mock;
};

afterEach(() => vi.unstubAllGlobals());

describe("burndown api", () => {
  it("REQ-REPORTS-045 fetches /api/reports/burndown with project query and parses valid payloads including nulls", async () => {
    const valid = burndownReport({
      project: "beta",
      project_start: null,
      project_end: null,
      summary: burndownSummary({
        scope_points: 0,
        scope_at_start: 0,
        burned_points: 0,
        remaining_points: 0,
        working_days: 0,
        elapsed_days: 0,
        days_left: 0,
        burn_rate: null,
        needed_rate: null,
        forecast_finish: null,
        overflow_days: 0,
      }),
      series: [],
      milestones: [],
    });
    const mock = stub(json(valid));
    const result = await fetchBurndown("beta");
    expect(mock).toHaveBeenLastCalledWith("/api/reports/burndown?project=beta");
    expect(result).toEqual(valid);
    expect(isBurndownReport(valid)).toBe(true);
  });

  it("REQ-REPORTS-045 forwards AbortSignal when provided", async () => {
    const controller = new AbortController();
    const mock = stub(json(burndownReport()));
    await fetchBurndown("alpha", controller.signal);
    expect(mock).toHaveBeenLastCalledWith("/api/reports/burndown?project=alpha", { signal: controller.signal });
  });

  it("REQ-REPORTS-045 throws backend error text on 502 and 404", async () => {
    stub(json({ error: "snapshot unreadable" }, 502));
    await expect(fetchBurndown("alpha")).rejects.toThrow("snapshot unreadable");

    stub(json({ error: "unknown project" }, 404));
    await expect(fetchBurndown("nope")).rejects.toThrow("unknown project");
  });

  it.each([
    ["generated_at"],
    ["project"],
    ["today"],
    ["summary"],
    ["series"],
    ["milestones"],
    ["undated_milestones"],
    ["unestimated_epics"],
    ["unassigned_points"],
  ])("REQ-REPORTS-045 rejects payload missing %s", async (key) => {
    const broken: Record<string, unknown> = { ...burndownReport() };
    delete broken[key];
    expect(isBurndownReport(broken)).toBe(false);
    stub(json(broken));
    await expect(fetchBurndown("alpha")).rejects.toThrow("Could not load the burndown report (unexpected response)");
  });

  it("REQ-REPORTS-045 rejects malformed summary, series, and milestone rows", () => {
    const base = burndownReport();

    const badSummary: unknown = {
      ...base,
      summary: { ...base.summary, scope_points: "200" },
    };
    expect(isBurndownReport(badSummary)).toBe(false);

    const badSeries: unknown = {
      ...base,
      series: [{ day: "2026-11-02", scope_points: 10, burned_points: 2 }],
    };
    expect(isBurndownReport(badSeries)).toBe(false);

    const badMilestoneStatus: unknown = {
      ...base,
      milestones: [{ ...burndownMilestone("m1"), status: "unknown" }],
    };
    expect(isBurndownReport(badMilestoneStatus)).toBe(false);

    const badMilestoneRow: unknown = {
      ...base,
      milestones: [{ id: "m1" }],
    };
    expect(isBurndownReport(badMilestoneRow)).toBe(false);

    expect(isBurndownReport(null)).toBe(false);
    expect(isBurndownReport("not-an-object")).toBe(false);
  });
});
