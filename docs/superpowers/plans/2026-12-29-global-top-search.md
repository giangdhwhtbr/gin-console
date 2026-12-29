# Global Top Search Bar & Multi-Entity Spotlight Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a persistent top search bar (desktop sticky strip + mobile header icon) unified with `Ctrl+K` / `Cmd+K` that opens a fast, progressive multi-entity spotlight searching Beads, Bugs, Milestones, Requirements (`REQ-*`), Test cases, Changes, and Mockups with Current-project default and lazy All-projects toggle.

**Architecture:** Upgrade `frontend/src/features/jump/` with zero new backend endpoints. A lightweight trigger bus (`trigger.ts`) connects `Layout.tsx` to `JumpPalette.tsx` (which stays mounted inside `App.tsx`'s `<Fragment key={epoch}>` so **Refresh data** automatically resets its per-project cache). `load.ts` fetches the 5 existing read APIs per project progressively and caches per project; `search.ts` runs instant multi-token matching, 6-tier ranking, and chip counts in memory.

**Tech Stack:** React 19, TypeScript (strict), Tailwind CSS 4, `@base-ui/react/dialog`, `lucide-react`, Vitest + Testing Library.

## Global Constraints

- **No backend changes:** Reuse existing endpoints (`fetchBeads`, `fetchRequirements`, `fetchChanges`, `fetchMockups`, `fetchCases`, `fetchProjectBeads`).
- **Read-only:** Never mutate projects or Beads; strictly navigate to existing routes.
- **Style guard (`frontend/src/app/style-guard.test.ts`):**
  - Only allowed font sizes: `12, 13, 14, 16, 20, 28, 40px` (`text-xs`, `text-13`, `text-sm`, `text-base`, `text-xl`, `text-2xl`, `text-4xl`). Never use `text-lg`, `text-[11px]`, etc.
  - Zero occurrences of `uppercase` class in `.ts`/`.tsx` source files.
  - Zero occurrences of middle dot `·` outside title files.
  - Zero occurrences of `underline` class (except `decoration-dotted`).
- **Landmark preservation (`REQ-UI-056`):** Mobile `<header className="... h-12 ... md:hidden">` must remain the single `role="banner"` element; desktop top search bar uses `<div role="search">`.
- **Z-index layering:** Desktop top search bar sits at `z-20` (below expanded Graph/Lanes canvas `z-50` and `JumpPalette` dialog `z-50`).
- **Git hygiene (`AGENTS.md`):** Do **not** run `git commit` or `git push` during task execution unless explicitly asked by the user.
- **Sandbox-safe verification commands:**
  - Tests: `pnpm -C frontend exec vitest --run --configLoader native <files>`
  - Typecheck: `pnpm -C frontend exec tsc --noEmit -p tsconfig.app.json`
  - Lint: `pnpm -C frontend lint`

---

### Task 1: Search Types, Trigger Store & Multi-Entity Ranking

**Files:**
- Create: `frontend/src/features/jump/types.ts`
- Create: `frontend/src/features/jump/trigger.ts`
- Modify: `frontend/src/features/jump/search.ts`
- Modify: `frontend/src/features/jump/search.test.ts`

**Interfaces:**
- Consumes: `BeadSummary` from `@/features/beads/api`.
- Produces:
  - `frontend/src/features/jump/types.ts`:
    - `export type SearchKind = "bead" | "bug" | "milestone" | "req" | "test" | "change" | "mockup"`
    - `export type FilterChip = "all" | "beads" | "bugs" | "milestones" | "reqs" | "tests" | "changes" | "mockups"`
    - `export const FILTER_CHIPS: readonly { id: FilterChip; label: string }[]`
    - `export type SearchItem = { key: string; kind: SearchKind; project: string; id: string; title: string; subtitle: string | null; kindLabel: string; statusLabel: string | null; bead?: BeadSummary; closed: boolean; href: string; idLower: string; titleLower: string; extraLower: string }`
    - `export type SourceSlot = "beads" | "mockups" | "requirements" | "changes" | "cases"`
    - `export type ProjectLoadState = { slots: Record<SourceSlot, SearchItem[]>; pending: number; beadsFailed: boolean; started: boolean }`
  - `frontend/src/features/jump/trigger.ts`:
    - `export function openJumpPalette(): void`
    - `export function subscribeJumpOpen(listener: () => void): () => void`
  - `frontend/src/features/jump/search.ts`:
    - `export const RESULT_LIMIT = 25`
    - `export function matchesChip(item: SearchItem, chip: FilterChip): boolean`
    - `export function searchItems(items: readonly SearchItem[], query: string, chip: FilterChip, currentProject: string): { results: SearchItem[]; counts: Record<FilterChip, number> }`

- [ ] **Step 1: Create `frontend/src/features/jump/types.ts` and `frontend/src/features/jump/trigger.ts`**

Create `frontend/src/features/jump/types.ts`:
```ts
import type { BeadSummary } from "@/features/beads/api";

export type SearchKind = "bead" | "bug" | "milestone" | "req" | "test" | "change" | "mockup";

export type FilterChip = "all" | "beads" | "bugs" | "milestones" | "reqs" | "tests" | "changes" | "mockups";

export const FILTER_CHIPS: readonly { id: FilterChip; label: string }[] = [
  { id: "all", label: "All" },
  { id: "beads", label: "Beads" },
  { id: "bugs", label: "Bugs" },
  { id: "milestones", label: "Milestones" },
  { id: "reqs", label: "REQs" },
  { id: "tests", label: "Tests" },
  { id: "changes", label: "Changes" },
  { id: "mockups", label: "Mockups" },
];

export type SearchItem = {
  key: string;
  kind: SearchKind;
  project: string;
  id: string;
  title: string;
  subtitle: string | null;
  kindLabel: string;
  statusLabel: string | null;
  bead?: BeadSummary;
  closed: boolean;
  href: string;
  idLower: string;
  titleLower: string;
  extraLower: string;
};

export type SourceSlot = "beads" | "mockups" | "requirements" | "changes" | "cases";

export type ProjectLoadState = {
  slots: Record<SourceSlot, SearchItem[]>;
  pending: number;
  beadsFailed: boolean;
  started: boolean;
};
```

Create `frontend/src/features/jump/trigger.ts`:
```ts
const listeners = new Set<() => void>();

/** Request the global search spotlight to open (from the top bar or mobile header). */
export function openJumpPalette(): void {
  for (const listener of listeners) listener();
}

/** Subscribe to programmatic open requests; returns an unsubscribe cleanup function. */
export function subscribeJumpOpen(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
```

- [ ] **Step 2: Write the failing unit tests in `frontend/src/features/jump/search.test.ts`**

Replace `frontend/src/features/jump/search.test.ts` with:
```ts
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
    expect(results.map((r) => r.id)).toEqual(["x-1", "x-10", "x-1b", "x-1a", "x-1c", "y-1", "y-2"]);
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
```

- [ ] **Step 3: Run test to verify it fails**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/jump/search.test.ts`
Expected: FAIL (missing `matchesChip`, `RESULT_LIMIT`, `searchItems` in `search.ts`).

- [ ] **Step 4: Implement `frontend/src/features/jump/search.ts`**

Replace `frontend/src/features/jump/search.ts` with:
```ts
import type { FilterChip, SearchItem } from "./types";

export const RESULT_LIMIT = 25;

export function matchesChip(item: SearchItem, chip: FilterChip): boolean {
  switch (chip) {
    case "all":
      return true;
    case "beads":
      return item.kind === "bead" || item.kind === "bug";
    case "bugs":
      return item.kind === "bug";
    case "milestones":
      return item.kind === "milestone";
    case "reqs":
      return item.kind === "req";
    case "tests":
      return item.kind === "test";
    case "changes":
      return item.kind === "change";
    case "mockups":
      return item.kind === "mockup";
  }
}

function emptyCounts(): Record<FilterChip, number> {
  return {
    all: 0,
    beads: 0,
    bugs: 0,
    milestones: 0,
    reqs: 0,
    tests: 0,
    changes: 0,
    mockups: 0,
  };
}

function countByChip(items: readonly SearchItem[]): Record<FilterChip, number> {
  const counts = emptyCounts();
  counts.all = items.length;
  for (const item of items) {
    if (item.kind === "bead") {
      counts.beads += 1;
    } else if (item.kind === "bug") {
      counts.beads += 1;
      counts.bugs += 1;
    } else if (item.kind === "milestone") {
      counts.milestones += 1;
    } else if (item.kind === "req") {
      counts.reqs += 1;
    } else if (item.kind === "test") {
      counts.tests += 1;
    } else if (item.kind === "change") {
      counts.changes += 1;
    } else if (item.kind === "mockup") {
      counts.mockups += 1;
    }
  }
  return counts;
}

const byId = (a: SearchItem, b: SearchItem): number =>
  a.id.localeCompare(b.id, undefined, { numeric: true }) || a.project.localeCompare(b.project);

function matchesAllTokens(item: SearchItem, tokens: readonly string[]): boolean {
  for (const token of tokens) {
    if (!item.idLower.includes(token) && !item.titleLower.includes(token) && !item.extraLower.includes(token)) {
      return false;
    }
  }
  return true;
}

function primaryMatch(item: SearchItem, tokens: readonly string[]): boolean {
  for (const token of tokens) {
    if (!item.idLower.includes(token) && !item.titleLower.includes(token)) return false;
  }
  return true;
}

function compareBrowse(a: SearchItem, b: SearchItem, currentProject: string): number {
  const openDiff = Number(a.closed) - Number(b.closed);
  if (openDiff !== 0) return openDiff;
  const projectDiff = Number(a.project !== currentProject) - Number(b.project !== currentProject);
  if (projectDiff !== 0) return projectDiff;
  return byId(a, b);
}

function compareRanked(a: SearchItem, b: SearchItem, tokens: readonly string[], currentProject: string): number {
  const single = tokens.length === 1 ? tokens[0] : null;
  if (single !== null) {
    const exactDiff = Number(a.idLower !== single) - Number(b.idLower !== single);
    if (exactDiff !== 0) return exactDiff;
    const prefixDiff = Number(!a.idLower.startsWith(single)) - Number(!b.idLower.startsWith(single));
    if (prefixDiff !== 0) return prefixDiff;
  }
  const openDiff = Number(a.closed) - Number(b.closed);
  if (openDiff !== 0) return openDiff;
  const primaryDiff = Number(!primaryMatch(a, tokens)) - Number(!primaryMatch(b, tokens));
  if (primaryDiff !== 0) return primaryDiff;
  const projectDiff = Number(a.project !== currentProject) - Number(b.project !== currentProject);
  if (projectDiff !== 0) return projectDiff;
  return byId(a, b);
}

/**
 * REQ-UI-154: multi-token search across all indexed objects with 6-tier ranking,
 * chip filtering, live chip counts, and empty-query browsing when a category chip is picked.
 */
export function searchItems(
  items: readonly SearchItem[],
  query: string,
  chip: FilterChip,
  currentProject: string,
): { results: SearchItem[]; counts: Record<FilterChip, number> } {
  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token !== "");

  if (tokens.length === 0) {
    const counts = countByChip(items);
    if (chip === "all") return { results: [], counts };
    const browsed = items
      .filter((item) => matchesChip(item, chip))
      .sort((a, b) => compareBrowse(a, b, currentProject))
      .slice(0, RESULT_LIMIT);
    return { results: browsed, counts };
  }

  const matched = items.filter((item) => matchesAllTokens(item, tokens));
  const counts = countByChip(matched);
  const results = matched
    .filter((item) => matchesChip(item, chip))
    .sort((a, b) => compareRanked(a, b, tokens, currentProject))
    .slice(0, RESULT_LIMIT);
  return { results, counts };
}
```

- [ ] **Step 5: Run tests and lint**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/jump/search.test.ts`
Expected: PASS (all tests in `search.test.ts` pass).

