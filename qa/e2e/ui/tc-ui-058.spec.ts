// TC: TC-UI-058@6dad5d81
import { test, expect } from '../evidence';
import { bead, stubApi } from '../support/api';

test('TC-UI-058: Epic progress', async ({ page, ev }) => {
  // Precondition: alpha has epic e-1 with 5 tracks, of which 3 are closed.
  const tracks = [1, 2, 3, 4, 5].map((n) =>
    bead(`t-${n}`, n <= 3 ? { parent: 'e-1', status: 'closed', closed_at: '2026-10-09T00:00:00Z', track: { plan: 'p.md', number: n } } : { parent: 'e-1', ready: true, track: { plan: 'p.md', number: n } }));
  await stubApi(page, { projects: ['alpha'], beads: [bead('e-1', { title: 'Checkout', issue_type: 'epic' }), ...tracks] });
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step('1. Open `/beads?project=alpha&milestone=all`', async () => {
    await page.goto('/beads?project=alpha&milestone=all');
    await expect(page.locator('[data-id="e-1"]')).toBeVisible();
  });

  await ev.step('2. Turn on "Show closed"', async () => {
    await page.getByRole('switch', { name: /Show closed/ }).check();
    const row = page.locator('[data-id="e-1"]');
    await expect(row.getByText('3/5')).toBeVisible();
    await expect(row.getByRole('img', { name: /5 tracks/ })).toBeVisible();
  });
});
