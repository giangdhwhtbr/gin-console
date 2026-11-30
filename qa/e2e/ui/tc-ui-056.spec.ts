// TC: TC-UI-056@e00ce963
import { test, expect } from '../evidence';
import { bead, stubApi } from '../support/api';

test('TC-UI-056: Open a branch', async ({ page, ev }) => {
  // Precondition: alpha has epic e-1 with children t-1 and t-2; e-1 is collapsed.
  await stubApi(page, {
    projects: ['alpha'],
    beads: [
      bead('e-1', { title: 'Checkout', issue_type: 'epic' }),
      bead('t-1', { title: 'Pay invoices', parent: 'e-1', ready: true }),
      bead('t-2', { title: 'Send reminders', parent: 'e-1', ready: true }),
    ],
  });
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step('1. Open `/beads?project=alpha&milestone=all`', async () => {
    await page.goto('/beads?project=alpha&milestone=all');
    await expect(page.getByRole('button', { name: 'Expand e-1' })).toBeVisible();
    await expect(page.locator('[data-id="t-1"]')).toHaveCount(0);
  });

  await ev.step('2. Click the open control of `e-1`', async () => {
    await page.getByRole('button', { name: 'Expand e-1' }).click();
    await expect(page.locator('[data-id="t-1"]')).toBeVisible();
    await expect(page.locator('[data-id="t-2"]')).toBeVisible();
  });

  await ev.step('3. Click the close control of `e-1`', async () => {
    await page.getByRole('button', { name: 'Collapse e-1' }).click();
    await expect(page.locator('[data-id="t-1"]')).toHaveCount(0);
    await expect(page.locator('[data-id="t-2"]')).toHaveCount(0);
  });
});
