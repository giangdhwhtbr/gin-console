import { describe, expect, it } from "vitest";
import { entry, list } from "@/features/milestones/milestoneFixtures";
import { bugsReport } from "./bugs/bugsFixtures";
import { burndownReport, burndownSummary } from "./burndown/burndownFixtures";
import { bugsHeadline, burndownHeadline, figures, headlines, statusHeadline, teamHeadline, velocityHeadline } from "./headlines";
import { periodStatusReport, statusKpis, statusReport } from "./status/statusFixtures";
import { teamReport, teamTotals } from "./team/teamFixtures";
import { report } from "./reportFixtures";

const base = report();

describe("report headlines", () => {
  it("REQ-UI-095 velocity headline", () => {
    expect(velocityHeadline({ value: 1.44, measured_epics: 6, assumed: false })).toEqual({ text: "1.4 days per point", warn: false });
    expect(velocityHeadline({ value: 1, measured_epics: 0, assumed: true })).toEqual({ text: "1.0 days per point assumed", warn: false });
    expect(velocityHeadline(null)).toBeNull();
  });
  it("REQ-UI-095 headlines", () => {
    const r = report({ totals: { closed: 41, rework_rate: 0.09 } });
    expect(headlines(r)).toEqual({
      delivery: { text: "41 beads closed", warn: false },
      rework: { text: "9% rework", warn: false },
    });
    expect(statusHeadline(statusReport(), null)).toEqual({ text: "At risk", warn: true });
    expect(statusHeadline(statusReport(), list([entry("m2", { finish: "2027-02-17" })]))).toEqual({ text: "Late", warn: true });
    const onTrack = statusReport({
      kpis: statusKpis({
        beads: { done: 20, scope: 25, done_week_ago: 10, scope_week_ago: 25 },
        pace: { pace: 2.0, pace_needed: 0.7, pace_week_ago: 2.0 },
        blocked: { count: 0, oldest_days: null },
      }),
    });
    expect(statusHeadline(onTrack, null)).toEqual({ text: "On track", warn: false });
    expect(statusHeadline(statusReport({ milestone: "m1" }), null)).toEqual({ text: "Finished 2 d late", warn: true });
    expect(statusHeadline(periodStatusReport(30), null)).toBeNull();
  });
  it("REQ-UI-095 no rate reads a dash", () => {
    const r = report({ totals: { closed: 0, rework_rate: null } });
    expect(headlines(r).rework.text).toBe("— rework");
  });
  it("REQ-UI-090 delivery figures", () => {
    const r = report({
      delivery: { ...base.delivery, overall: { key: "all", cycle: { n: 2, median: 0.7, p85: 1 }, lead: null } },
    });
    expect(figures("delivery", r)).toEqual([["Beads closed", "4"], ["Median cycle time", "0.7 d"], ["Median lead time", "—"]]);
  });
  it("REQ-UI-095 team headline cases", () => {
    const t = teamReport();
    const team = teamTotals;
    expect(teamHeadline({ ...t, milestone: "m1" }, null)).toEqual({ text: "Finished 2 d late", warn: true });
    const onTime = { ...t, milestones: t.milestones.map((m) => (m.id === "m1" ? { ...m, closed_on: "2026-10-30" } : m)), milestone: "m1" };
    expect(teamHeadline(onTime, null)).toEqual({ text: "Finished on time", warn: false });
    expect(teamHeadline({ ...t, milestone: "m3" }, null)).toEqual({ text: "Starts 30 Nov", warn: false });
    expect(teamHeadline({ ...t, team: { ...team, closed: 27, scope: 64, pace: 3.6, pace_needed: 3.4 } }, null)).toEqual({ text: "27 of 64 done, on pace", warn: false });
    expect(teamHeadline({ ...t, team: { ...team, closed: 27, scope: 64, pace: 3.4, pace_needed: 3.6 } }, null)).toEqual({ text: "27 of 64 done, behind pace", warn: true });
    expect(teamHeadline({ ...t, milestones: [], milestone: null, team: null }, null)).toEqual({ text: "No milestones", warn: false });
    expect(figures("team", base)).toEqual([]);
    expect(figures("rework", base)).toEqual([]);
    expect(figures("status", base)).toEqual([]);
  });
  it("REQ-UI-095 period headlines: Team counts the members without Unassigned", () => {
    const t = teamReport({ milestone: null, period_days: 30 });
    const bao = { ...t.members[0], member: "bao" };
    expect(teamHeadline({ ...t, members: [t.members[0], bao, t.members[1]] }, null)).toEqual({ text: "2 members", warn: false });
    expect(teamHeadline(t, null)).toEqual({ text: "1 member", warn: false });
  });
  // REQ-MILESTONE-UI-023: late is by the end and the forecast, and behind pace never says late
  it("REQ-UI-095 late milestone headline: by the forecast, or by today after the end", () => {
    const t = teamReport();
    const team = { ...teamTotals, closed: 27, scope: 64, pace: 3.6, pace_needed: 3.4 };
    expect(teamHeadline({ ...t, team }, "2027-02-16")).toEqual({ text: "27 of 64 done, late", warn: true });
    expect(teamHeadline({ ...t, team }, "2026-11-27")).toEqual({ text: "27 of 64 done, on pace", warn: false });
    expect(teamHeadline({ ...t, team }, null)).toEqual({ text: "27 of 64 done, on pace", warn: false });
    const past = { ...t, today: "2026-11-30", team: { ...team, pace: 3.4, pace_needed: 3.6 } };
    expect(teamHeadline(past, null)).toEqual({ text: "27 of 64 done, late", warn: true });
  });
  it("REQ-MILESTONE-UI-023 a milestone closed on the weekend after its end is finished on time", () => {
    const t = teamReport();
    const weekend = { ...t, milestones: t.milestones.map((m) => (m.id === "m1" ? { ...m, end: "2026-10-30", closed_on: "2026-10-31" } : m)), milestone: "m1" };
    expect(teamHeadline(weekend, null)).toEqual({ text: "Finished on time", warn: false });
  });
});