---

### Task 2: Progressive Multi-Source Loader & Entity Mappers

**Files:**
- Modify: `frontend/src/features/jump/load.ts`
- Modify: `frontend/src/features/jump/load.test.ts`

**Interfaces:**
- Consumes:
  - `SearchItem`, `ProjectLoadState`, `SourceSlot` from `./types`
  - `fetchBeads`, `type BeadSummary` from `@/features/beads/api`
  - `isMergeGate` from `@/features/beads/mergeGates`
  - `fetchRequirements`, `fetchChanges`, `fetchMockups`, `type Requirement`, `type ChangeRow`, `type Mockup` from `@/features/requirements/api`
  - `changeHref`, `sectionHref` from `@/features/requirements/paths`
  - `fetchCases`, `caseHref`, `type CaseRow` from `@/features/qa/api`
  - `fetchProjectBeads` from `@/features/projects/api`
- Produces:
  - `frontend/src/features/jump/load.ts`:
    - `export const ALL_PROJECTS_CONCURRENCY = 3`
    - `export function emptyProjectState(): ProjectLoadState`
    - `export function flattenProjectItems(state: ProjectLoadState): SearchItem[]`
    - `export function mapBeads(project: string, beads: readonly BeadSummary[]): SearchItem[]`
    - `export function mapRequirements(project: string, layout: string, requirements: readonly Requirement[]): SearchItem[]`
    - `export function mapChanges(project: string, changes: readonly ChangeRow[]): SearchItem[]`
    - `export function mapMockups(project: string, mockups: readonly Mockup[]): SearchItem[]`
    - `export function mapCases(project: string, cases: readonly CaseRow[]): SearchItem[]`
    - `export function loadExistingProjects(): Promise<string[]>`
    - `export function loadProjectProgressive(project: string, onSlot: (slot: SourceSlot, items: SearchItem[], failed: boolean) => void): Promise<void>`
    - `export function loadProjectsBatch(projects: readonly string[], onSlot: (project: string, slot: SourceSlot, items: SearchItem[], failed: boolean) => void, concurrency?: number): Promise<void>`

- [ ] **Step 1: Write failing unit tests in `frontend/src/features/jump/load.test.ts`**

Replace `frontend/src/features/jump/load.test.ts` with:
```ts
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
    const order: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) => {
        order.push(url);
        if (url.startsWith("/api/beads")) return Promise.resolve(json([bead("x-1")]));
        if (url.startsWith("/api/requirements/mockups")) return Promise.resolve(json({ mockups: [] }));
        if (url.startsWith("/api/requirements/changes")) return Promise.resolve(json({ changes: [], error: null, cause: null }));
        if (url.startsWith("/api/requirements")) return Promise.resolve(json({ layout: "sdd", requirements: [], warnings: [], skipped: [] }));
        return Promise.resolve(json({ cases: [], counts: { by_capability: [], by_type: [] } }));
      }),
    );
    const received: { project: string; slot: SourceSlot; items: SearchItem[] }[] = [];
    await loadProjectsBatch(
      ["p1", "p2", "p3", "p4"],
      (project, slot, items) => {
        received.push({ project, slot, items });
      },
      2,
    );
    expect(received.filter((r) => r.slot === "beads").map((r) => r.project).sort()).toEqual(["p1", "p2", "p3", "p4"]);
    expect(received).toHaveLength(20);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/jump/load.test.ts`
Expected: FAIL (old `load.ts` only exports `loadAllBeads`).

- [ ] **Step 3: Implement `frontend/src/features/jump/load.ts`**

