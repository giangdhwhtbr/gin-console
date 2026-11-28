// TC: TC-COST-028@5593d88a
import { test, expect } from '../evidence';
import { E12, PROJECT } from '../support/lanes';
import { openEpicStubs } from '../support/epic';
import { figures, stubCost } from '../support/cost';

test('TC-COST-028: Error on the Cost tab only (REQ-COST-008)', async ({ page, ev }) => {
  // Precondition: the cost request of ex-e12 answers 502 with error boom, then 200.
  await openEpicStubs(page);
  let failing = true;
  await stubCost(page, PROJECT, {});
  await page.route(`**/api/cost/${PROJECT}/${E12}`, (route) =>
    failing ? route.fulfill({ status: 502, json: { error: 'boom' } }) : route.fulfill({ json: figures(E12) }),
  );
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step(`1. Open /beads/${PROJECT}/${E12}?tab=cost`, async () => {
    await page.goto(`/beads/${PROJECT}/${E12}?tab=cost`);
    await expect(page.getByText('boom')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  });

  await ev.step('2. Choose the tab "Overview"', async () => {
    await page.getByRole('tab', { name: 'Overview' }).click();
    await expect(page.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('region', { name: 'Tracks' })).toBeVisible();
    // the failure stays on the Cost tab: Overview shows no error
    await expect(page.getByText('boom')).toHaveCount(0);
  });

  await ev.step('3. Choose the tab "Cost" and press "Try again" once the request answers 200', async () => {
    failing = false;
    await page.getByRole('tab', { name: 'Cost' }).click();
    const retry = page.getByRole('button', { name: 'Try again' });
    if (await retry.isVisible()) await retry.click();
    await expect(page.getByRole('region', { name: 'Summary' })).toContainText('1.2M');
  });
});
