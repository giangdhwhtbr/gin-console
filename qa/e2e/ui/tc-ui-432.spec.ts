// TC: TC-UI-432@d3d048e5
import { test, expect } from '../evidence';
import { bead, stubApi } from '../support/api';
import { stubDetails } from '../support/lanes';

test('TC-UI-432: Click beside the title', async ({ page, ev }) => {
  // Precondition: 1280px window; the card of t-1 has a title shorter than its line (REQ-UI-147).
  const beads = [bead('t-1', { title: 'Pay', ready: true, priority: 1 })];
  await stubApi(page, { projects: ['example'], beads });
  await stubDetails(page, beads, 'example');
  await page.setViewportSize({ width: 1280, height: 900 });

  await ev.step('1. Open `/beads?project=example&milestone=all&view=board`', async () => {
    await page.goto('/beads?project=example&milestone=all&view=board');
    await expect(page.locator('[data-card][data-id="t-1"]')).toBeVisible();
  });

  await ev.step('2. Click the line of the card of `t-1` to the right of the title link', async () => {
    const link = (await page.getByRole('link', { name: 'Pay' }).boundingBox())!;
    const card = (await page.locator('[data-card][data-id="t-1"]').boundingBox())!;
    const lineRight = link.x + link.width + 20;
    expect(lineRight).toBeLessThan(card.x + card.width - 40);
    await page.mouse.click(lineRight, link.y + link.height / 2);
    await expect(page).toHaveURL(/[?&]select=t-1(&|$)/);
    await expect(page).not.toHaveURL(/\/beads\/example\/t-1/);
  });
});