Replace `frontend/src/features/jump/load.ts` with:
```ts
import { fetchBeads, type BeadSummary } from "@/features/beads/api";
import { isMergeGate } from "@/features/beads/mergeGates";
import { fetchProjectBeads } from "@/features/projects/api";
import { caseHref, fetchCases, type CaseRow } from "@/features/qa/api";
import {
  fetchChanges,
  fetchMockups,
  fetchRequirements,
  type ChangeRow,
  type Mockup,
  type Requirement,
} from "@/features/requirements/api";
import { changeHref, sectionHref } from "@/features/requirements/paths";
import type { ProjectLoadState, SearchItem, SearchKind, SourceSlot } from "./types";

export const ALL_PROJECTS_CONCURRENCY = 3;

const SLOTS: readonly SourceSlot[] = ["beads", "mockups", "requirements", "changes", "cases"];

export function emptyProjectState(): ProjectLoadState {
  return {
    slots: { beads: [], mockups: [], requirements: [], changes: [], cases: [] },
    pending: 0,
    beadsFailed: false,
    started: false,
  };
}

export function flattenProjectItems(state: ProjectLoadState): SearchItem[] {
  return [
    ...state.slots.beads,
    ...state.slots.mockups,
    ...state.slots.requirements,
    ...state.slots.changes,
    ...state.slots.cases,
  ];
}

function capitalize(value: string): string {
  return value === "" ? "Bead" : value[0].toUpperCase() + value.slice(1);
}

export function mapBeads(project: string, beads: readonly BeadSummary[]): SearchItem[] {
  const encProject = encodeURIComponent(project);
  const items: SearchItem[] = [];
  for (const bead of beads) {
    if (isMergeGate(bead)) continue;
    const isMilestone = bead.issue_type === "milestone";
    const isBug = bead.issue_type === "bug";
    const kind: SearchKind = isMilestone ? "milestone" : isBug ? "bug" : "bead";
    const encId = encodeURIComponent(bead.id);
    const href = isMilestone ? `/milestones/${encProject}/${encId}` : `/beads/${encProject}/${encId}`;
    const extraParts = isMilestone
      ? ["milestone"]
      : [bead.issue_type, bead.assignee ?? "", ...bead.labels, ...bead.capabilities];
    items.push({
      key: `${project}:${kind}:${bead.id}`,
      kind,
      project,
      id: bead.id,
      title: bead.title,
      subtitle: !isMilestone && bead.assignee ? `@${bead.assignee}` : null,
      kindLabel: isMilestone ? "Milestone" : isBug ? "Bug" : capitalize(bead.issue_type),
      statusLabel: isMilestone ? (bead.status === "closed" ? "Closed" : "Open") : null,
      bead: isMilestone ? undefined : bead,
      closed: bead.status === "closed",
      href,
      idLower: bead.id.toLowerCase(),
      titleLower: bead.title.toLowerCase(),
      extraLower: extraParts.filter(Boolean).join(" ").toLowerCase(),
    });
  }
  return items;
}

export function mapRequirements(project: string, layout: string, requirements: readonly Requirement[]): SearchItem[] {
  if (layout === "legacy") return [];
  return requirements.map((req) => {
    const statusLabel = req.state === "removed" ? "Removed" : req.status !== null ? capitalize(req.status) : capitalize(req.state);
    return {
      key: `${project}:req:${req.id}`,
      kind: "req",
      project,
      id: req.id,
      title: req.title,
      subtitle: req.capability || null,
      kindLabel: "REQ",
      statusLabel,
      closed: req.state === "removed",
      href: sectionHref("matrix", project, { req: req.id }),
      idLower: req.id.toLowerCase(),
      titleLower: req.title.toLowerCase(),
      extraLower: [req.capability, req.status ?? "", req.state, "req requirement"].filter(Boolean).join(" ").toLowerCase(),
    };
  });
}

export function mapChanges(project: string, changes: readonly ChangeRow[]): SearchItem[] {
  return changes.map((row) => ({
    key: `${project}:change:${row.folder}`,
    kind: "change",
    project,
    id: row.change || row.folder,
    title: row.title || row.folder,
    subtitle: row.epic,
    kindLabel: "Change",
    statusLabel: row.archived !== null ? "Archived" : "Active",
    closed: row.archived !== null,
    href: changeHref(project, row.folder),
    idLower: (row.change || row.folder).toLowerCase(),
    titleLower: (row.title || row.folder).toLowerCase(),
    extraLower: [row.folder, row.epic ?? "", "change"].filter(Boolean).join(" ").toLowerCase(),
  }));
}

export function mapMockups(project: string, mockups: readonly Mockup[]): SearchItem[] {
  return mockups.map((mockup) => {
    const ident = `${mockup.capability}/${mockup.date}`;
    const firstLine = mockup.description.split(/\r?\n/, 1)[0]?.trim() ?? "";
    const title = firstLine !== "" ? firstLine : `${mockup.capability} ${mockup.date}`;
    return {
      key: `${project}:mockup:${ident}`,
      kind: "mockup",
      project,
      id: ident,
      title,
      subtitle: mockup.capability,
      kindLabel: "Mockup",
      statusLabel: null,
      closed: false,
      href: sectionHref("mockups", project, { mockup: ident }),
      idLower: ident.toLowerCase(),
      titleLower: title.toLowerCase(),
      extraLower: [mockup.capability, mockup.date, mockup.description, ...mockup.requirements, "mockup"]
        .filter(Boolean)
        .join(" ")
        .toLowerCase(),
    };
  });
}

export function mapCases(project: string, cases: readonly CaseRow[]): SearchItem[] {
  return cases.map((row) => ({
    key: `${project}:test:${row.id}`,
    kind: "test",
    project,
    id: row.id,
    title: row.title,
    subtitle: [row.capability, row.type].filter(Boolean).join(" "),
    kindLabel: "Test",
    statusLabel: capitalize(row.effective_result.replace("_", " ")),
    closed: false,
    href: caseHref(project, row.id),
    idLower: row.id.toLowerCase(),
    titleLower: row.title.toLowerCase(),
    extraLower: [row.capability, row.type, row.effective_result, ...row.reqs, row.bug ?? "", "test case"]
      .filter(Boolean)
      .join(" ")
      .toLowerCase(),
  }));
}

export async function loadExistingProjects(): Promise<string[]> {
  const projects = await fetchProjectBeads();
  return projects.filter((p) => p.exists).map((p) => p.name);
}

async function fetchSlot(project: string, slot: SourceSlot): Promise<{ items: SearchItem[]; failed: boolean }> {
  if (slot === "beads") {
    try {
      const beads = await fetchBeads(project, true);
      return { items: mapBeads(project, beads), failed: false };
    } catch {
      return { items: [], failed: true };
    }
  }
  try {
    if (slot === "mockups") {
      const list = await fetchMockups(project);
      return { items: mapMockups(project, list.mockups), failed: false };
    }
    if (slot === "requirements") {
      const list = await fetchRequirements(project);
      return { items: mapRequirements(project, list.layout, list.requirements), failed: false };
    }
    if (slot === "changes") {
      const list = await fetchChanges(project);
      return { items: mapChanges(project, list.changes), failed: false };
    }
    const list = await fetchCases(project);
    return { items: mapCases(project, list.cases), failed: false };
  } catch {
    // Optional per-project tools (legacy layout, missing gin-qa, etc.) degrade silently.
    return { items: [], failed: false };
  }
}

/**
 * Load all 5 sources for one project concurrently, invoking `onSlot` as soon as each settles.
 * Fast sources (beads/bugs/milestones, mockups) appear immediately while CLI sources finish.
 */
export async function loadProjectProgressive(
  project: string,
  onSlot: (slot: SourceSlot, items: SearchItem[], failed: boolean) => void,
): Promise<void> {
  await Promise.all(
    SLOTS.map(async (slot) => {
      const { items, failed } = await fetchSlot(project, slot);
      onSlot(slot, items, failed);
    }),
  );
}

const SECONDARY_SLOTS: readonly SourceSlot[] = ["mockups", "requirements", "changes", "cases"];

/**
 * Load multiple projects with bounded concurrency, running fast `beads` across the batch first
 * so beads, bugs, and milestones appear quickly before slower CLI endpoints run.
 */
export async function loadProjectsBatch(
  projects: readonly string[],
  onSlot: (project: string, slot: SourceSlot, items: SearchItem[], failed: boolean) => void,
  concurrency = ALL_PROJECTS_CONCURRENCY,
): Promise<void> {
  const limit = Math.max(1, concurrency);

  async function runPool(items: readonly string[], worker: (project: string) => Promise<void>): Promise<void> {
    let index = 0;
    const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (index < items.length) {
        const next = items[index++];
        await worker(next);
      }
    });
    await Promise.all(runners);
  }

  await runPool(projects, async (project) => {
    const { items, failed } = await fetchSlot(project, "beads");
    onSlot(project, "beads", items, failed);
  });

  await runPool(projects, async (project) => {
    await Promise.all(
      SECONDARY_SLOTS.map(async (slot) => {
        const { items, failed } = await fetchSlot(project, slot);
        onSlot(project, slot, items, failed);
      }),
    );
  });
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/jump/load.test.ts`
Expected: PASS (all tests in `load.test.ts` pass).

