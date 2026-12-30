import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearOrigin, getOrigin, originFor, RETURN_KEY, rememberOpen, rememberOrigin, testsOriginLabel, type Origin } from "@/app/origin";

const EMPTY: Origin = { kind: "beads", path: "/beads", search: "", project: null, label: null, milestone: null, open: {} };
const remembered = (search: string, project = "a") => rememberOrigin("beads", "/beads", search, project);

beforeEach(() => {
  window.sessionStorage.clear();
  clearOrigin();
});
afterEach(() => vi.restoreAllMocks());

describe("origin", () => {
  it("REQ-UI-073 remembers the search", () => {
    remembered("?project=a&view=board&status=open");
    expect(getOrigin().search).toBe("?project=a&view=board&status=open");
  });

  it("REQ-UI-074 remembers the open branches per project and keeps the search", () => {
    remembered("?project=a");
    rememberOpen("a", ["e-1"]);
    rememberOpen("b", ["x-1", "x-2"]);
    expect(getOrigin()).toEqual({ ...EMPTY, search: "?project=a", project: "a", open: { a: ["e-1"], b: ["x-1", "x-2"] } });
  });

  it("REQ-UI-073 a fresh module reads what the tab stored", async () => {
    remembered("?project=a&view=focus");
    vi.resetModules();
    const fresh = await import("@/app/origin");
    expect(fresh.getOrigin().search).toBe("?project=a&view=focus");
  });

  it("REQ-UI-073 keeps the value for the visit when storage refuses to write", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    remembered("?project=a&view=board");
    expect(getOrigin().search).toBe("?project=a&view=board");
  });

  it("REQ-UI-073 reads as empty when storage refuses to read", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    expect(getOrigin()).toEqual(EMPTY);
  });

  it("REQ-UI-073 stored data without a path reads as /beads", () => {
    window.sessionStorage.setItem(RETURN_KEY, JSON.stringify({ search: "?project=a", open: {} }));
    expect(getOrigin()).toEqual({ ...EMPTY, search: "?project=a", project: "a" });
  });

  it("REQ-UI-073 an old value without a kind reads as a Beads place of the project in its query", () => {
    window.sessionStorage.setItem(RETURN_KEY, JSON.stringify({ path: "/beads", search: "?project=b&view=board", open: { b: ["x-1"] } }));
    expect(getOrigin()).toEqual({ kind: "beads", path: "/beads", search: "?project=b&view=board", project: "b", label: null, milestone: null, open: { b: ["x-1"] } });
  });

  it("REQ-UI-073 a stored value with a kind keeps its project and label", () => {
    window.sessionStorage.setItem(
      RETURN_KEY,
      JSON.stringify({ kind: "milestone", path: "/milestones/a/m2", search: "?tab=beads", project: "a", label: "Checkout v2", open: {} }),
    );
    expect(getOrigin()).toEqual({ kind: "milestone", path: "/milestones/a/m2", search: "?tab=beads", project: "a", label: "Checkout v2", milestone: null, open: {} });
  });

  it("REQ-UI-073 the pages replace each other as the place", () => {
    rememberOrigin("milestone", "/milestones/a/m2", "?tab=beads&view=board", "a", "Checkout v2");
    expect(getOrigin()).toMatchObject({ kind: "milestone", path: "/milestones/a/m2", project: "a", label: "Checkout v2" });
    remembered("?project=a&view=list");
    expect(getOrigin()).toMatchObject({ kind: "beads", path: "/beads", search: "?project=a&view=list", label: null });
    rememberOrigin("my-tasks", "/my-tasks", "?project=a", "a");
    expect(getOrigin()).toMatchObject({ kind: "my-tasks", path: "/my-tasks", search: "?project=a", project: "a" });
  });

  it("REQ-UI-073 clearOrigin forgets the place and the branches", () => {
    remembered("?project=a");
    rememberOpen("a", ["e-1"]);
    clearOrigin();
    expect(getOrigin()).toEqual(EMPTY);
    expect(window.sessionStorage.getItem(RETURN_KEY)).toBeNull();
  });

  it("REQ-UI-073 ignores damaged text in storage", () => {
    window.sessionStorage.setItem(RETURN_KEY, "{not json");
    expect(getOrigin()).toEqual(EMPTY);
    window.sessionStorage.setItem(RETURN_KEY, JSON.stringify({ search: 3, open: {} }));
    expect(getOrigin()).toEqual(EMPTY);
    window.sessionStorage.setItem(RETURN_KEY, JSON.stringify({ search: "", open: { a: [1] } }));
    expect(getOrigin()).toEqual(EMPTY);
    window.sessionStorage.setItem(RETURN_KEY, JSON.stringify({ search: "", open: [["a"]] }));
    expect(getOrigin()).toEqual(EMPTY);
  });

  it("REQ-UI-073 a stored path that is not a path of this app reads as empty", () => {
    for (const path of ["https://evil.example/x", "//evil.example/x", "beads", "javascript:alert(1)"]) {
      window.sessionStorage.setItem(RETURN_KEY, JSON.stringify({ kind: "my-tasks", path, search: "", project: null, open: {} }));
      expect(getOrigin()).toEqual(EMPTY);
    }
  });

  it("REQ-UI-073 a place stored with the retired projects kind reads as a Beads place", () => {
    window.sessionStorage.setItem(RETURN_KEY, JSON.stringify({ kind: "projects", path: "/", search: "", project: null, open: {} }));
    expect(getOrigin().kind).toBe("beads");
  });

  it("REQ-UI-073 a report section is a Reports place with its path", () => {
    rememberOrigin("reports", "/reports/rework", "?project=a&days=7", "a");
    expect(getOrigin()).toMatchObject({ kind: "reports", path: "/reports/rework", search: "?project=a&days=7", project: "a" });
  });

  describe("originFor", () => {
    const at = (kind: Origin["kind"], project: string | null): Origin => ({ ...EMPTY, kind, project });

    it("REQ-UI-073 a place of the bead's project is used", () => {
      for (const kind of ["beads", "milestone", "my-tasks", "requirements", "tests", "reports"] as const) expect(originFor("a", at(kind, "a"))).not.toBeNull();
    });

    it("REQ-UI-073 a place of another project is not used", () => {
      for (const kind of ["beads", "milestone", "my-tasks", "requirements", "tests", "reports"] as const) expect(originFor("b", at(kind, "a"))).toBeNull();
    });

    it("REQ-UI-073 nothing remembered, or a place stored with no project, is not used", () => {
      expect(originFor("a", EMPTY)).toBeNull();
      for (const kind of ["beads", "milestone", "my-tasks", "requirements", "tests", "reports"] as const) expect(originFor("a", at(kind, null))).toBeNull();
    });
  });

  it("REQ-UI-072 a Beads place keeps the milestone its page had in effect; another place has none", () => {
    rememberOrigin("beads", "/beads", "?project=a&milestone=all", "a", null, { inEffect: "all", byDefault: "m2" });
    expect(getOrigin().milestone).toEqual({ inEffect: "all", byDefault: "m2" });
    rememberOrigin("my-tasks", "/my-tasks", "?project=a", "a");
    expect(getOrigin().milestone).toBeNull();
  });

  it("REQ-UI-072 a damaged stored milestone reads as none", () => {
    window.sessionStorage.setItem(RETURN_KEY, JSON.stringify({ kind: "beads", path: "/beads", search: "?project=a", project: "a", label: null, milestone: { inEffect: 3 }, open: {} }));
    expect(getOrigin().milestone).toBeNull();
  });

  it("REQ-UI-073 the Overview is remembered with no project and parses after a reload", async () => {
    rememberOrigin("overview", "/", "", null);
    vi.resetModules();
    const fresh = await import("@/app/origin");
    expect(fresh.getOrigin()).toEqual({ ...EMPTY, kind: "overview", path: "/", search: "", project: null });
  });

  it("REQ-UI-072 REQ-UI-073 an Overview origin fits a bead of any project, a Beads origin only its own", () => {
    const overview = { ...EMPTY, kind: "overview" as const, path: "/" };
    expect(originFor("b", overview)).toBe(overview);
    expect(originFor("b", { ...EMPTY, project: "a" })).toBeNull();
    expect(originFor("a", { ...EMPTY, project: "a" })?.project).toBe("a");
  });

  it("REQ-UI-073 remembers and restores a tests origin with filters", async () => {
    rememberOrigin("tests", "/tests", "?project=a&milestone=m-1&result=failed", "a");
    expect(getOrigin()).toMatchObject({ kind: "tests", path: "/tests", search: "?project=a&milestone=m-1&result=failed", project: "a" });
    vi.resetModules();
    const fresh = await import("@/app/origin");
    expect(fresh.getOrigin()).toEqual({ ...EMPTY, kind: "tests", path: "/tests", search: "?project=a&milestone=m-1&result=failed", project: "a" });
  });

  describe("testsOriginLabel", () => {
    it("REQ-UI-072 formats plain, 1 filter, and multiple filters for Cases tab", () => {
      expect(testsOriginLabel("")).toBe("Tests");
      expect(testsOriginLabel("?project=a")).toBe("Tests");
      expect(testsOriginLabel("?project=a&q=%20%20")).toBe("Tests");
      expect(testsOriginLabel("?project=a&result=failed")).toBe("Tests, 1 filter");
      expect(testsOriginLabel("?project=a&milestone=m-1&result=failed")).toBe("Tests, 2 filters");
      expect(testsOriginLabel("?project=a&capability=ui&type=e2e&result=failed&milestone=m-1&assignee=alice&q=login")).toBe("Tests, 6 filters");
    });

    it("REQ-UI-072 formats Trends tab plain and with capability or milestone filters", () => {
      expect(testsOriginLabel("?project=a&tab=trends")).toBe("Tests › Trends");
      expect(testsOriginLabel("?project=a&tab=trends&days=7")).toBe("Tests › Trends");
      expect(testsOriginLabel("?project=a&tab=trends&capability=ui")).toBe("Tests › Trends, 1 filter");
      expect(testsOriginLabel("?project=a&tab=trends&capability=ui&milestone=m-1")).toBe("Tests › Trends, 2 filters");
      expect(testsOriginLabel("?project=a&tab=trends&result=failed&q=login&milestone=m-1")).toBe("Tests › Trends, 1 filter");
    });
  });
});
