import { describe, expect, it } from "vitest";
import { matchesChip, RESULT_LIMIT, searchItems } from "./search";
import type { SearchItem, SearchKind } from "./types";
import { openJumpPalette, subscribeJumpOpen } from "./trigger";

function item(
  id: string,
  overrides: Partial<Omit<SearchItem, "idLower" | "titleLower" | "extraLower">> & { extra?: string } = {},
): SearchItem {
  const kind: SearchKind = overrides.kind ?? "bead";
  const project = overrides.project ?? "alpha";
  const title = overrides.title ?? `Title for ${id}`;
  const extra = overrides.extra ?? "";
  return {
    key: overrides.key ?? `${project}:${kind}:${id}`,
    kind,
    project,
    id,
    title,
    subtitle: overrides.subtitle ?? null,
    kindLabel: overrides.kindLabel ?? kind,
    statusLabel: overrides.statusLabel ?? null,
    bead: overrides.bead,
    closed: overrides.closed ?? false,
    href: overrides.href ?? `/beads/${project}/${id}`,
    idLower: id.toLowerCase(),
    titleLower: title.toLowerCase(),
    extraLower: extra.toLowerCase(),
  };
}

describe("matchesChip", () => {
  it("includes bugs under all, beads, and bugs chips, and keeps milestones separate from beads", () => {
    const bug = item("b-1", { kind: "bug" });
    const bead = item("b-2", { kind: "bead" });
    const ms = item("m-1", { kind: "milestone" });
    expect(matchesChip(bug, "all")).toBe(true);
    expect(matchesChip(bug, "beads")).toBe(true);
    expect(matchesChip(bug, "bugs")).toBe(true);
    expect(matchesChip(bead, "beads")).toBe(true);
    expect(matchesChip(bead, "bugs")).toBe(false);
    expect(matchesChip(ms, "beads")).toBe(false);
    expect(matchesChip(ms, "milestones")).toBe(true);
  });
});

describe("searchItems", () => {
  it("returns empty results for blank query on All chip, with total counts populated", () => {
    const items = [
      item("b-1", { kind: "bead" }),
      item("b-2", { kind: "bug" }),
      item("m-1", { kind: "milestone" }),
    ];
    const out = searchItems(items, "   ", "all", "alpha");
    expect(out.results).toEqual([]);
    expect(out.counts.all).toBe(3);
    expect(out.counts.beads).toBe(2);
    expect(out.counts.bugs).toBe(1);
    expect(out.counts.milestones).toBe(1);
  });

  it("browses up to RESULT_LIMIT items when query is blank and a specific chip is active", () => {
    const items = [
      item("m-2", { kind: "milestone", closed: true }),
      item("m-10", { kind: "milestone", project: "beta" }),
      item("m-1", { kind: "milestone", project: "alpha" }),
      item("b-1", { kind: "bead" }),
    ];
    const out = searchItems(items, "", "milestones", "alpha");
    expect(out.results.map((r) => r.id)).toEqual(["m-1", "m-10", "m-2"]);
  });

  it("matches multi-token queries across id, title, and extra fields case-insensitively", () => {
    const items = [
      item("REQ-UI-154", { kind: "req", title: "Jump palette", extra: "ui navigation" }),
      item("b-7", { kind: "bug", title: "Login crash", extra: "alice auth bug" }),
      item("b-8", { kind: "bead", title: "Login copy", extra: "bob auth" }),
    ];
    expect(searchItems(items, "login alice", "all", "alpha").results.map((r) => r.id)).toEqual(["b-7"]);
    expect(searchItems(items, "req-ui-154 navigation", "all", "alpha").results.map((r) => r.id)).toEqual(["REQ-UI-154"]);
  });

  it("ranks exact id > id prefix > open before closed > primary match > current project > natural id", () => {
    const items = [
      item("x-10", { title: "unrelated", project: "alpha" }),
      item("x-1", { title: "closed exact", closed: true, project: "beta" }),
      item("x-1a", { title: "open prefix beta", project: "beta" }),
      item("x-1b", { title: "open prefix alpha", project: "alpha" }),
      item("x-1c", { title: "closed prefix", closed: true, project: "alpha" }),
      item("y-1", { title: "mentions x-1 in title", project: "alpha" }),
      item("y-2", { title: "other", extra: "mentions x-1 in extra", project: "alpha" }),
    ];
    const { results } = searchItems(items, "x-1", "all", "alpha");
    expect(results.map((r) => r.id)).toEqual(["x-1", "x-1b", "x-10", "x-1a", "x-1c", "y-1", "y-2"]);
  });

  it("computes chip counts across all matching items independent of selected chip", () => {
    const items = [
      item("b-1", { kind: "bug", title: "Auth bug" }),
      item("REQ-AUTH-1", { kind: "req", title: "Auth login" }),
      item("tc-1", { kind: "test", title: "Auth smoke" }),
    ];
    const out = searchItems(items, "auth", "reqs", "alpha");
    expect(out.results.map((r) => r.id)).toEqual(["REQ-AUTH-1"]);
    expect(out.counts.all).toBe(3);
    expect(out.counts.beads).toBe(1);
    expect(out.counts.bugs).toBe(1);
    expect(out.counts.reqs).toBe(1);
    expect(out.counts.tests).toBe(1);
  });

  it("caps results to RESULT_LIMIT (25)", () => {
    const items = Array.from({ length: 40 }, (_, i) => item(`a-${i}`));
    const out = searchItems(items, "a-", "all", "alpha");
    expect(out.results).toHaveLength(RESULT_LIMIT);
    expect(out.counts.all).toBe(40);
  });
});

describe("trigger", () => {
  it("notifies subscribed listeners and stops after unsubscribe", () => {
    let calls = 0;
    const stop = subscribeJumpOpen(() => {
      calls += 1;
    });
    openJumpPalette();
    expect(calls).toBe(1);
    stop();
    openJumpPalette();
    expect(calls).toBe(1);
  });
});