---

### Task 3: Multi-Entity Spotlight Dialog (`JumpPalette.tsx`)

**Files:**
- Modify: `frontend/src/features/jump/JumpPalette.tsx`
- Modify: `frontend/src/features/jump/JumpPalette.test.tsx`

**Interfaces:**
- Consumes:
  - `FILTER_CHIPS`, `type FilterChip`, `type ProjectLoadState`, `type SearchItem`, `type SourceSlot` from `./types`
  - `subscribeJumpOpen` from `./trigger`
  - `searchItems` from `./search`
  - `emptyProjectState`, `flattenProjectItems`, `loadExistingProjects`, `loadProjectProgressive`, `loadProjectsBatch` from `./load`
  - `navigate`, `useLocation` from `@/app/route`
  - `rememberProject`, `resolveProject`, `useConfiguredProjects`, `useTabProject` from `@/app/project`
  - `StateMark` from `@/features/beads/StateMark`
- Produces:
  - `export function JumpPalette()` rendered inside `App.tsx`'s `<Fragment key={epoch}>`.

- [ ] **Step 1: Write failing component tests in `frontend/src/features/jump/JumpPalette.test.tsx`**

Replace `frontend/src/features/jump/JumpPalette.test.tsx` with:
```tsx
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { forgetConfiguredProjects, rememberProject } from "@/app/project";
import { bead, json } from "@/features/beads/beadFixtures";
import { JumpPalette } from "./JumpPalette";
import { openJumpPalette } from "./trigger";

const projects = [
  { name: "alpha", path: "/a", exists: true, beads: null },
  { name: "beta", path: "/b", exists: true, beads: null },
];

type StubOptions = {
  beadsByProject?: Record<string, () => Response>;
  reqsByProject?: Record<string, () => Response>;
  changesByProject?: Record<string, () => Response>;
  mockupsByProject?: Record<string, () => Response>;
  casesByProject?: Record<string, () => Response>;
  projectsResponse?: () => Response;
};

function stub(options: StubOptions = {}) {
  const fetchMock = vi.fn<(url: string) => Promise<Response>>((url) => {
    if (url === "/api/projects/beads") {
      return Promise.resolve(options.projectsResponse ? options.projectsResponse() : json(projects));
    }
    const project = new URL(url, "http://localhost").searchParams.get("project") ?? "";
    if (url.startsWith("/api/beads")) {
      if (options.beadsByProject?.[project]) return Promise.resolve(options.beadsByProject[project]());
      if (project === "alpha") {
        return Promise.resolve(
          json([
            bead("a-1", { title: "Login page", issue_type: "task", assignee: "alice" }),
            bead("a-2", { title: "Login crash", issue_type: "bug" }),
            bead("a-3", { title: "Login old", status: "closed" }),
            bead("m-1", { title: "M1 Auth Release", issue_type: "milestone", status: "open" }),
          ]),
        );
      }
      return Promise.resolve(json([bead("b-1", { title: "Billing login", issue_type: "bug" })]));
    }
    if (url.startsWith("/api/requirements/mockups")) {
      if (options.mockupsByProject?.[project]) return Promise.resolve(options.mockupsByProject[project]());
      if (project === "alpha") {
        return Promise.resolve(
          json({
            mockups: [
              {
                capability: "login",
                date: "2026-12-20",
                confirmed: "2026-12-20",
                confirmed_by: "alice",
                description: "Login screen mockup",
                html: ["index.html"],
                images: [],
                requirements: ["REQ-AUTH-1"],
                grant: null,
              },
            ],
          }),
        );
      }
      return Promise.resolve(json({ mockups: [] }));
    }
    if (url.startsWith("/api/requirements/changes")) {
      if (options.changesByProject?.[project]) return Promise.resolve(options.changesByProject[project]());
      if (project === "alpha") {
        return Promise.resolve(
          json({
            changes: [
              {
                folder: "2026-12-20-login",
                change: "login-flow",
                title: "Login change spec",
                epic: "a-1",
                archived: null,
                signoff: null,
                added: 1,
                modified: 0,
                removed: 0,
              },
            ],
            error: null,
            cause: null,
          }),
        );
      }
      return Promise.resolve(json({ changes: [], error: null, cause: null }));
    }
    if (url.startsWith("/api/requirements")) {
      if (options.reqsByProject?.[project]) return Promise.resolve(options.reqsByProject[project]());
      if (project === "alpha") {
        return Promise.resolve(
          json({
            layout: "sdd",
            requirements: [
              {
                id: "REQ-AUTH-1",
                title: "Login requirement",
                capability: "auth",
                state: "living",
                status: "covered",
                reasons: [],
                signoff: { state: "current", actor: null, at: null, change: null, evidence: null, source: null },
                changes: [],
                beads: [],
                cases: [],
                tests: [],
              },
            ],
            warnings: [],
            skipped: [],
          }),
        );
      }
      return Promise.resolve(json({ layout: "sdd", requirements: [], warnings: [], skipped: [] }));
    }
    if (url.startsWith("/api/qa/cases")) {
      if (options.casesByProject?.[project]) return Promise.resolve(options.casesByProject[project]());
      if (project === "alpha") {
        return Promise.resolve(
          json({
            cases: [
              {
                id: "tc-login-1",
                title: "Login E2E test",
                capability: "auth",
                type: "e2e",
                priority: "P1",
                result: "passed",
                effective_result: "passed",
                reqs: ["REQ-AUTH-1"],
                bug: null,
                file: "tests/tc-login-1.e2e.md",
              },
            ],
            counts: { by_capability: [], by_type: [] },
          }),
        );
      }
      return Promise.resolve(json({ cases: [], counts: { by_capability: [], by_type: [] } }));
    }
    return Promise.resolve(json({ error: "unexpected" }, 404));
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const pressCtrlK = (init: KeyboardEventInit = { key: "k", ctrlKey: true }) => {
  const event = new KeyboardEvent("keydown", { ...init, bubbles: true, cancelable: true });
  act(() => {
    document.dispatchEvent(event);
  });
  return event;
};

beforeEach(() => {
  window.history.replaceState(null, "", "/beads?project=alpha");
  window.sessionStorage.clear();
  window.localStorage.clear();
  forgetConfiguredProjects();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("JumpPalette", () => {
  it("REQ-UI-154 opens via Ctrl+K, Cmd+K (even inside another input), and openJumpPalette()", async () => {
    stub();
    render(
      <>
        <input aria-label="other" />
        <JumpPalette />
      </>,
    );
    screen.getByLabelText("other").focus();
    const event = pressCtrlK({ key: "K", metaKey: true });
    expect(event.defaultPrevented).toBe(true);
    expect(await screen.findByRole("dialog", { name: "Search" })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Search objects" }));
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    act(() => openJumpPalette());
    expect(await screen.findByRole("dialog", { name: "Search" })).toBeTruthy();
  });

  it("REQ-UI-154 ignores other modifier combinations", () => {
    stub();
    render(<JumpPalette />);
    expect(pressCtrlK({ key: "k", ctrlKey: true, shiftKey: true }).defaultPrevented).toBe(false);
    expect(pressCtrlK({ key: "k", ctrlKey: true, altKey: true }).defaultPrevented).toBe(false);
    expect(pressCtrlK({ key: "k" }).defaultPrevented).toBe(false);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("REQ-UI-154 defaults to current project and lazily loads other projects only when All projects is toggled", async () => {
    const fetchMock = stub();
    render(<JumpPalette />);
    act(() => openJumpPalette());
    const input = await screen.findByRole("textbox", { name: "Search objects" });
    await userEvent.type(input, "login");
    await screen.findByText("Login page");

    expect(fetchMock.mock.calls.some(([u]) => u.includes("project=beta"))).toBe(false);
    expect(screen.queryByText("Billing login")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "All projects" }));
    expect(await screen.findByText("Billing login")).toBeTruthy();
    expect(fetchMock.mock.calls.some(([u]) => u.includes("project=beta"))).toBe(true);
  });

  it("REQ-UI-154 filters by type chips and supports empty-query browsing when a chip is selected", async () => {
    stub();
    render(<JumpPalette />);
    act(() => openJumpPalette());
    await screen.findByRole("dialog", { name: "Search" });

    const chipGroup = screen.getByRole("group", { name: "Filter by type" });
    await userEvent.click(within(chipGroup).getByRole("button", { name: /^Milestones/ }));
    expect(await screen.findByText("M1 Auth Release")).toBeTruthy();
    expect(screen.queryByText("Login page")).toBeNull();

    await userEvent.click(within(chipGroup).getByRole("button", { name: /^Bugs/ }));
    expect(await screen.findByText("Login crash")).toBeTruthy();
    expect(screen.queryByText("Login page")).toBeNull();
  });

  it("REQ-UI-154 navigates to exact URLs for beads, bugs, milestones, REQs, tests, changes, and mockups", async () => {
    stub();
    render(<JumpPalette />);

    const cases: { query: string; expectedPath: string }[] = [
      { query: "a-1", expectedPath: "/beads/alpha/a-1" },
      { query: "a-2", expectedPath: "/beads/alpha/a-2" },
      { query: "m-1", expectedPath: "/milestones/alpha/m-1" },
      { query: "REQ-AUTH-1", expectedPath: "/requirements/matrix?project=alpha&req=REQ-AUTH-1" },
      { query: "tc-login-1", expectedPath: "/tests/alpha/tc-login-1" },
      { query: "login-flow", expectedPath: "/requirements/changes/2026-12-20-login?project=alpha" },
      { query: "login/2026-12-20", expectedPath: "/requirements/mockups?project=alpha&mockup=login%2F2026-12-20" },
    ];

    for (const { query, expectedPath } of cases) {
      act(() => openJumpPalette());
      const input = await screen.findByRole("textbox", { name: "Search objects" });
      await userEvent.type(input, query);
      await screen.findAllByRole("option");
      await userEvent.keyboard("{Enter}");
      await vi.waitFor(() => expect(window.location.pathname + window.location.search).toBe(expectedPath));
    }
  });

  it("REQ-UI-154 navigates with ArrowDown/ArrowUp and updates active project when jumping across projects", async () => {
    rememberProject("alpha");
    stub();
    render(<JumpPalette />);
    act(() => openJumpPalette());
    const input = await screen.findByRole("textbox", { name: "Search objects" });
    await userEvent.click(await screen.findByRole("button", { name: "All projects" }));
    await userEvent.type(input, "billing");
    const option = await screen.findByRole("option");
    expect(option.textContent).toContain("beta");
    await userEvent.keyboard("{ArrowDown}{ArrowUp}{Enter}");
    await vi.waitFor(() => expect(window.location.pathname).toBe("/beads/beta/b-1"));
  });

  it("REQ-UI-154 alerts on failed beads while keeping other projects searchable and silently skipping missing QA", async () => {
    stub({
      beadsByProject: {
        beta: () => json({ error: "boom" }, 500),
      },
      casesByProject: {
        alpha: () => json({ error: "no qa", cause: "missing" }, 502),
      },
    });
    render(<JumpPalette />);
    act(() => openJumpPalette());
    const input = await screen.findByRole("textbox", { name: "Search objects" });
    await userEvent.click(await screen.findByRole("button", { name: "All projects" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load beta");
    await userEvent.type(input, "a-1");
    expect(await screen.findByText("Login page")).toBeTruthy();
  });

  it("REQ-UI-154 shows quick 'Search all projects' action when 0 matches in current project", async () => {
    stub();
    render(<JumpPalette />);
    act(() => openJumpPalette());
    const input = await screen.findByRole("textbox", { name: "Search objects" });
    await userEvent.type(input, "billing");
    expect(await screen.findByText("No matches found")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Search all projects" }));
    expect(await screen.findByText("Billing login")).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/jump/JumpPalette.test.tsx`
