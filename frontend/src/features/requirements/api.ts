import { field, isFiniteNumber, isString, isStringOrNull } from "@/lib/guards";
import { apiFetch } from "@/app/session";

export type Cause = "outdated" | "schema";
export type Status = "failing" | "building" | "unknown" | "covered" | "untested";
export type SignoffState = "none" | "waived" | "current" | "changed" | "unknown version";
export type MilestoneLink = { id: string; title: string };
export type Signoff = { state: SignoffState; actor: string | null; at: string | null; change: string | null; evidence: string | null; source: string | null };
export type BeadRef = { id: string; title: string; status: string; assignee?: string | null };
export type CaseRef = { id: string; effective_result: string };
export type ChangeRef = { folder: string; change: string; epic: string | null; op: string; archived: string | null };
export type Requirement = {
  id: string;
  title: string;
  capability: string;
  state: "living" | "proposed" | "removed";
  status: Status | null;
  reasons: string[];
  signoff: Signoff;
  changes: ChangeRef[];
  beads: BeadRef[] | null;
  cases: CaseRef[] | null;
  tests: string[];
  milestones?: MilestoneLink[];
  assignees?: string[];
};
export type RequirementList = { layout: string; requirements: Requirement[]; warnings: string[]; skipped: string[]; snapshot_unavailable?: boolean };
export type Scenario = { title: string; given: string[]; when: string[]; then: string[] };
export type Scenarios = { id: string; title: string; source: string | null; scenarios: Scenario[] };
export type ChangeFolder = {
  folder: string;
  change: string;
  title: string;
  epic: string | null;
  archived: string | null;
  milestone?: MilestoneLink | null;
  assignee?: string | null;
};
export type ChangeRow = ChangeFolder & { signoff: Signoff | null; added: number | null; modified: number | null; removed: number | null };
export type ChangeList = { changes: ChangeRow[]; error: string | null; cause: Cause | null; snapshot_unavailable?: boolean };
export type ChangeContent = ChangeFolder & { files: Record<string, string> };
export type Mockup = { capability: string; date: string; confirmed: string; confirmed_by: string | null; description: string; html: string[]; images: string[]; requirements: string[]; grant: string | null };
export type MockupList = { mockups: Mockup[] };

export class RequirementsFailure extends Error {
  readonly kind: Cause | null;
  readonly status: number;
  constructor(message: string, status: number, kind: Cause | null = null) {
    super(message);
    this.status = status;
    this.kind = kind;
  }
}

const isObject = (value: unknown): value is object => typeof value === "object" && value !== null;
const isNumberOrNull = (value: unknown): value is number | null => value === null || isFiniteNumber(value);
const CAUSES: readonly Cause[] = ["outdated", "schema"];
const STATES: readonly Requirement["state"][] = ["living", "proposed", "removed"];
const STATUS_VALUES: readonly Status[] = ["failing", "building", "unknown", "covered", "untested"];
const SIGNOFF_STATES: readonly SignoffState[] = ["none", "waived", "current", "changed", "unknown version"];

function parseArray<T>(value: unknown, parseItem: (item: unknown) => T | null): T[] | null {
  if (!Array.isArray(value)) return null;
  const out: T[] = [];
  for (const item of value) {
    const parsed = parseItem(item);
    if (parsed === null) return null;
    out.push(parsed);
  }
  return out;
}

const parseOptionalArray = <T>(value: unknown, parseItem: (item: unknown) => T | null): T[] | null =>
  value === undefined ? [] : parseArray(value, parseItem);

const parseString = (value: unknown): string | null => (isString(value) ? value : null);
const parseOptionalBool = (value: unknown): boolean | null => (value === undefined ? false : typeof value === "boolean" ? value : null);

function parseOptionalStringOrNull(value: unknown): { ok: true; value: string | null } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, value: null };
  return typeof value === "string" ? { ok: true, value } : { ok: false };
}

function parseMilestoneLink(value: unknown): MilestoneLink | null {
  if (!isObject(value)) return null;
  const id = field(value, "id");
  const title = field(value, "title");
  return typeof id === "string" && typeof title === "string" ? { id, title } : null;
}

function parseOptionalMilestoneLink(value: unknown): { ok: true; value: MilestoneLink | null } | { ok: false } {
  if (value === undefined || value === null) return { ok: true, value: null };
  const parsed = parseMilestoneLink(value);
  return parsed === null ? { ok: false } : { ok: true, value: parsed };
}

