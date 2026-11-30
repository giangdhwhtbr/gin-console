// TC: TC-UI-057@e8e152a7
import { test, expect } from '../evidence';
import { bead, stubApi } from '../support/api';

test('TC-UI-057: Expand all and collapse all', async ({ page, ev }) => {
  // Precondition: alpha has epic e-1 with child epic e-2, which has task t-1; both collapsed.
  await stubApi(page, {
    projects: ['alpha'],
    beads: [
      bead('e-1', { title: 'Outer', issue_type: 'epic' }),
      bead('e-2', { title: 'Inner', issue_type: 'epic', parent: 'e-1' }),
      bead('t-1', { title: 'Leaf', parent: 'e-2', ready: true }),
    ],
  });
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step('1. Open `/beads?project=alpha&milestone=all`', async () => {
    await page.goto('/beads?project=alpha&milestone=all');
    await expect(page.locator('[data-id="e-1"]')).toBeVisible();
    await expect(page.locator('[data-id="e-2"]')).toHaveCount(0);
  });

  await ev.step('2. Click "Expand all"', async () => {
    await page.getByRole('button', { name: 'Expand all' }).click();
    await expect(page.getByRole('button', { name: 'Collapse e-1' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Collapse e-2' })).toBeVisible();
    await expect(page.locator('[data-id="t-1"]')).toBeVisible();
  });

  await ev.step('3. Click "Collapse all"', async () => {
    await page.getByRole('button', { name: 'Collapse all' }).click();
    await expect(page.locator('[data-id="e-1"]')).toBeVisible();
    await expect(page.locator('[data-id="e-2"]')).toHaveCount(0);
    await expect(page.locator('[data-id="t-1"]')).toHaveCount(0);
  });
});
