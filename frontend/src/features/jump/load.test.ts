import { afterEach, describe, expect, it, vi } from "vitest";
import { bead, json } from "@/features/beads/beadFixtures";
import {
  loadExistingProjects,
  loadProjectProgressive,
  loadProjectsBatch,
  mapBeads,
  mapCases,
  mapChanges,
  mapMockups,
  mapRequirements,
} from "./load";
import type { SearchItem, SourceSlot } from "./types";

afterEach(() => vi.unstubAllGlobals());

const projectsPayload = [
  { name: "alpha", path: "/a", exists: true, beads: null },
  { name: "beta", path: "/b", exists: true, beads: null },
  { name: "gone", path: "/g", exists: false, beads: null },
];

const reqPayload = {
  layout: "sdd",
  requirements: [
    {
      id: "REQ-UI-154",
      title: "Global search",
      capability: "ui",
      state: "living" as const,
      status: "covered" as const,
      reasons: [],
      signoff: { state: "current" as const, actor: null, at: null, change: null, evidence: null, source: null },
      changes: [],
      beads: [],
      cases: [],
      tests: [],
    },
  ],
  warnings: [],
  skipped: [],
};

const changesPayload = {
  changes: [
    {
      folder: "2026-12-29-search",
      change: "global-search",
      title: "Global search bar",
      epic: "gc-1",
      archived: null,
      signoff: null,
      added: 1,
      modified: 0,
      removed: 0,
    },
  ],
  error: null,
  cause: null,
};

const mockupsPayload = {
  mockups: [
    {
      capability: "search",
      date: "2026-12-29",
      confirmed: "2026-12-29",
      confirmed_by: "alice",
      description: "Top search bar mockup",
      html: ["index.html"],
      images: [],
      requirements: ["REQ-UI-154"],
      grant: null,
    },
  ],
};

const casesPayload = {
  cases: [
    {
      id: "tc-search-1",
      title: "Search opens with Ctrl+K",
      capability: "ui",
      type: "e2e",
      priority: "P1",
      result: "passed",
      effective_result: "passed",
      reqs: ["REQ-UI-154"],
      bug: null,
      file: "tests/tc-search-1.e2e.md",
    },
  ],
  counts: { by_capability: [], by_type: [] },
};

describe("entity mappers", () => {
  it("maps beads, bugs, milestones, excludes merge gates, and routes milestones to /milestones/...", () => {
    const mapped = mapBeads("my app", [
      bead("b-1", { title: "Epic work", issue_type: "epic", assignee: "alice", labels: ["ux"] }),
      bead("b-2", { title: "Crash bug", issue_type: "bug", status: "in_progress" }),
      bead("m-1", { title: "M1 Launch", issue_type: "milestone", status: "open" }),
      bead("g-1", { title: "Gate", waits_for: { plan: "p", number: 1, track_id: null, lane: null } }),
    ]);
    expect(mapped.map((m) => [m.id, m.kind, m.href])).toEqual([
      ["b-1", "bead", "/beads/my%20app/b-1"],
      ["b-2", "bug", "/beads/my%20app/b-2"],
      ["m-1", "milestone", "/milestones/my%20app/m-1"],
    ]);
    expect(mapped[0].extraLower).toContain("alice");
    expect(mapped[0].extraLower).toContain("ux");
  });

  it("maps requirements, changes, mockups, and test cases to their exact deep-link URLs", () => {
    expect(mapRequirements("alpha", "legacy", reqPayload.requirements)).toEqual([]);
    const reqs = mapRequirements("alpha", "sdd", reqPayload.requirements);
    expect(reqs[0].href).toBe("/requirements/matrix?project=alpha&req=REQ-UI-154");
    expect(reqs[0].kind).toBe("req");

    const changes = mapChanges("alpha", changesPayload.changes);
    expect(changes[0].href).toBe("/requirements/changes/2026-12-29-search?project=alpha");
    expect(changes[0].kind).toBe("change");

    const mockups = mapMockups("alpha", mockupsPayload.mockups);
    expect(mockups[0].href).toBe("/requirements/mockups?project=alpha&mockup=search%2F2026-12-29");
    expect(mockups[0].kind).toBe("mockup");

    const cases = mapCases("alpha", casesPayload.cases);
    expect(cases[0].href).toBe("/tests/alpha/tc-search-1");
    expect(cases[0].kind).toBe("test");
    expect(cases[0].extraLower).toContain("req-ui-154");
  });
});

