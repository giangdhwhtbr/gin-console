// TC: TC-UI-431@2cea0e06
import { test, expect } from '../evidence';
import { bead, stubApi } from '../support/api';

test('TC-UI-431: One tab stop per row', async ({ page, ev }) => {
  // Precondition: 1280px window; the open epic e-1 with its task t-1; focus on "Collapse all" (REQ-UI-147).
  await stubApi(page, {
    projects: ['alpha'],
    beads: [bead('e-1', { title: 'Checkout', issue_type: 'epic' }), bead('t-1', { title: 'Pay invoices', parent: 'e-1', ready: true })],
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/beads?project=alpha&milestone=all');
  await page.getByRole('button', { name: 'Expand all' }).click();
  await expect(page.locator('[data-id="t-1"]')).toBeVisible();
  await page.getByRole('button', { name: 'Collapse all' }).focus();
  await expect(page.getByRole('button', { name: 'Collapse all' })).toBeFocused();
  const inTree = () => page.evaluate(() => !!document.activeElement?.closest('[role="tree"]'));

  await ev.step('1. Press Tab', async () => {
    await page.keyboard.press('Tab');
    await expect(page.getByRole('treeitem').locator('xpath=.')).not.toHaveCount(0);
    expect(await page.evaluate(() => document.activeElement?.getAttribute('role'))).toBe('treeitem');
  });

  await ev.step('2. Press Tab', async () => {
    await page.keyboard.press('Tab');
    expect(await inTree()).toBe(false);
  });
});
