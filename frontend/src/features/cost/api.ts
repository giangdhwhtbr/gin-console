import { apiFetch } from "@/app/session";
import { field, isFiniteNumber, isString, isStringOrNull } from "@/lib/guards";

export type Tokens = { input: number; cache_creation: number; cache_read: number; output: number; total: number };
export type EpicCost = {
  epic: string;
  sessions: { bound: number; read: number; missing: string[] };
  totals: { main: Tokens; subagents: Tokens; main_requests: number; subagent_requests: number; median_context: number | null; main_share: number | null };
  stages: { stage: string; main: Tokens; subagents: Tokens; main_requests: number; median_context: number | null }[];
  subagents: { agent_type: string; model: string; stage: string; tokens: Tokens; requests: number }[];
  unassigned: number;
  reopened: number;
  problems: string[];
};

const isObject = (value: unknown): value is object => typeof value === "object" && value !== null;
const every = (value: unknown, check: (item: unknown) => boolean) => Array.isArray(value) && value.every(check);
const has = (value: object, keys: readonly string[], check: (item: unknown) => boolean) => keys.every((key) => check(field(value, key)));
const isNumberOrNull = (value: unknown) => value === null || isFiniteNumber(value);
const isTokens = (value: unknown) => isObject(value) && has(value, ["input", "cache_creation", "cache_read", "output", "total"], isFiniteNumber);
const isSessions = (value: unknown) => isObject(value) && isFiniteNumber(field(value, "bound")) && isFiniteNumber(field(value, "read")) && every(field(value, "missing"), isString);
const isTotals = (value: unknown) =>
  isObject(value) &&
  has(value, ["main", "subagents"], isTokens) &&
  has(value, ["main_requests", "subagent_requests"], isFiniteNumber) &&
  has(value, ["median_context", "main_share"], isNumberOrNull);
const isStage = (value: unknown) =>
  isObject(value) && isString(field(value, "stage")) && has(value, ["main", "subagents"], isTokens) && isFiniteNumber(field(value, "main_requests")) && isNumberOrNull(field(value, "median_context"));
const isSubagent = (value: unknown) => isObject(value) && has(value, ["agent_type", "model", "stage"], isString) && isTokens(field(value, "tokens")) && isFiniteNumber(field(value, "requests"));
const isEpicCost = (value: unknown): value is EpicCost =>
  isObject(value) &&
  isString(field(value, "epic")) &&
  isSessions(field(value, "sessions")) &&
  isTotals(field(value, "totals")) &&
  every(field(value, "stages"), isStage) &&
  every(field(value, "subagents"), isSubagent) &&
  has(value, ["unassigned", "reopened"], isFiniteNumber) &&
  every(field(value, "problems"), isString);

/** REQ-COST-008: the cost of one epic; a non-OK answer throws with its `error`. */
export async function fetchEpicCost(project: string, epic: string): Promise<EpicCost> {
  const response = await apiFetch(`/api/cost/${encodeURIComponent(project)}/${encodeURIComponent(epic)}`);
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = isObject(body) ? field(body, "error") : null;
    throw new Error(isStringOrNull(error) && error !== null ? error : `The server answered ${response.status}`);
  }
  if (!isEpicCost(body)) throw new Error("Could not load the cost (unexpected response)");
  return body;
}