describe("loadExistingProjects", () => {
  it("returns only projects whose directory exists", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(json(projectsPayload))));
    expect(await loadExistingProjects()).toEqual(["alpha", "beta"]);
  });
});

describe("loadProjectProgressive", () => {
  it("emits fast beads/mockups before slow CLI sources resolve and silently degrades missing QA/reqs", async () => {
    let resolveReqs!: (r: Response) => void;
    const reqPromise = new Promise<Response>((resolve) => {
      resolveReqs = resolve;
    });
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url.startsWith("/api/beads")) return Promise.resolve(json([bead("a-1")]));
        if (url.startsWith("/api/requirements/mockups")) return Promise.resolve(json(mockupsPayload));
        if (url.startsWith("/api/requirements/changes")) return Promise.resolve(json({ error: "no gin" }, 502));
        if (url.startsWith("/api/requirements")) return reqPromise;
        if (url.startsWith("/api/qa/cases")) return Promise.resolve(json({ error: "missing", cause: "missing" }, 502));
        return Promise.resolve(json({ error: "unexpected" }, 404));
      }),
    );

    const events: { slot: SourceSlot; count: number; failed: boolean }[] = [];
    const done = loadProjectProgressive("alpha", (slot, items, failed) => {
      events.push({ slot, count: items.length, failed });
    });

    await vi.waitFor(() => {
      expect(events.some((e) => e.slot === "beads")).toBe(true);
      expect(events.some((e) => e.slot === "mockups")).toBe(true);
    });
    expect(events.some((e) => e.slot === "requirements")).toBe(false);

    resolveReqs(json(reqPayload));
    await done;

    expect(events.find((e) => e.slot === "beads")).toEqual({ slot: "beads", count: 1, failed: false });
    expect(events.find((e) => e.slot === "requirements")).toEqual({ slot: "requirements", count: 1, failed: false });
    expect(events.find((e) => e.slot === "changes")).toEqual({ slot: "changes", count: 0, failed: false });
    expect(events.find((e) => e.slot === "cases")).toEqual({ slot: "cases", count: 0, failed: false });
  });

  it("reports failed=true only when beads fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        if (url.startsWith("/api/beads")) return Promise.resolve(json({ error: "boom" }, 500));
        return Promise.resolve(json({ error: "nope" }, 502));
      }),
    );
    const failedSlots: SourceSlot[] = [];
    await loadProjectProgressive("alpha", (slot, _items, failed) => {
      if (failed) failedSlots.push(slot);
    });
    expect(failedSlots).toEqual(["beads"]);
  });
});

