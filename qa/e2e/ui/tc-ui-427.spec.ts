// TC: TC-UI-427@b828c57c
import { test, expect } from '../evidence';
import { bead, milestoneOption, stubApi } from '../support/api';

test('TC-UI-427: Nothing matches on the Board', async ({ page, ev }) => {
  // Precondition: alpha's current milestone m2 is "Checkout v2"; beads in and outside it; none matches "nomatch" (REQ-UI-024).
  await stubApi(page, {
    projects: ['alpha'],
    milestoneOptions: { milestones: [milestoneOption('m2', { title: 'Checkout v2', status: 'active' })], current: 'm2' },
    beads: [bead('a-1', { title: 'Pay invoices', milestone: 'm2', ready: true }), bead('a-2', { title: 'Loose end', ready: true })],
  });
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step('1. Open `/beads?project=alpha&view=board&closed=1&q=nomatch`', async () => {
    await page.goto('/beads?project=alpha&view=board&closed=1&q=nomatch');
    const none = page.getByText('No beads match.', { exact: true });
    await expect(none).toBeVisible();
    await expect(page.getByText('Only milestone “Checkout v2” is shown.', { exact: true })).toBeVisible();
    await expect(page.getByText(/match(es)? outside it/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Clear search' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Show all milestones' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Show closed' })).toHaveCount(0);
    // above the columns
    const columns = await page.getByRole('region', { name: 'Ready' }).boundingBox();
    const text = await none.boundingBox();
    expect(text!.y + text!.height).toBeLessThanOrEqual(columns!.y);
  });

  await ev.step('2. Click "Clear search"', async () => {
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(page.getByRole('region', { name: 'Ready' }).getByText('Pay invoices')).toBeVisible();
  });
});
