// TC: TC-UI-426@ab6d1d7f
import { test, expect } from '../evidence';
import { bead, milestoneOption, stubApi } from '../support/api';

test('TC-UI-426: The milestone hides the matches', async ({ page, ev }) => {
  // Precondition: alpha's current milestone m2 is "Checkout v2" with a-1; a-2 "Loose end" has no milestone (REQ-UI-024, REQ-UI-104).
  await stubApi(page, {
    projects: ['alpha'],
    milestoneOptions: { milestones: [milestoneOption('m2', { title: 'Checkout v2', status: 'active' })], current: 'm2' },
    beads: [bead('a-1', { title: 'Pay invoices', milestone: 'm2', ready: true }), bead('a-2', { title: 'Loose end', ready: true })],
  });
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step('1. Open `/beads?project=alpha&q=loose`', async () => {
    await page.goto('/beads?project=alpha&q=loose');
    await expect(page.getByText('No beads match.', { exact: true })).toBeVisible();
    await expect(page.getByText('Only milestone “Checkout v2” is shown. 1 bead matches outside it.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Show all milestones' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clear search' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Show closed' })).toBeVisible();
  });

  await ev.step('2. Click "Show all milestones"', async () => {
    await page.getByRole('button', { name: 'Show all milestones' }).click();
    await expect(page).toHaveURL(/[?&]milestone=all(&|$)/);
    await expect(page.locator('[data-id="a-2"]')).toBeVisible();
  });
});
