// TC: TC-COST-027@0c3ca346
import { test, expect } from '../evidence';
import { PROJECT } from '../support/lanes';
import { openEpicStubs } from '../support/epic';
import { cost, stubCost } from '../support/cost';

test('TC-COST-027: No sessions (REQ-COST-008)', async ({ page, ev }) => {
  // Precondition: the cost of ex-e3 has sessions.bound 0.
  await openEpicStubs(page);
  await stubCost(page, PROJECT, { 'ex-e3': cost('ex-e3', { sessions: { bound: 0, read: 0, missing: [] } }) });
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step(`1. Open /beads/${PROJECT}/ex-e3?tab=cost`, async () => {
    await page.goto(`/beads/${PROJECT}/ex-e3?tab=cost`);
    await expect(page.getByText('No sessions bound to this epic on this machine')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Summary' })).toHaveCount(0);
    await expect(page.getByRole('table')).toHaveCount(0);
  });
});