describe("loadProjectsBatch", () => {
  it("loads beads across projects with bounded concurrency before secondary sources", async () => {
    type Deferred = { project: string; url: string; resolve: () => void };
    const order: string[] = [];
    const beadsQueue: Deferred[] = [];
    const secondaryQueue: Deferred[] = [];

    let beadsInFlight = 0;
    let peakBeadsInFlight = 0;
    let beadsCompleted = 0;
    let secondaryStartedBeforeAllBeadsDone = false;

    const secondaryInFlightByProject = new Map<string, number>();
    let peakSecondaryProjectsInFlight = 0;

    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        order.push(url);
        const project = new URL(url, "http://localhost").searchParams.get("project") ?? "";

        if (url.startsWith("/api/beads")) {
          beadsInFlight += 1;
          peakBeadsInFlight = Math.max(peakBeadsInFlight, beadsInFlight);
          return new Promise<Response>((resolve) => {
            beadsQueue.push({
              project,
              url,
              resolve: () => {
                beadsInFlight -= 1;
                beadsCompleted += 1;
                resolve(json([bead("x-1")]));
              },
            });
          });
        }

        if (beadsCompleted < 4) secondaryStartedBeforeAllBeadsDone = true;
        secondaryInFlightByProject.set(project, (secondaryInFlightByProject.get(project) ?? 0) + 1);
        peakSecondaryProjectsInFlight = Math.max(peakSecondaryProjectsInFlight, secondaryInFlightByProject.size);

        const body = url.startsWith("/api/requirements/mockups")
          ? { mockups: [] }
          : url.startsWith("/api/requirements/changes")
            ? { changes: [], error: null, cause: null }
            : url.startsWith("/api/requirements")
              ? { layout: "sdd", requirements: [], warnings: [], skipped: [] }
              : { cases: [], counts: { by_capability: [], by_type: [] } };

        return new Promise<Response>((resolve) => {
          secondaryQueue.push({
            project,
            url,
            resolve: () => {
              const remaining = (secondaryInFlightByProject.get(project) ?? 1) - 1;
              if (remaining <= 0) secondaryInFlightByProject.delete(project);
              else secondaryInFlightByProject.set(project, remaining);
              resolve(json(body));
            },
          });
        });
      }),
    );

    const received: { project: string; slot: SourceSlot; items: SearchItem[] }[] = [];
    const done = loadProjectsBatch(
      ["p1", "p2", "p3", "p4"],
      (project, slot, items) => {
        received.push({ project, slot, items });
      },
      2,
    );

    // Phase 1: beads load with peak concurrency 2 and zero secondary calls.
    await vi.waitFor(() => expect(beadsQueue).toHaveLength(2));
    expect(beadsInFlight).toBe(2);
    expect(secondaryQueue).toHaveLength(0);

    beadsQueue.shift()!.resolve();
    await vi.waitFor(() => expect(beadsQueue).toHaveLength(2));
    expect(peakBeadsInFlight).toBeLessThanOrEqual(2);
    expect(secondaryQueue).toHaveLength(0);

    beadsQueue.shift()!.resolve();
    await vi.waitFor(() => expect(beadsQueue).toHaveLength(2));
    expect(peakBeadsInFlight).toBeLessThanOrEqual(2);
    expect(secondaryQueue).toHaveLength(0);

    // Finish remaining phase 1 beads calls.
    beadsQueue.shift()!.resolve();
    beadsQueue.shift()!.resolve();

    // Phase 2: secondary sources start only after all 4 beads calls finish, bounded to 2 projects in flight.
    await vi.waitFor(() => expect(secondaryInFlightByProject.size).toBe(2));
    expect(secondaryQueue).toHaveLength(8);
    expect(peakSecondaryProjectsInFlight).toBeLessThanOrEqual(2);

    // Drain secondary requests project by project across all 4 projects.
    for (let drained = 0; drained < 4; drained++) {
      await vi.waitFor(() => expect(secondaryQueue.length).toBeGreaterThanOrEqual(4));
      const nextProject = secondaryQueue[0].project;
      await vi.waitFor(() => expect(secondaryQueue.filter((d) => d.project === nextProject)).toHaveLength(4));
      for (let i = secondaryQueue.length - 1; i >= 0; i--) {
        if (secondaryQueue[i].project === nextProject) {
          secondaryQueue.splice(i, 1)[0].resolve();
        }
      }
    }

    await done;

    expect(peakBeadsInFlight).toBe(2);
    expect(peakSecondaryProjectsInFlight).toBe(2);
    expect(secondaryStartedBeforeAllBeadsDone).toBe(false);
    expect(order.slice(0, 4).every((u) => u.startsWith("/api/beads"))).toBe(true);
    expect(order.slice(4).every((u) => !u.startsWith("/api/beads"))).toBe(true);
    expect(received.filter((r) => r.slot === "beads").map((r) => r.project).sort()).toEqual(["p1", "p2", "p3", "p4"]);
    expect(received).toHaveLength(20);
  });
});
