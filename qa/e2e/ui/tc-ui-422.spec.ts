// TC: TC-UI-422@87c8d4a2
import { test, expect } from '../evidence';
import { E12, PROJECT } from '../support/lanes';
import { openEpicStubs } from '../support/epic';
import { figures, stubCost } from '../support/cost';

test('TC-UI-422: Cost tab (REQ-UI-119)', async ({ page, ev }) => {
  // Precondition: ex-e12 has lanes be, fe, infra and qa, and two comments.
  await openEpicStubs(page);
  const { calls } = await stubCost(page, PROJECT, { [E12]: figures(E12) });
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step(`1. Open /beads/${PROJECT}/${E12}`, async () => {
    await page.goto(`/beads/${PROJECT}/${E12}`);
    const tabs = page.getByRole('tablist', { name: 'Epic views' }).getByRole('tab');
    await expect(tabs).toHaveText(['Overview', 'Graph', 'Lanes', 'Discussion (2)', 'Cost']);
    await expect(page.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
    expect(calls).toHaveLength(0);
  });

  await ev.step('2. Choose the tab "Cost"', async () => {
    await page.getByRole('tab', { name: 'Cost' }).click();
    await expect(page).toHaveURL(`/beads/${PROJECT}/${E12}?tab=cost`);
    await expect(page.getByRole('tab', { name: 'Cost' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('region', { name: 'Summary' })).toBeVisible();
    await expect(page.getByRole('table', { name: 'Cost by stage' })).toBeVisible();
    expect(calls).toHaveLength(1);
  });
});
