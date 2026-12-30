import { describe, expect, it } from "vitest";
import { caseFiltersToSearch, filterCases, NO_MILESTONE, parseCaseFilters, type CaseFilters } from "./filters";
import { caseRow } from "./fixtures";

const CASES = [
  caseRow({
    id: "TC-UI-001",
    title: "Login form",
    capability: "ui",
    type: "api",
    effective_result: "outdated",
    milestones: [{ id: "m-1", title: "Release 1" }],
    epics: [{ id: "e-1", title: "Auth epic", status: "open", assignee: "alice" }],
    beads: [{ id: "e-1.1", title: "Login handler", status: "in_progress", issue_type: "task", assignee: "bob" }],
    assignees: ["alice", "bob"],
  }),
  caseRow({
    id: "TC-UI-002",
    title: "Logout",
    capability: "ui",
    type: "e2e",
    effective_result: "passed",
    milestones: [{ id: "m-2", title: "Release 2" }],
    epics: [],
    beads: [{ id: "e-2.1", title: "Session clear", status: "closed", issue_type: "task", assignee: "carol" }],
    assignees: ["carol"],
  }),
  caseRow({ id: "TC-BEADS-001", title: "List beads", capability: "beads", type: "e2e", effective_result: "not run" }),
  caseRow({ id: "TC-UI-003", title: "Odd", capability: "ui", type: "e2e", effective_result: "skipped" }),
];
const none: CaseFilters = { capability: null, type: null, result: null, milestone: null, assignee: null, q: "", tab: "cases", days: 30 };
const ids = (filters: Partial<CaseFilters>) => filterCases(CASES, { ...none, ...filters }).map((row) => row.id);

describe("case filters", () => {
  it("REQ-QA-010 reads capability, type, result, milestone, assignee and q from the URL and ignores an unknown result", () => {
    expect(parseCaseFilters("?project=a&capability=ui&type=e2e&result=not_run&milestone=m-1&assignee=alice&q=log")).toEqual({
      capability: "ui",
      type: "e2e",
      result: "not_run",
      milestone: "m-1",
      assignee: "alice",
      q: "log",
      tab: "cases",
      days: 30,
    });
    expect(parseCaseFilters("?project=a&result=nope")).toEqual(none);
  });

  it("REQ-QA-010 writes only the filters that are set, after the project", () => {
    expect(caseFiltersToSearch("a", { ...none, capability: "ui", result: "outdated", milestone: "m-1", assignee: "alice" })).toBe(
      "?project=a&capability=ui&result=outdated&milestone=m-1&assignee=alice",
    );
    expect(caseFiltersToSearch("a", none)).toBe("?project=a");
  });

  it("REQ-QA-018 reads tab and days, unknown values give Cases and 30, and Cases URLs stay unchanged", () => {
    expect(parseCaseFilters("?project=a&tab=trends&days=7")).toEqual({ ...none, tab: "trends", days: 7 });
    expect(parseCaseFilters("?project=a&tab=x&days=14")).toEqual(none);
    expect(caseFiltersToSearch("a", { ...none, tab: "trends", days: 7, capability: "ui" })).toBe("?project=a&tab=trends&days=7&capability=ui");
    expect(caseFiltersToSearch("a", { ...none, tab: "trends" })).toBe("?project=a&tab=trends");
    expect(caseFiltersToSearch("a", { ...none, days: 90 })).toBe("?project=a&days=90");
  });

  it("REQ-QA-010 filters by capability, type and result, not_run meaning 'not run' and other any unknown value", () => {
    expect(ids({ capability: "ui", result: "outdated" })).toEqual(["TC-UI-001"]);
    expect(ids({ type: "e2e" })).toEqual(["TC-UI-002", "TC-BEADS-001", "TC-UI-003"]);
    expect(ids({ result: "not_run" })).toEqual(["TC-BEADS-001"]);
    expect(ids({ result: "other" })).toEqual(["TC-UI-003"]);
  });

  it("REQ-QA-010 filters by milestone, NO_MILESTONE (__none__), and assignee", () => {
    expect(ids({ milestone: "m-1" })).toEqual(["TC-UI-001"]);
    expect(ids({ milestone: NO_MILESTONE })).toEqual(["TC-BEADS-001", "TC-UI-003"]);
    expect(ids({ assignee: "bob" })).toEqual(["TC-UI-001"]);
    expect(ids({ milestone: "m-1", assignee: "carol" })).toEqual([]);
  });

  it("REQ-QA-010 searches id, title, milestone, epic, bead, and assignee without case", () => {
    expect(ids({ q: "LOG" })).toEqual(["TC-UI-001", "TC-UI-002"]);
    expect(ids({ q: "beads-001" })).toEqual(["TC-BEADS-001"]);
    expect(ids({ q: "release 2" })).toEqual(["TC-UI-002"]);
    expect(ids({ q: "auth epic" })).toEqual(["TC-UI-001"]);
    expect(ids({ q: "e-1.1" })).toEqual(["TC-UI-001"]);
    expect(ids({ q: "CAROL" })).toEqual(["TC-UI-002"]);
  });
});