function parseSignoff(value: unknown): Signoff | null {
  if (!isObject(value)) return null;
  const state = SIGNOFF_STATES.find((item) => item === field(value, "state"));
  const actor = field(value, "actor");
  const at = field(value, "at");
  const change = field(value, "change");
  const evidence = field(value, "evidence");
  const source = field(value, "source");
  if (
    state === undefined ||
    !isStringOrNull(actor) ||
    !isStringOrNull(at) ||
    !isStringOrNull(change) ||
    !isStringOrNull(evidence) ||
    !isStringOrNull(source)
  ) {
    return null;
  }
  return { state, actor, at, change, evidence, source };
}

function parseBead(value: unknown): BeadRef | null {
  if (!isObject(value)) return null;
  const id = field(value, "id");
  const title = field(value, "title");
  const status = field(value, "status");
  const assignee = parseOptionalStringOrNull(field(value, "assignee"));
  if (typeof id !== "string" || typeof title !== "string" || typeof status !== "string" || !assignee.ok) return null;
  return { id, title, status, assignee: assignee.value };
}

function parseCase(value: unknown): CaseRef | null {
  if (!isObject(value)) return null;
  const id = field(value, "id");
  const effective_result = field(value, "effective_result");
  return typeof id === "string" && typeof effective_result === "string" ? { id, effective_result } : null;
}

function parseChangeRef(value: unknown): ChangeRef | null {
  if (!isObject(value)) return null;
  const folder = field(value, "folder");
  const change = field(value, "change");
  const op = field(value, "op");
  const epic = field(value, "epic");
  const archived = field(value, "archived");
  if (
    typeof folder !== "string" ||
    typeof change !== "string" ||
    typeof op !== "string" ||
    !isStringOrNull(epic) ||
    !isStringOrNull(archived)
  ) {
    return null;
  }
  return { folder, change, epic, op, archived };
}

function parseRequirement(value: unknown): Requirement | null {
  if (!isObject(value)) return null;
  const id = field(value, "id");
  const title = field(value, "title");
  const capability = field(value, "capability");
  const state = STATES.find((item) => item === field(value, "state"));
  const rawStatus = field(value, "status");
  const status = rawStatus === null ? null : (STATUS_VALUES.find((item) => item === rawStatus) ?? undefined);
  const reasons = parseArray(field(value, "reasons"), parseString);
  const signoff = parseSignoff(field(value, "signoff"));
  const changes = parseArray(field(value, "changes"), parseChangeRef);
  const rawBeads = field(value, "beads");
  const beads = rawBeads === null ? null : parseArray(rawBeads, parseBead);
  const rawCases = field(value, "cases");
  const cases = rawCases === null ? null : parseArray(rawCases, parseCase);
  const tests = parseArray(field(value, "tests"), parseString);
  const milestones = parseOptionalArray(field(value, "milestones"), parseMilestoneLink);
  const assignees = parseOptionalArray(field(value, "assignees"), parseString);
  if (
    typeof id !== "string" ||
    typeof title !== "string" ||
    typeof capability !== "string" ||
    state === undefined ||
    status === undefined ||
    reasons === null ||
    signoff === null ||
    changes === null ||
    (rawBeads !== null && beads === null) ||
    (rawCases !== null && cases === null) ||
    tests === null ||
    milestones === null ||
    assignees === null
  ) {
    return null;
  }
  return { id, title, capability, state, status, reasons, signoff, changes, beads, cases, tests, milestones, assignees };
}

function parseList(value: unknown): RequirementList | null {
  if (!isObject(value)) return null;
  const layout = field(value, "layout");
  const requirements = parseArray(field(value, "requirements"), parseRequirement);
  const warnings = parseArray(field(value, "warnings"), parseString);
  const skipped = parseArray(field(value, "skipped"), parseString);
  const snapshot_unavailable = parseOptionalBool(field(value, "snapshot_unavailable"));
  if (typeof layout !== "string" || requirements === null || warnings === null || skipped === null || snapshot_unavailable === null) return null;
  return { layout, requirements, warnings, skipped, snapshot_unavailable };
}

function parseScenario(value: unknown): Scenario | null {
  if (!isObject(value)) return null;
  const title = field(value, "title");
  const given = parseArray(field(value, "given"), parseString);
  const when = parseArray(field(value, "when"), parseString);
  const then = parseArray(field(value, "then"), parseString);
  return typeof title === "string" && given !== null && when !== null && then !== null ? { title, given, when, then } : null;
}

function parseScenarios(value: unknown): Scenarios | null {
  if (!isObject(value)) return null;
  const id = field(value, "id");
  const title = field(value, "title");
  const source = field(value, "source");
  const scenarios = parseArray(field(value, "scenarios"), parseScenario);
  return typeof id === "string" && typeof title === "string" && isStringOrNull(source) && scenarios !== null ? { id, title, source, scenarios } : null;
}

