// Stubs for the Cost tab of the epic page (REQ-COST-001, REQ-COST-008): `GET /api/cost/<project>/<epic>`.
import type { Page } from '@playwright/test';
import type { Reply } from './api';

export type Tokens = { input: number; cache_creation: number; cache_read: number; output: number; total: number };
export type Cost = {
  epic: string;
  sessions: { bound: number; read: number; missing: string[] };
  totals: { main: Tokens; subagents: Tokens; main_requests: number; subagent_requests: number; median_context: number | null; main_share: number | null };
  stages: { stage: string; main: Tokens; subagents: Tokens; main_requests: number; median_context: number | null }[];
  subagents: { agent_type: string; model: string; stage: string; tokens: Tokens; requests: number }[];
  unassigned: number;
  reopened: number;
  problems: string[];
};

/** Tokens whose four parts sum to `total` (all of it in `cache_read` unless `output` is given). */
export const tokens = (total: number, output = 0): Tokens => ({ input: 0, cache_creation: 0, cache_read: total - output, output, total });

/** A cost with one bound and read session and nothing counted; `o` overrides any key. */
export const cost = (epic: string, o: Partial<Cost> = {}): Cost => ({
  epic,
  sessions: { bound: 1, read: 1, missing: [] },
  totals: { main: tokens(0), subagents: tokens(0), main_requests: 0, subagent_requests: 0, median_context: null, main_share: null },
  stages: [],
  subagents: [],
  unassigned: 0,
  reopened: 0,
  problems: [],
  ...o,
});

/** The cost of TC-COST-024: main 1 234 567, subagents 12 300, share 0.9, median context 45 000, 2 reopens; stages discuss, execute and review (main 950), one subagent row. */
export const figures = (epic: string, o: Partial<Cost> = {}): Cost =>
  cost(epic, {
    sessions: { bound: 2, read: 2, missing: [] },
    totals: { main: tokens(1_234_567, 950), subagents: tokens(12_300), main_requests: 40, subagent_requests: 6, median_context: 45_000, main_share: 0.9 },
    stages: [
      { stage: 'discuss', main: tokens(234_567), subagents: tokens(0), main_requests: 10, median_context: 30_000 },
      { stage: 'execute', main: tokens(999_050), subagents: tokens(12_300), main_requests: 28, median_context: 50_000 },
      { stage: 'review', main: tokens(950), subagents: tokens(0), main_requests: 2, median_context: 450 },
    ],
    subagents: [{ agent_type: 'gin:developer', model: 'claude-sonnet-5-5', stage: 'execute', tokens: tokens(12_300), requests: 6 }],
    reopened: 2,
    ...o,
  });

/** Answers `GET /api/cost/<project>/<epic>`; later routes win, so call it after `stubExample`. `calls` lists the requests. */
export async function stubCost(page: Page, project: string, answers: Record<string, Cost | Reply>): Promise<{ calls: URL[] }> {
  const calls: URL[] = [];
  await page.route(new RegExp(`/api/cost/${project}/[^/]+$`), async (route) => {
    const url = new URL(route.request().url());
    calls.push(url);
    const epic = decodeURIComponent(url.pathname.split('/').pop() ?? '');
    const answer = answers[epic];
    if (answer === undefined) return route.fulfill({ status: 404, json: { error: 'not found' } });
    const reply: Reply = 'body' in answer ? answer : { body: answer };
    return route.fulfill({ status: reply.status ?? 200, json: reply.body });
  });
  return { calls };
}
