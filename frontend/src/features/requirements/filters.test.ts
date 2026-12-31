import { describe, expect, it } from "vitest";
import {
  matching,
  matchingChanges,
  NO_MILESTONE,
  parseChangeFilters,
  parseFilters,
  withChangeFilters,
  withFilters,
} from "./filters";
import { changeRow, requirement, signoff } from "./fixtures";

const rows = [
  requirement({
    id: "REQ-UI-001",
    title: "Matrix Shown",
    capability: "ui",
    status: "untested",
    milestones: [{ id: "m-1", title: "Release 1" }],
    assignees: ["alice"],
  }),
  requirement({
    id: "REQ-UI-002",
    title: "Other",
    capability: "ui",
    status: "covered",
    signoff: signoff({ state: "current" }),
    milestones: [{ id: "m-2", title: "Launch" }],
    assignees: ["bob"],
  }),
  requirement({
    id: "REQ-AUTH-001",
    title: "Login",
    capability: "auth",
    status: "untested",
    milestones: [],
    assignees: [],
  }),
  requirement({ id: "REQ-AUTH-002", title: "Gone", capability: "auth", status: null, state: "removed" }),
];

describe("filters", () => {
  it("REQ-REQUIREMENTS-014 ignores unknown values", () => {
    expect(parseFilters("?status=bogus&signoff=nope&removed=2")).toEqual({
      status: null,
      capability: null,
      signoff: null,
      milestone: null,
      assignee: null,
      q: "",
      removed: false,
    });
  });

  it("REQ-REQUIREMENTS-014 round-trips and keeps project and req", () => {
    const filters = {
      status: "untested",
      capability: "ui",
      signoff: "current",
      milestone: "m-1",
      assignee: "alice",
      q: "x y",
      removed: true,
    } as const;
    const search = withFilters("?project=a&req=REQ-UI-001", filters);
    expect(parseFilters(search)).toEqual(filters);
    expect(new URLSearchParams(search).get("project")).toBe("a");
    expect(new URLSearchParams(search).get("req")).toBe("REQ-UI-001");
    expect(
      withFilters(search, {
        status: null,
        capability: null,
        signoff: null,
        milestone: null,
        assignee: null,
        q: "",
        removed: false,
      }),
    ).toBe("?project=a&req=REQ-UI-001");
  });

  it("REQ-REQUIREMENTS-014 lists only untested requirements of ui for a shared link", () => {
    const found = matching(rows, parseFilters("?project=a&status=untested&capability=ui&milestone=m-1&assignee=alice"));
    expect(found.map((r) => r.id)).toEqual(["REQ-UI-001"]);
  });

  it("REQ-REQUIREMENTS-014 filters by NO_MILESTONE and assignee", () => {
    expect(matching(rows, parseFilters(`?milestone=${NO_MILESTONE}`)).map((r) => r.id)).toEqual(["REQ-AUTH-001"]);
    expect(matching(rows, parseFilters("?assignee=bob")).map((r) => r.id)).toEqual(["REQ-UI-002"]);
  });

  it("REQ-REQUIREMENTS-014 matches q across id, title, milestone, and assignee ignoring case", () => {
    expect(matching(rows, parseFilters("?q=matrix")).map((r) => r.id)).toEqual(["REQ-UI-001"]);
    expect(matching(rows, parseFilters("?q=req-auth")).map((r) => r.id)).toEqual(["REQ-AUTH-001"]);
    expect(matching(rows, parseFilters("?q=release")).map((r) => r.id)).toEqual(["REQ-UI-001"]);
    expect(matching(rows, parseFilters("?q=m-2")).map((r) => r.id)).toEqual(["REQ-UI-002"]);
    expect(matching(rows, parseFilters("?q=ALICE")).map((r) => r.id)).toEqual(["REQ-UI-001"]);
    expect(matching(rows, parseFilters("?signoff=current&status=untested"))).toEqual([]);
  });

  it("REQ-REQUIREMENTS-014 hides removed rows unless asked", () => {
    expect(matching(rows, parseFilters("")).map((r) => r.id)).not.toContain("REQ-AUTH-002");
    expect(matching(rows, parseFilters("?removed=1")).map((r) => r.id)).toContain("REQ-AUTH-002");
  });

  it("REQ-REQUIREMENTS-014 ignores a capability no row has", () => {
    expect(matching(rows, parseFilters("?capability=zzz"))).toHaveLength(3);
  });
});

describe("change filters", () => {
  const changeRows = [
    changeRow({
      folder: "e1-checkout",
      title: "Checkout flow",
      epic: "e-1",
      milestone: { id: "m-1", title: "Release 1" },
      assignee: "alice",
      signoff: signoff({ state: "current" }),
    }),
    changeRow({
      folder: "2026-01-01-billing",
      title: "Billing export",
      epic: "e-2",
      archived: "2026-01-01",
      milestone: null,
      assignee: "bob",
      signoff: signoff({ state: "waived" }),
    }),
    changeRow({
      folder: "orphan-notes",
      title: "Notes",
      epic: null,
      milestone: null,
      assignee: null,
      signoff: null,
    }),
  ];

  it("REQ-REQUIREMENTS-016 parses and round-trips change filters while keeping project", () => {
    expect(parseChangeFilters("?signoff=bogus")).toEqual({ milestone: null, assignee: null, signoff: null, q: "" });
    const filters = { milestone: "m-1", assignee: "alice", signoff: "current", q: "check" } as const;
    const search = withChangeFilters("?project=a", filters);
    expect(parseChangeFilters(search)).toEqual(filters);
    expect(new URLSearchParams(search).get("project")).toBe("a");
    expect(withChangeFilters(search, { milestone: null, assignee: null, signoff: null, q: "" })).toBe("?project=a");
  });

  it("REQ-REQUIREMENTS-016 filters changes by milestone, NO_MILESTONE, assignee, signoff, and q", () => {
    expect(matchingChanges(changeRows, parseChangeFilters("?milestone=m-1")).map((c) => c.folder)).toEqual(["e1-checkout"]);
    expect(matchingChanges(changeRows, parseChangeFilters(`?milestone=${NO_MILESTONE}`)).map((c) => c.folder)).toEqual([
      "2026-01-01-billing",
      "orphan-notes",
    ]);
    expect(matchingChanges(changeRows, parseChangeFilters("?assignee=bob")).map((c) => c.folder)).toEqual(["2026-01-01-billing"]);
    expect(matchingChanges(changeRows, parseChangeFilters("?signoff=waived")).map((c) => c.folder)).toEqual(["2026-01-01-billing"]);
    expect(matchingChanges(changeRows, parseChangeFilters("?q=RELEASE")).map((c) => c.folder)).toEqual(["e1-checkout"]);
    expect(matchingChanges(changeRows, parseChangeFilters("?q=e-2")).map((c) => c.folder)).toEqual(["2026-01-01-billing"]);
    expect(matchingChanges(changeRows, parseChangeFilters("?q=orphan")).map((c) => c.folder)).toEqual(["orphan-notes"]);
    expect(matchingChanges(changeRows, parseChangeFilters("?q=ALICE")).map((c) => c.folder)).toEqual(["e1-checkout"]);
  });
});
