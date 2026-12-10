// TC: TC-UI-115@d2bf6b91
import { test, expect } from '../evidence';
import { bead, stubApi } from '../support/api';

test('TC-UI-115: Long id', async ({ page, ev }) => {
  const id = 'ex-payments-provider-migration-and-reconciliation-2026.2.1';
  await stubApi(page, { projects: ['alpha'], beads: [bead(id, { title: 'Payments migration' })] });

  await ev.step('1. Open /beads?project=alpha&milestone=all', async () => {
    await page.goto('/beads?project=alpha&milestone=all');
    const shown = page.getByText(id, { exact: true });
    await expect(shown.first()).toBeVisible();
    await expect(shown.first()).toHaveAttribute('title', id);
    // the id reads in full, not clipped by the row
    const clipped = await shown.first().evaluate((el) => el.scrollWidth > el.clientWidth);
    expect(clipped).toBe(false);
  });
});
