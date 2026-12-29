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
