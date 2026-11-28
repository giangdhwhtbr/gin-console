// TC: TC-COST-029@7936d45e
import { test, expect } from '../evidence';
import { E12, PROJECT } from '../support/lanes';
import { openEpicStubs } from '../support/epic';
import { figures, stubCost } from '../support/cost';

test('TC-COST-029: Cost tab at 390px (REQ-COST-008)', async ({ page, ev }) => {
  // Preconditions: ex-e12 has stage rows, subagent rows, a missing session and a long problem text; the window is 390 px wide.
  await openEpicStubs(page);
  await stubCost(page, PROJECT, {
    [E12]: figures(E12, {
      sessions: { bound: 2, read: 1, missing: ['4c9e2a7b-1d3f-4e5a-8b6c-7d8e9f0a1b2c'] },
      unassigned: 3000,
      problems: [`agent-a1b2c3d4e5f6a7b8c.jsonl:123: ${'unexpected end of the data '.repeat(8)}`],
      subagents: [{ agent_type: 'gin:developer-with-a-long-name', model: 'claude-sonnet-5-5-20261101', stage: 'orchestrate', tokens: { input: 0, cache_creation: 0, cache_read: 12_300, output: 0, total: 12_300 }, requests: 6 }],
    }),
  });
  await page.setViewportSize({ width: 390, height: 800 });

  await ev.step(`1. Open /beads/${PROJECT}/${E12}?tab=cost`, async () => {
    await page.goto(`/beads/${PROJECT}/${E12}?tab=cost`);
    await expect(page.getByRole('region', { name: 'Summary' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'Cost by stage' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'Cost by subagent' })).toBeVisible();
    const widths = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, c: document.documentElement.clientWidth }));
    expect(widths.s).toBeLessThanOrEqual(widths.c);
  });
});
