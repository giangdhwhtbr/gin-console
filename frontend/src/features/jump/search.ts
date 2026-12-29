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