Expected: FAIL (old `JumpPalette.tsx` does not have `"Search"` dialog, chips, scope toggle, or multi-entity search).

- [ ] **Step 3: Implement upgraded `frontend/src/features/jump/JumpPalette.tsx`**

Replace `frontend/src/features/jump/JumpPalette.tsx` with:
```tsx
import { Dialog } from "@base-ui/react/dialog";
import {
  Bug,
  FileCheck,
  Flag,
  FlaskConical,
  GitPullRequestDraft,
  LayoutTemplate,
  ListChecks,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { rememberProject, resolveProject, useConfiguredProjects, useTabProject } from "@/app/project";
import { navigate, useLocation } from "@/app/route";
import { StateMark } from "@/features/beads/StateMark";
import { cn } from "@/lib/utils";
import {
  emptyProjectState,
  flattenProjectItems,
  loadExistingProjects,
  loadProjectProgressive,
  loadProjectsBatch,
} from "./load";
import { searchItems } from "./search";
import { subscribeJumpOpen } from "./trigger";
import { FILTER_CHIPS, type FilterChip, type ProjectLoadState, type SearchItem, type SearchKind, type SourceSlot } from "./types";

type Scope = "current" | "all";

const KIND_ICON: Record<SearchKind, typeof ListChecks> = {
  bead: ListChecks,
  bug: Bug,
  milestone: Flag,
  req: FileCheck,
  test: FlaskConical,
  change: GitPullRequestDraft,
  mockup: LayoutTemplate,
};

const KIND_BADGE: Record<SearchKind, string> = {
  bead: "bg-muted text-muted-foreground",
  bug: "bg-state-blocked/15 text-state-blocked",
  milestone: "bg-identity/15 text-identity",
  req: "bg-state-progress/15 text-state-progress",
  test: "bg-state-done/15 text-state-done",
  change: "bg-muted text-foreground",
  mockup: "bg-muted text-foreground",
};

/**
 * REQ-UI-154: Global top-bar & Ctrl+K / Cmd+K multi-entity spotlight.
 * Searches Beads, Bugs, Milestones, Requirements, Test cases, Changes, and Mockups
 * with current-project default and lazy All-projects toggle.
 */
export function JumpPalette() {
  const { search } = useLocation();
  const configured = useConfiguredProjects();
  useTabProject();

  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [chip, setChip] = useState<FilterChip>("all");
  const [scope, setScope] = useState<Scope>("current");
  const [selected, setSelected] = useState(0);
  const [projectNames, setProjectNames] = useState<string[] | null>(null);
  const [projectsFailed, setProjectsFailed] = useState(false);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [cache, setCache] = useState<Record<string, ProjectLoadState>>({});

  const inputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);
  const mountedRef = useRef(true);
  const inFlightRef = useRef<Set<string>>(new Set());
  const projectsPromiseRef = useRef<Promise<string[] | null> | null>(null);
  const cacheRef = useRef<Record<string, ProjectLoadState>>(cache);
  cacheRef.current = cache;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const knownProjects = useMemo(
    () => (projectNames !== null ? projectNames : configured.status === "ok" ? configured.names : []),
    [projectNames, configured],
  );

  const urlProject = new URLSearchParams(search).get("project") ?? "";
  const currentProject = resolveProject(urlProject, knownProjects);

  const applySlot = useCallback((project: string, slot: SourceSlot, items: SearchItem[], failed: boolean) => {
    if (!mountedRef.current) return;
    setCache((prev) => {
      const existing = prev[project] ?? emptyProjectState();
      return {
        ...prev,
        [project]: {
          slots: { ...existing.slots, [slot]: items },
          pending: Math.max(0, existing.pending - 1),
          beadsFailed: slot === "beads" ? failed : existing.beadsFailed,
          started: true,
        },
      };
    });
  }, []);

  const ensureProject = useCallback(
    (project: string) => {
      if (project === "") return;
      const existing = cacheRef.current[project];
      if (inFlightRef.current.has(project)) return;
      if (existing?.started && !existing.beadsFailed) return;

      inFlightRef.current.add(project);
      setCache((prev) => {
        const cur = prev[project] ?? emptyProjectState();
        return {
          ...prev,
          [project]: { ...cur, pending: cur.pending + 5, beadsFailed: false, started: true },
        };
      });
      void loadProjectProgressive(project, (slot, items, failed) => {
        applySlot(project, slot, items, failed);
      }).finally(() => {
        inFlightRef.current.delete(project);
      });
    },
    [applySlot],
  );

  const ensureProjectsList = useCallback(async (): Promise<string[] | null> => {
    if (projectNames !== null) return projectNames;
    if (projectsPromiseRef.current !== null) return projectsPromiseRef.current;
    setProjectsLoading(true);
    setProjectsFailed(false);
    const request = loadExistingProjects().then(
      (names) => {
        projectsPromiseRef.current = null;
        if (!mountedRef.current) return null;
        setProjectNames(names);
        setProjectsLoading(false);
        return names;
      },
      () => {
        projectsPromiseRef.current = null;
        if (!mountedRef.current) return null;
        setProjectsFailed(true);
        setProjectsLoading(false);
        return null;
      },
    );
    projectsPromiseRef.current = request;
    return request;
  }, [projectNames]);

  const ensureAllProjects = useCallback(
    async (namesOverride?: readonly string[]) => {
      const names = namesOverride ?? (await ensureProjectsList());
      if (!names || !mountedRef.current) return;
      const missing = names.filter((name) => {
        if (inFlightRef.current.has(name)) return false;
        const existing = cacheRef.current[name];
        return !existing?.started || existing.beadsFailed;
      });
      if (missing.length === 0) return;

      for (const name of missing) inFlightRef.current.add(name);
      setCache((prev) => {
        const next = { ...prev };
        for (const name of missing) {
          const cur = next[name] ?? emptyProjectState();
          next[name] = { ...cur, pending: cur.pending + 5, beadsFailed: false, started: true };
        }
        return next;
      });
      void loadProjectsBatch(missing, (project, slot, items, failed) => {
        applySlot(project, slot, items, failed);
      }).finally(() => {
        for (const name of missing) inFlightRef.current.delete(name);
      });
    },
    [applySlot, ensureProjectsList],
  );

  const openSpotlight = useCallback(() => {
    setText("");
    setChip("all");
    setSelected(0);
    setOpen(true);

    void ensureProjectsList().then((names) => {
      if (!names || !mountedRef.current) return;
      const asked = new URLSearchParams(window.location.search).get("project") ?? "";
      const resolved = resolveProject(asked, names);
      if (resolved !== "") {
        setScope("current");
        ensureProject(resolved);
      } else {
        setScope("all");
        void ensureAllProjects(names);
      }
    });
  }, [ensureAllProjects, ensureProject, ensureProjectsList]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      openSpotlight();
    };
    document.addEventListener("keydown", onKeyDown);
    const unsubscribe = subscribeJumpOpen(openSpotlight);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      unsubscribe();
    };
  }, [openSpotlight]);

  const effectiveScope: Scope = scope === "current" && currentProject !== "" ? "current" : "all";
  const activeProjects = useMemo(
    () => (effectiveScope === "current" && currentProject !== "" ? [currentProject] : knownProjects),
    [effectiveScope, currentProject, knownProjects],
  );

  const scopedItems = useMemo(() => {
    const all: SearchItem[] = [];
    for (const name of activeProjects) {
      const state = cache[name];
      if (state) all.push(...flattenProjectItems(state));
    }
    return all;
  }, [activeProjects, cache]);

  const isLoading = projectsLoading || activeProjects.some((name) => (cache[name]?.pending ?? 0) > 0);
  const failedProjects = activeProjects.filter((name) => cache[name]?.beadsFailed);

  const { results, counts } = useMemo(
    () => searchItems(scopedItems, text, chip, currentProject),
    [scopedItems, text, chip, currentProject],
  );

  const current = Math.min(selected, Math.max(results.length - 1, 0));

  useEffect(() => {
    if (!open || results.length === 0) return;
    optionRefs.current[current]?.scrollIntoView?.({ block: "nearest" });
  }, [open, current, results.length]);

  const jump = (item: SearchItem) => {
    setOpen(false);
    if (item.project !== currentProject) rememberProject(item.project);
    navigate(item.href);
  };

  const switchToAll = () => {
    setScope("all");
    setSelected(0);
    void ensureAllProjects();
  };

  const switchToCurrent = () => {
    if (currentProject === "") return;
    setScope("current");
    setSelected(0);
    ensureProject(currentProject);
  };

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      if (results.length > 0) setSelected((current + step + results.length) % results.length);
    } else if (event.key === "Enter" && results.length > 0) {
      event.preventDefault();
      jump(results[current]);
    }
  };

  const hasQuery = text.trim() !== "";
  const canSwitchScope = knownProjects.length > 1 && currentProject !== "";
  const activeChipLabel = FILTER_CHIPS.find((c) => c.id === chip)?.label ?? "items";

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Popup
          initialFocus={inputRef}
          className="fixed left-1/2 top-16 z-50 flex max-h-[calc(100vh-5rem)] w-[min(42rem,calc(100vw-2rem))] -translate-x-1/2 flex-col overflow-hidden rounded-xl border bg-background shadow-2xl outline-none"
        >
          <Dialog.Title className="sr-only">Search</Dialog.Title>

          <div className="flex items-center gap-2 border-b px-3.5 py-2.5">
            <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <input
              ref={inputRef}
              type="text"
              aria-label="Search objects"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setSelected(0);
              }}
              onKeyDown={onInputKeyDown}
              placeholder="Search ID, title, assignee, capability…"
              className="h-8 min-w-0 flex-1 border-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            />
            {isLoading && (
              <span className="flex shrink-0 items-center text-muted-foreground" aria-label="Loading search data">
                <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              </span>
            )}
            {text !== "" && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setText("");
                  setSelected(0);
                  inputRef.current?.focus();
                }}
                className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-3.5 py-2">
            <div role="group" aria-label="Filter by type" className="flex flex-wrap items-center gap-1">
              {FILTER_CHIPS.map(({ id, label }) => {
                const active = chip === id;
                const count = counts[id];
                const muted = hasQuery && count === 0 && !active;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setChip(id);
                      setSelected(0);
                      inputRef.current?.focus();
                    }}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors",
                      active
                        ? "bg-foreground text-background"
                        : muted
                          ? "text-muted-foreground/50 hover:bg-muted hover:text-muted-foreground"
                          : "bg-background text-muted-foreground ring-1 ring-border hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <span>{label}</span>
                    {hasQuery && <span className="tabular-nums opacity-80">{count}</span>}
                  </button>
                );
              })}
            </div>

            {canSwitchScope && (
              <div role="group" aria-label="Search scope" className="inline-flex shrink-0 items-center rounded-md border bg-background p-0.5 text-xs">
                <button
                  type="button"
                  aria-pressed={effectiveScope === "current"}
                  onClick={switchToCurrent}
                  className={cn(
                    "max-w-32 cursor-pointer truncate rounded px-2 py-0.5 font-medium transition-colors",
                    effectiveScope === "current" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {currentProject}
                </button>
                <button
                  type="button"
                  aria-pressed={effectiveScope === "all"}
                  onClick={switchToAll}
                  className={cn(
                    "cursor-pointer whitespace-nowrap rounded px-2 py-0.5 font-medium transition-colors",
                    effectiveScope === "all" ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  All projects
                </button>
              </div>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
            <div className="px-1.5 text-sm" aria-live="polite">
              {projectsFailed && (
                <p role="alert" className="mb-1.5 text-state-blocked">
                  Could not load projects
                </p>
              )}
              {failedProjects.map((project) => (
                <p key={project} role="alert" className="mb-1.5 text-state-blocked">
                  Could not load {project}
                </p>
              ))}
              {!projectsFailed && !hasQuery && chip === "all" && (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {isLoading && scopedItems.length === 0
                    ? "Loading project data…"
                    : "Type an ID, title, assignee, or capability — or pick a category above to browse"}
                </p>
              )}
              {!projectsFailed && !hasQuery && chip !== "all" && results.length === 0 && !isLoading && (
                <p className="py-6 text-center text-sm text-muted-foreground">No {activeChipLabel.toLowerCase()} found</p>
              )}
              {!projectsFailed && hasQuery && results.length === 0 && !isLoading && (
                <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted-foreground">
                  <p>No matches found</p>
                  {effectiveScope === "current" && canSwitchScope && (
                    <button
                      type="button"
                      onClick={switchToAll}
                      className="cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium text-foreground hover:bg-muted"
                    >
                      Search all projects
                    </button>
                  )}
                </div>
              )}
            </div>

            {results.length > 0 && (
              <ul role="listbox" aria-label="Search results" className="flex flex-col gap-0.5 text-sm">
                {results.map((item, i) => {
                  const Icon = KIND_ICON[item.kind];
                  return (
                    <li
                      key={item.key}
                      ref={(el) => {
                        optionRefs.current[i] = el;
                      }}
                      role="option"
                      aria-selected={i === current}
                      onMouseEnter={() => setSelected(i)}
                      onClick={() => jump(item)}
                      className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 aria-selected:bg-muted"
                    >
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium",
                          KIND_BADGE[item.kind],
                        )}
                      >
                        <Icon aria-hidden="true" className="size-3.5" />
                        <span>{item.kindLabel}</span>
                      </span>
                      <span title={item.id} className="max-w-[30%] shrink-0 truncate font-mono text-xs text-muted-foreground">
                        {item.id}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-foreground">{item.title}</span>
                      {item.subtitle !== null && (
                        <span className="hidden max-w-28 shrink-0 truncate text-xs text-muted-foreground sm:inline">
                          {item.subtitle}
                        </span>
                      )}
                      {item.bead !== undefined ? (
                        <StateMark bead={item.bead} />
                      ) : item.statusLabel !== null ? (
                        <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                          {item.statusLabel}
                        </span>
                      ) : null}
                      {effectiveScope === "all" && (
                        <span className="shrink-0 rounded border px-1.5 py-0.5 text-xs text-muted-foreground">
                          {item.project}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-between border-t bg-muted/20 px-3.5 py-1.5 text-xs text-muted-foreground">
            <div className="flex items-center gap-3">
              <span>↑↓ Navigate</span>
              <span>↵ Open</span>
              <span>Esc Close</span>
            </div>
            {effectiveScope === "current" && currentProject !== "" && (
              <span className="truncate">Project: {currentProject}</span>
            )}
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
```

