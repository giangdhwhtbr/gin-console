import type { EpicCost, Tokens } from "./api";

export const tokens = (total: number): Tokens => ({ input: 0, cache_creation: 0, cache_read: total, output: 0, total });

export const epicCost = (fields: Partial<EpicCost> = {}): EpicCost => ({
  epic: "ex-e12",
  sessions: { bound: 2, read: 1, missing: ["s-missing"] },
  totals: { main: tokens(1_234_567), subagents: tokens(12_300), main_requests: 40, subagent_requests: 7, median_context: 45_000, main_share: 0.5 },
  stages: [
    { stage: "plan", main: tokens(200_000), subagents: tokens(0), main_requests: 10, median_context: 30_000 },
    { stage: "execute", main: tokens(1_034_567), subagents: tokens(12_300), main_requests: 30, median_context: 52_000 },
  ],
  subagents: [{ agent_type: "gin:developer", model: "claude-sonnet-5-5", stage: "execute", tokens: tokens(12_300), requests: 7 }],
  unassigned: 500,
  reopened: 2,
  problems: ["s1.jsonl:7: not JSON"],
  ...fields,
});
