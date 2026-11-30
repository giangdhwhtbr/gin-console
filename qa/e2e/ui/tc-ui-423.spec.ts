// TC: TC-UI-423@0f68f45d
import { test, expect } from '../evidence';
import { bead, stubApi } from '../support/api';

test('TC-UI-423: Hierarchy order', async ({ page, ev }) => {
  // Precondition: a-2 is a P2 root bead updated yesterday, a-1 a P1 root bead updated last week (REQ-UI-024).
  const day = 86_400_000;
  await stubApi(page, {
    projects: ['alpha'],
    beads: [
      bead('a-2', { title: 'Recent P2', priority: 2, ready: true, updated_at: new Date(Date.now() - day).toISOString() }),
      bead('a-1', { title: 'Old P1', issue_type: 'bug', priority: 1, ready: true, updated_at: new Date(Date.now() - 7 * day).toISOString() }),
    ],
  });
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step('1. Open `/beads?project=alpha&milestone=all`', async () => {
    await page.goto('/beads?project=alpha&milestone=all');
    const rows = page.getByRole('treeitem');
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toHaveAttribute('data-id', 'a-1');
    await expect(rows.nth(1)).toHaveAttribute('data-id', 'a-2');
    await expect(page.locator('[data-id="a-1"]').getByText('bug', { exact: true })).toBeVisible();
    for (const [id, title, p] of [['a-1', 'Old P1', 'P1'], ['a-2', 'Recent P2', 'P2']]) {
      const row = page.locator(`[data-id="${id}"]`);
      await expect(row.getByText(id, { exact: true })).toBeVisible();
      await expect(row.getByRole('link', { name: title })).toBeVisible();
      await expect(row.getByText('Ready', { exact: true })).toBeVisible();
      await expect(row.getByText(p, { exact: true })).toBeVisible();
    }
  });
});
