import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchChange, fetchChanges, fetchMockups, fetchRequirements, fetchScenarios, RequirementsFailure } from "./api";
import { changeList, changeRow, jsonResponse, listOf, requirement } from "./fixtures";

afterEach(() => vi.unstubAllGlobals());
const stub = (response: Response) => vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(response)));

const folder = { folder: "f", change: "c", title: "T", epic: null, archived: null, milestone: null, assignee: null };
const cases: [string, () => Promise<unknown>, unknown][] = [
  ["requirements", () => fetchRequirements("a"), listOf(requirement())],
  ["scenarios", () => fetchScenarios("a", "R"), { id: "R", title: "t", source: null, scenarios: [{ title: "s", given: [], when: [], then: [] }] }],
  ["changes", () => fetchChanges("a"), changeList([changeRow({ ...folder, signoff: null, added: 1, modified: null, removed: 0 })])],
  ["change", () => fetchChange("a", "f"), { ...folder, files: { "proposal.md": "x" } }],
  ["mockups", () => fetchMockups("a"), { mockups: [] }],
];

describe("requirements api", () => {
  it.each(cases)("REQ-REQUIREMENTS-019 %s returns a valid body", async (_name, call, body) => {
    stub(jsonResponse(body));
    await expect(call()).resolves.toEqual(body);
  });
  it.each(cases)("REQ-REQUIREMENTS-019 %s rejects a malformed body", async (_name, call) => {
    stub(jsonResponse({ nope: 1 }));
    await expect(call()).rejects.toThrow("unexpected response");
  });
  it("REQ-REQUIREMENTS-019 a 502 carries the error text and cause", async () => {
    stub(jsonResponse({ error: "gin is too old", cause: "outdated" }, 502));
    const failure = await fetchRequirements("a").catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(RequirementsFailure);
    expect(failure).toMatchObject({ message: "gin is too old", kind: "outdated", status: 502 });
  });

  it("REQ-REQUIREMENTS-001 REQ-REQUIREMENTS-020 parses enriched requirements list with milestones, assignees, bead assignee, and snapshot_unavailable", async () => {
    const body = {
      ...listOf(
        requirement({
          beads: [{ id: "e-1.1", title: "Task", status: "in_progress", assignee: "bob" }],
          milestones: [{ id: "m-1", title: "Release 1" }],
          assignees: ["alice", "bob"],
        }),
      ),
      snapshot_unavailable: true,
    };
    stub(jsonResponse(body));
    await expect(fetchRequirements("a")).resolves.toEqual(body);
  });

  it("REQ-REQUIREMENTS-007 REQ-REQUIREMENTS-008 REQ-REQUIREMENTS-020 parses enriched change list and content", async () => {
    const enrichedRow = changeRow({ milestone: { id: "m-1", title: "Release 1" }, assignee: "alice" });
    const listBody = changeList([enrichedRow], { snapshot_unavailable: true });
    stub(jsonResponse(listBody));
    await expect(fetchChanges("a")).resolves.toEqual(listBody);

    const contentBody = {
      folder: "e1-login",
      change: "e1",
      title: "Login",
      epic: "e1",
      archived: null,
      milestone: { id: "m-1", title: "Release 1" },
      assignee: "alice",
      files: { "01-proposal.md": "# Login" },
    };
    stub(jsonResponse(contentBody));
    await expect(fetchChange("a", "e1-login")).resolves.toEqual(contentBody);
  });

  it("REQ-REQUIREMENTS-020 normalizes omitted additive fields to empty/null/false defaults", async () => {
    stub(
      jsonResponse({
        layout: "sdd",
        requirements: [
          {
            id: "REQ-UI-001",
            title: "Legacy payload",
            capability: "ui",
            state: "living",
            status: "covered",
            reasons: [],
            signoff: { state: "none", actor: null, at: null, change: null, evidence: null, source: null },
            changes: [],
            beads: [{ id: "b-1", title: "Work", status: "open" }],
            cases: [],
            tests: [],
          },
        ],
        warnings: [],
        skipped: [],
      }),
    );
    const reqs = await fetchRequirements("a");
    expect(reqs.snapshot_unavailable).toBe(false);
    expect(reqs.requirements[0].milestones).toEqual([]);
    expect(reqs.requirements[0].assignees).toEqual([]);
    expect(reqs.requirements[0].beads?.[0].assignee).toBeNull();

    stub(
      jsonResponse({
        changes: [
          { folder: "f", change: "c", title: "T", epic: null, archived: null, signoff: null, added: 1, modified: 0, removed: 0 },
        ],
        error: null,
        cause: null,
      }),
    );
    const changes = await fetchChanges("a");
    expect(changes.snapshot_unavailable).toBe(false);
    expect(changes.changes[0].milestone).toBeNull();
    expect(changes.changes[0].assignee).toBeNull();

    stub(jsonResponse({ folder: "f", change: "c", title: "T", epic: null, archived: null, files: { proposal: "x" } }));
    const content = await fetchChange("a", "f");
    expect(content.milestone).toBeNull();
    expect(content.assignee).toBeNull();
  });

  it("REQ-REQUIREMENTS-020 rejects malformed additive fields", async () => {
    stub(jsonResponse({ ...listOf(requirement()), snapshot_unavailable: "yes" }));
    await expect(fetchRequirements("a")).rejects.toThrow("unexpected response");

    stub(jsonResponse(changeList([changeRow({ milestone: { id: "m-1", title: "M1" } })], { snapshot_unavailable: false })));
    await expect(fetchChanges("a")).resolves.toBeDefined();

    stub(jsonResponse({ folder: "f", change: "c", title: "T", epic: null, archived: null, milestone: { id: 123 }, files: {} }));
    await expect(fetchChange("a", "f")).rejects.toThrow("unexpected response");
  });
});