- [ ] **Step 4: Run JumpPalette tests, typecheck, and style-guard**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/features/jump/`
Expected: PASS (all `search.test.ts`, `load.test.ts`, `JumpPalette.test.tsx` tests pass).

---

### Task 4: Persistent Top Search Bar in `Layout.tsx`

**Files:**
- Modify: `frontend/src/app/Layout.tsx`
- Modify: `frontend/src/app/Layout.test.tsx`

**Interfaces:**
- Consumes: `openJumpPalette` from `@/features/jump/trigger`.
- Produces:
  - Slim sticky desktop top search bar (`hidden md:flex sticky top-0 z-20 h-12 shrink-0 items-center border-b bg-card/95 px-6 backdrop-blur-sm`) inside `<div role="search">` above `<main id="main">`.
  - Mobile search icon button (`aria-label="Search"`, `className={ICON_BUTTON}`) inside existing mobile `<header>` right before `RefreshButton`.

- [ ] **Step 1: Add failing tests in `frontend/src/app/Layout.test.tsx`**

Read the bottom of `frontend/src/app/Layout.test.tsx`, then add a test block verifying:
1. Desktop top search bar renders inside `role="search"` with `"Search beads, bugs, REQs, milestones…"` and clicking it triggers `openJumpPalette()`.
2. Mobile header (`role="banner"`, `h-12 md:hidden`) renders the `"Search"` icon button and clicking it triggers `openJumpPalette()`, while `role="banner"` remains unique.

Add at the bottom of `frontend/src/app/Layout.test.tsx`:
```tsx
describe("Global top search bar", () => {
  it("REQ-UI-154 renders a desktop top search bar and a mobile header search button that trigger JumpPalette", async () => {
    const { subscribeJumpOpen } = await import("@/features/jump/trigger");
    let opens = 0;
    const stop = subscribeJumpOpen(() => {
      opens += 1;
    });
    try {
      stub();
      render(
        <Layout onRefreshed={() => undefined}>
          <p>content</p>
        </Layout>,
      );
      const searchRegion = screen.getByRole("search");
      await userEvent.click(within(searchRegion).getByRole("button"));
      expect(opens).toBe(1);

      const banner = screen.getByRole("banner");
      expect(banner).toHaveClass("h-12", "md:hidden");
      await userEvent.click(within(banner).getByRole("button", { name: "Search" }));
      expect(opens).toBe(2);
    } finally {
      stop();
    }
  });
});
```

- [ ] **Step 2: Run Layout test to verify it fails**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/app/Layout.test.tsx`
Expected: FAIL (`Unable to find an accessible element with the role "search"`).

