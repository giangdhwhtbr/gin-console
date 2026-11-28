// TC: TC-COST-025@7347f221
import { test, expect } from '../evidence';
import { E12, PROJECT } from '../support/lanes';
import { openEpicStubs } from '../support/epic';
import { figures, stubCost } from '../support/cost';

test('TC-COST-025: Tables, sessions and notes (REQ-COST-008)', async ({ page, ev }) => {
  // Precondition: the cost of ex-e12 has stages discuss, execute and review, one subagent row, 1 of 2 sessions read (s4 missing), 3 000 unassigned and one problem.
  await openEpicStubs(page);
  await stubCost(page, PROJECT, {
    [E12]: figures(E12, { sessions: { bound: 2, read: 1, missing: ['s4'] }, unassigned: 3000, problems: ['s1.jsonl:7: not JSON'] }),
  });
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step(`1. Open /beads/${PROJECT}/${E12}?tab=cost`, async () => {
    await page.goto(`/beads/${PROJECT}/${E12}?tab=cost`);
    const stages = page.getByRole('table', { name: 'Cost by stage' });
    await expect(stages.getByRole('columnheader')).toHaveText(['Stage', 'Main', 'Subagents', 'Requests', 'Median context']);
    await expect(stages.getByRole('row', { name: /execute/ })).toContainText('999.1K');
    const agents = page.getByRole('table', { name: 'Cost by subagent' });
    await expect(agents.getByRole('columnheader')).toHaveText(['Agent', 'Model', 'Stage', 'Tokens', 'Requests']);
    await expect(agents.getByRole('row', { name: /gin:developer/ })).toContainText('12.3K');
    await expect(page.getByText('1 of 2 sessions read')).toBeVisible();
    await expect(page.getByText('not on this machine: s4')).toBeVisible();
    await expect(page.getByText('3K tokens could not be assigned to a stage of this epic')).toBeVisible();
    await expect(page.getByText('1 problem reading transcripts')).toBeVisible();
    await expect(page.getByText('s1.jsonl:7: not JSON')).toBeVisible();
  });
});
