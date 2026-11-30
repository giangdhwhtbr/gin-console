// TC: TC-UI-061@49f95388
import { test, expect } from '../evidence';
import { bead, stubApi } from '../support/api';

test('TC-UI-061: Two lines on a phone', async ({ page, ev }) => {
  // Preconditions: alpha has task t-1 with an assignee and comments; the window is 390px wide.
  await stubApi(page, {
    projects: ['alpha'],
    beads: [bead('t-1', { title: 'Pay invoices', assignee: 'alice', comment_count: 3, ready: true })],
  });
  await page.setViewportSize({ width: 390, height: 844 });

  await ev.step('1. Open `/beads?project=alpha&milestone=all`', async () => {
    await page.goto('/beads?project=alpha&milestone=all');
    const row = page.locator('[data-id="t-1"]');
    await expect(row).toBeVisible();
    const title = await row.getByRole('link', { name: 'Pay invoices' }).boundingBox();
    const state = await row.getByText('Ready', { exact: true }).boundingBox();
    const count = await row.getByText('3', { exact: true }).boundingBox();
    expect(title && state && count).toBeTruthy();
    expect(state!.y).toBeGreaterThanOrEqual(title!.y + title!.height - 1);
    expect(count!.y).toBeGreaterThanOrEqual(title!.y + title!.height - 1);
  });
});