- [ ] **Step 3: Edit `frontend/src/app/Layout.tsx`**

1. Import `Search` from `lucide-react` and `openJumpPalette` from `@/features/jump/trigger`.
2. Add a small helper for the shortcut label:
```ts
function shortcutHint(): string {
  if (typeof navigator === "undefined") return "Ctrl K";
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent) ? "⌘K" : "Ctrl K";
}
```
3. Inside the mobile `<header>` (`<div className="flex shrink-0">`), place the search icon button right before `<RefreshButton onRefreshed={refreshed} />`:
```tsx
<button
  type="button"
  onClick={openJumpPalette}
  aria-label="Search"
  title={`Search (${shortcut})`}
  className={ICON_BUTTON}
>
  <Search aria-hidden="true" className="size-5" />
</button>
```
4. Wrap `<main id="main" ...>` in `<div className="flex min-w-0 flex-1 flex-col">` and place the sticky desktop search bar right above `<main>`:
```tsx
<div className="flex min-w-0 flex-1 flex-col">
  <div
    role="search"
    className="sticky top-0 z-20 hidden h-12 shrink-0 items-center border-b bg-card/95 px-6 backdrop-blur-sm md:flex"
  >
    <button
      type="button"
      onClick={openJumpPalette}
      className="flex h-8 w-full max-w-xl cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 text-sm text-muted-foreground transition-colors hover:border-ring/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
    >
      <Search aria-hidden="true" className="size-4 shrink-0" />
      <span className="min-w-0 flex-1 truncate text-left">Search beads, bugs, REQs, milestones…</span>
      <kbd className="shrink-0 rounded border bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
        {shortcut}
      </kbd>
    </button>
  </div>
  <main id="main" tabIndex={-1} className="min-w-0 outline-none flex-1 p-4 pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:p-6">
    {children}
  </main>
</div>
```

- [ ] **Step 4: Run Layout tests**

Run: `pnpm -C frontend exec vitest --run --configLoader native src/app/Layout.test.tsx`
Expected: PASS (all existing and new Layout tests pass).

---

### Task 5: App Integration Tests, `REQ-UI-154` Spec Alignment & Full Verification

