// TC: TC-UI-059@11957777
import { test, expect } from '../evidence';
import { bead, stubApi } from '../support/api';

test('TC-UI-059: Epic with a prep task', async ({ page, ev }) => {
  // Precondition: e-1 has track t-1 (closed), track t-2 (open) and the open prep task p-1.
  await stubApi(page, {
    projects: ['alpha'],
    beads: [
      bead('e-1', { title: 'Checkout', issue_type: 'epic' }),
      bead('t-1', { title: 'Done track', parent: 'e-1', status: 'closed', closed_at: '2026-10-09T00:00:00Z', labels: ['track:1'], track: { plan: 'p.md', number: 1 } }),
      bead('t-2', { title: 'Open track', parent: 'e-1', ready: true, labels: ['track:2'], track: { plan: 'p.md', number: 2 } }),
      bead('p-1', { title: 'Mockup', parent: 'e-1', ready: true, labels: ['prep', 'prep:mockup'] }),
    ],
  });
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step('1. Open `/beads?project=alpha&milestone=all`', async () => {
    await page.goto('/beads?project=alpha&milestone=all');
    await expect(page.locator('[data-id="e-1"]')).toBeVisible();
  });

  await ev.step('2. Turn on "Show closed"', async () => {
    await page.getByRole('switch', { name: /Show closed/ }).check();
    const row = page.locator('[data-id="e-1"]');
    await expect(row.getByText('1/2')).toBeVisible();
    await expect(row.getByText('Prep 0/1')).toBeVisible();
    await expect(row.getByRole('img', { name: /2 tracks/ })).toBeVisible();
  });

  await ev.step('3. Click the open control of `e-1`', async () => {
    await page.getByRole('button', { name: 'Expand e-1' }).click();
    await expect(page.locator('[data-id="p-1"]').getByText('Prep', { exact: true })).toBeVisible();
    await expect(page.locator('[data-id="t-1"]').getByText('Prep')).toHaveCount(0);
    await expect(page.locator('[data-id="t-2"]').getByText('Prep')).toHaveCount(0);
  });
});