describe("bugsHeadline", () => {
  const withOpen = (open_now: number) => bugsReport({ figures: { ...bugsReport().figures, open_now } });
  it.each([
    [0, "No open bugs"],
    [1, "1 open bug"],
    [25, "25 open bugs"],
  ])("REQ-UI-095 bugs headline for %i open bugs", (n, text) => {
    expect(bugsHeadline(withOpen(n))).toEqual({ text, warn: false });
  });
});

describe("burndownHeadline", () => {
  it("REQ-UI-095 remaining points without warning when on track", () => {
    const r = burndownReport({
      today: "2026-11-13",
      project_end: "2026-12-18",
      summary: burndownSummary({ scope_points: 200, burned_points: 70, remaining_points: 130, overflow_days: 0 }),
    });
    expect(burndownHeadline(r)).toEqual({ text: "130 of 200 pts left", warn: false });
  });

  it("REQ-UI-095 fractional points format with one decimal", () => {
    const r = burndownReport({
      today: "2026-11-13",
      project_end: "2026-12-18",
      summary: burndownSummary({ scope_points: 40.5, burned_points: 28, remaining_points: 12.5, overflow_days: 0 }),
    });
    expect(burndownHeadline(r)).toEqual({ text: "12.5 of 40.5 pts left", warn: false });
  });

  it("REQ-UI-095 late warning when overflow_days is above 0", () => {
    const r = burndownReport({
      today: "2026-11-13",
      project_end: "2026-12-18",
      summary: burndownSummary({ scope_points: 200, burned_points: 70, remaining_points: 130, overflow_days: 12 }),
    });
    expect(burndownHeadline(r)).toEqual({ text: "130 of 200 pts left", warn: true });
  });

  it("REQ-UI-095 past-end warning when today is after project_end and points remain", () => {
    const r = burndownReport({
      today: "2026-12-21",
      project_end: "2026-12-18",
      summary: burndownSummary({ scope_points: 200, burned_points: 150, remaining_points: 50, overflow_days: 0 }),
    });
    expect(burndownHeadline(r)).toEqual({ text: "50 of 200 pts left", warn: true });
  });

  it("REQ-UI-095 all burned headline without warning when remaining_points is 0", () => {
    const r = burndownReport({
      today: "2026-12-21",
      project_end: "2026-12-18",
      summary: burndownSummary({ scope_points: 200, burned_points: 200, remaining_points: 0, overflow_days: 0 }),
    });
    expect(burndownHeadline(r)).toEqual({ text: "All 200 pts burned", warn: false });
  });

  it("REQ-UI-095 returns null when milestones are empty or scope_points is 0", () => {
    expect(burndownHeadline(burndownReport({ milestones: [] }))).toBeNull();
    expect(
      burndownHeadline(
        burndownReport({ summary: burndownSummary({ scope_points: 0, burned_points: 0, remaining_points: 0, overflow_days: 0 }) }),
      ),
    ).toBeNull();
  });
});