function parseFolder(value: unknown): ChangeFolder | null {
  if (!isObject(value)) return null;
  const folder = field(value, "folder");
  const change = field(value, "change");
  const title = field(value, "title");
  const epic = field(value, "epic");
  const archived = field(value, "archived");
  const milestone = parseOptionalMilestoneLink(field(value, "milestone"));
  const assignee = parseOptionalStringOrNull(field(value, "assignee"));
  if (
    typeof folder !== "string" ||
    typeof change !== "string" ||
    typeof title !== "string" ||
    !isStringOrNull(epic) ||
    !isStringOrNull(archived) ||
    !milestone.ok ||
    !assignee.ok
  ) {
    return null;
  }
  return { folder, change, title, epic, archived, milestone: milestone.value, assignee: assignee.value };
}

function parseChangeRow(value: unknown): ChangeRow | null {
  const base = parseFolder(value);
  if (base === null || !isObject(value)) return null;
  const rawSignoff = field(value, "signoff");
  const signoff = rawSignoff === null ? null : parseSignoff(rawSignoff);
  const added = field(value, "added");
  const modified = field(value, "modified");
  const removed = field(value, "removed");
  if ((rawSignoff !== null && signoff === null) || !isNumberOrNull(added) || !isNumberOrNull(modified) || !isNumberOrNull(removed)) return null;
  return { ...base, signoff, added, modified, removed };
}

function parseChanges(value: unknown): ChangeList | null {
  if (!isObject(value)) return null;
  const changes = parseArray(field(value, "changes"), parseChangeRow);
  const error = field(value, "error");
  const rawCause = field(value, "cause");
  const cause = rawCause === null ? null : (CAUSES.find((item) => item === rawCause) ?? undefined);
  const snapshot_unavailable = parseOptionalBool(field(value, "snapshot_unavailable"));
  if (changes === null || !isStringOrNull(error) || cause === undefined || snapshot_unavailable === null) return null;
  return { changes, error, cause, snapshot_unavailable };
}

function parseFiles(value: unknown): Record<string, string> | null {
  if (!isObject(value) || Array.isArray(value)) return null;
  const out: Record<string, string> = {};
  for (const [key, item] of Object.entries(value)) {
    if (typeof item !== "string") return null;
    out[key] = item;
  }
  return out;
}

function parseContent(value: unknown): ChangeContent | null {
  const base = parseFolder(value);
  if (base === null || !isObject(value)) return null;
  const files = parseFiles(field(value, "files"));
  return files === null ? null : { ...base, files };
}

function parseMockup(value: unknown): Mockup | null {
  if (!isObject(value)) return null;
  const capability = field(value, "capability");
  const date = field(value, "date");
  const confirmed = field(value, "confirmed");
  const description = field(value, "description");
  const confirmed_by = field(value, "confirmed_by");
  const grant = parseOptionalStringOrNull(field(value, "grant"));
  const html = parseArray(field(value, "html"), parseString);
  const images = parseArray(field(value, "images"), parseString);
  const requirements = parseArray(field(value, "requirements"), parseString);
  if (
    typeof capability !== "string" ||
    typeof date !== "string" ||
    typeof confirmed !== "string" ||
    typeof description !== "string" ||
    !isStringOrNull(confirmed_by) ||
    !grant.ok ||
    html === null ||
    images === null ||
    requirements === null
  ) {
    return null;
  }
  return { capability, date, confirmed, confirmed_by, description, html, images, requirements, grant: grant.value };
}

function parseMockups(value: unknown): MockupList | null {
  if (!isObject(value)) return null;
  const mockups = parseArray(field(value, "mockups"), parseMockup);
  return mockups === null ? null : { mockups };
}

async function get<T>(path: string, parse: (value: unknown) => T | null): Promise<T> {
  const response = await apiFetch(path);
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = isObject(body) ? field(body, "error") : null;
    const cause = isObject(body) ? field(body, "cause") : null;
    throw new RequirementsFailure(
      typeof error === "string" ? error : `The server answered ${response.status}`,
      response.status,
      cause === "outdated" || cause === "schema" ? cause : null,
    );
  }
  const parsed = parse(body);
  if (parsed === null) throw new RequirementsFailure("unexpected response", response.status);
  return parsed;
}

const enc = encodeURIComponent;
export const fetchRequirements = (project: string) => get(`/api/requirements?project=${enc(project)}`, parseList);
export const fetchScenarios = (project: string, id: string) => get(`/api/requirements/reqs/${enc(project)}/${enc(id)}`, parseScenarios);
export const fetchChanges = (project: string) => get(`/api/requirements/changes?project=${enc(project)}`, parseChanges);
export const fetchChange = (project: string, folder: string) => get(`/api/requirements/changes/${enc(project)}/${enc(folder)}`, parseContent);
export const fetchMockups = (project: string) => get(`/api/requirements/mockups?project=${enc(project)}`, parseMockups);