**Files:**
- Modify: `frontend/src/app/App.test.tsx`
- Modify: `docs/specs/ui/spec.md` (`REQ-UI-154`)

**Interfaces:**
- Consumes: `App`, `Layout`, `JumpPalette`.
- Produces: Green integration tests and aligned `REQ-UI-154` living specification.

- [ ] **Step 1: Update the two `REQ-UI-154` tests in `frontend/src/app/App.test.tsx` (lines 87–147)**

Replace lines 87–147 of `frontend/src/app/App.test.tsx` with:
```tsx
  it("REQ-UI-154 the global search opens from the top bar or Ctrl+K on any page and Refresh data makes it load again", async () => {
    window.history.replaceState(null, "", "/milestones");
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>((url) =>
      Promise.resolve(json(url === "/api/projects/beads" || url.startsWith("/api/beads") ? [] : [])),
    );
    vi.stubGlobal("fetch", fetchMock);
    render(<App />);
    await screen.findByText(/no projects configured/i);
    const loads = () => fetchMock.mock.calls.filter(([url]) => url === "/api/projects/beads").length;
    await userEvent.click(within(screen.getByRole("search")).getByRole("button"));
    expect(await screen.findByRole("dialog", { name: "Search" })).toBeTruthy();
    await screen.findByText(/Type an ID, title, assignee, or capability/);
    const afterFirst = loads();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const [button] = screen.getAllByRole("button", { name: "Refresh data" });
    await userEvent.click(button);
    await screen.findByText(/no projects configured/i);
    const afterRefresh = loads();
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true }));
    });
    await screen.findByText(/Type an ID, title, assignee, or capability/);
    expect(loads()).toBeGreaterThan(afterRefresh);
    expect(afterRefresh).toBeGreaterThanOrEqual(afterFirst);
  });

  it("REQ-UI-154 REQ-UI-096 a palette open while Refresh runs is gone when it ends, and one Ctrl+K loads once", async () => {
    window.history.replaceState(null, "", "/nowhere");
    let finish: () => void = () => undefined;
    const pending = new Promise<Response>((resolve) => {
      finish = () => resolve(json({}));
    });
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>((url) =>
      url === "/api/refresh" ? pending : Promise.resolve(json([])),
    );
    vi.stubGlobal("fetch", fetchMock);
    const keys = vi.spyOn(console, "error");
    render(<App />);
    const ctrlK = () =>
      act(() => {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true, cancelable: true }));
      });
    await userEvent.click(screen.getAllByRole("button", { name: "Refresh data" })[0]);
    ctrlK();
    expect(await screen.findByRole("dialog", { name: "Search" })).toBeTruthy();
    await act(async () => {
      finish();
      await pending;
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const loads = () => fetchMock.mock.calls.filter(([url]) => url === "/api/projects/beads").length;
    const before = loads();
    ctrlK();
    await screen.findByText(/Type an ID, title, assignee, or capability/);
    expect(loads() - before).toBe(1);
    expect(keys.mock.calls.some((c) => String(c[0]).includes("same key"))).toBe(false);
    keys.mockRestore();
  });
```
*(Ensure `within` is imported from `@testing-library/react` in `App.test.tsx`.)*

- [ ] **Step 2: Update `REQ-UI-154` in `docs/specs/ui/spec.md` (lines 3195–3226)**

Replace lines 3195–3226 of `docs/specs/ui/spec.md` with:
```markdown
### REQ-UI-154: Global top search bar and spotlight
The shell SHALL display a persistent search trigger at the top of every page after login: a slim sticky search bar inside a `search` landmark (`z-20`) above `<main>` on desktop (`md+`) showing the platform shortcut hint (`⌘K` or `Ctrl K`), and a `"Search"` icon button inside the mobile top header (`< md`). Clicking either trigger OR pressing Ctrl+K or Cmd+K on any page (preventing the browser's own action, even while another field has focus) SHALL open a centered `"Search"` spotlight dialog whose search input has focus, and SHALL close it on Escape. The spotlight SHALL default to the currently active project and provide a segmented scope toggle (`<current project>` | `All projects`) when more than one project is configured, lazily loading remaining projects with bounded concurrency only when `All projects` is chosen. It SHALL progressively index and search up to 25 results across Beads (excluding merge gates), Bugs, Milestones, Requirements (`REQ-*`), Test cases, Changes, and Mockups using multi-token case-insensitive matching across ID, title, and metadata (assignee, labels, capabilities, linked REQs/bugs), ranked by exact ID, then ID prefix, then open/active before closed/removed/archived, then primary ID/title match before metadata match, then current project before other projects, then natural ID order. Type filter chips (`All`, `Beads`, `Bugs`, `Milestones`, `REQs`, `Tests`, `Changes`, `Mockups`) SHALL show live match counts when a query is entered and SHALL allow empty-query browsing of open/active items when a specific category chip is selected. ArrowDown and ArrowUp SHALL move selection, Enter or click SHALL close the spotlight, update the remembered project when crossing projects, and navigate to the object's canonical page (`/beads/<project>/<id>`, `/milestones/<project>/<id>`, `/requirements/matrix?project=<project>&req=<id>`, `/tests/<project>/<id>`, `/requirements/changes/<folder>?project=<project>`, or `/requirements/mockups?project=<project>&mockup=<capability>/<date>`). Loaded project data SHALL be cached until "Refresh data" (REQ-UI-096). Optional per-project sources (`requirements`, `changes`, `mockups`, `qa/cases`) SHALL degrade silently on error; IF a project's beads request or the project list fails, THEN the spotlight SHALL show `"Could not load <project>"` or `"Could not load projects"` while keeping all other healthy results usable.

#### Scenario: Open from top bar or Ctrl+K and navigate by entity type
- GIVEN project `alpha` with bead `a-1`, bug `a-2`, milestone `m-1`, requirement `REQ-AUTH-1`, test case `tc-login-1`, change `2026-12-20-login`, and mockup `login/2026-12-20`
- WHEN the user clicks the top search bar (or presses Ctrl+K), searches each object, and presses Enter
- THEN each navigates directly to its canonical route and closes the spotlight

#### Scenario: Current project default with lazy All projects toggle
- GIVEN projects `alpha` (current) and `beta`
- WHEN the user opens Search and types a query matching an item in `beta`
- THEN `beta` is not fetched until the user switches scope to `All projects`, after which `beta`'s results appear with a `beta` badge

#### Scenario: Exact id first and open before closed
- GIVEN closed bead `x-1`, open bead `x-10`, and open bead `y-1` mentioning `x-1`
- WHEN the user types `x-1`
- THEN `x-1` ranks first, followed by `x-10`, then `y-1`

#### Scenario: Category chip browsing with empty query
- GIVEN the spotlight is open with an empty query
- WHEN the user clicks the `Bugs` or `Milestones` chip
- THEN up to 25 active items of that category are listed immediately

#### Scenario: One project fails while optional sources degrade silently
- GIVEN projects `alpha` (without `gin-qa`) and `beta` (whose beads request fails)
- WHEN the user toggles `All projects` and searches for an item in `alpha`
- THEN `alpha`'s item is listed, no error banner is shown for missing `gin-qa`, and the spotlight shows `"Could not load beta"`

#### Scenario: Cached until Refresh
- GIVEN the spotlight was opened once for `alpha`
- WHEN the user reopens it, then clicks `"Refresh data"` and opens it once more
- THEN the second opening reuses cached data and the third opening fetches fresh data
```

- [ ] **Step 3: Run full verification suite**

Run all checks:
1. `pnpm -C frontend exec vitest --run --configLoader native src/features/jump/ src/app/Layout.test.tsx src/app/App.test.tsx`
2. `pnpm -C frontend exec tsc --noEmit -p tsconfig.app.json`
3. `pnpm -C frontend lint`
4. Verify zero `style-guard` hits in any added/modified file under `src/features/jump/` and `src/app/Layout.tsx`.
Expected: All tests PASS, 0 TypeScript errors, 0 ESLint errors, 0 style-guard violations in touched files.
