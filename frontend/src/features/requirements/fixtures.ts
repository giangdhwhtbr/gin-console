import type { ChangeList, ChangeRow, Requirement, RequirementList, Signoff } from "./api";

export const signoff = (fields: Partial<Signoff> = {}): Signoff => ({ state: "none", actor: null, at: null, change: null, evidence: null, source: null, ...fields });

export const requirement = (fields: Partial<Requirement> = {}): Requirement => ({
  id: "REQ-UI-001",
  title: "A title",
  capability: "ui",
  state: "living",
  status: "covered",
  reasons: [],
  signoff: signoff(),
  changes: [],
  beads: [],
  cases: [],
  tests: [],
  milestones: [],
  assignees: [],
  ...fields,
});

export const listOf = (...requirements: Requirement[]): RequirementList => ({
  layout: "sdd",
  requirements,
  warnings: [],
  skipped: [],
  snapshot_unavailable: false,
});

export const changeRow = (fields: Partial<ChangeRow> = {}): ChangeRow => ({
  folder: "e1-login",
  change: "e1",
  title: "Login",
  epic: "e1",
  archived: null,
  milestone: null,
  assignee: null,
  signoff: signoff(),
  added: 1,
  modified: 0,
  removed: 0,
  ...fields,
});

export const changeList = (changes: ChangeRow[] = [], fields: Partial<ChangeList> = {}): ChangeList => ({
  changes,
  error: null,
  cause: null,
  snapshot_unavailable: false,
  ...fields,
});

export const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
