// TC: TC-UI-425@0f1b0882
import { test, expect } from '../evidence';
import { bead, stubApi } from '../support/api';

test('TC-UI-425: Empty list', async ({ page, ev }) => {
  // Precondition: alpha has open beads, none titled zzz (REQ-UI-024).
  await stubApi(page, { projects: ['alpha'], beads: [bead('a-1', { title: 'Pay invoices', ready: true })] });
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step('1. Open `/beads?project=alpha&milestone=all&q=zzz`', async () => {
    await page.goto('/beads?project=alpha&milestone=all&q=zzz');
    await expect(page.getByText('No beads match.', { exact: true })).toBeVisible();
    await expect(page.getByRole('treeitem')).toHaveCount(0);
  });
});
