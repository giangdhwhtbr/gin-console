// TC: TC-UI-429@177e1ee9
import { test, expect } from '../evidence';
import { bead, stubApi } from '../support/api';

test('TC-UI-429: Columns line up', async ({ page, ev }) => {
  // Precondition: 1440px window; a P2 bug and a P2 task, both unassigned (REQ-UI-044).
  await stubApi(page, {
    projects: ['alpha'],
    beads: [
      bead('a-1', { title: 'A bug', issue_type: 'bug', priority: 2, ready: true }),
      bead('a-2', { title: 'A task', issue_type: 'task', priority: 2, ready: true }),
    ],
  });
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step('1. Open `/beads?project=alpha&milestone=all`', async () => {
    await page.goto('/beads?project=alpha&milestone=all');
    const rows = [page.locator('[data-id="a-1"]'), page.locator('[data-id="a-2"]')];
    await expect(rows[0]).toBeVisible();
    await expect(rows[1]).toBeVisible();
    await expect(rows[0].getByText('bug', { exact: true })).toBeVisible();
    await expect(rows[1].getByText('task', { exact: true })).toHaveCount(0);
    // heading x, from the (aria-hidden) header row
    const header = page.getByRole('tree').locator('xpath=preceding-sibling::div[1]');
    const x = async (text: string) => (await header.getByText(text, { exact: true }).boundingBox())!.x;
    const [hType, hP, hAssignee, hUpdated] = [await x('Type'), await x('P'), await x('Assignee'), await x('Updated')];
    const bug = (await rows[0].getByText('bug', { exact: true }).boundingBox())!;
    expect(Math.abs(bug.x - hType)).toBeLessThanOrEqual(2);
    for (const row of rows) {
      const p = (await row.locator('[data-priority]').boundingBox())!;
      expect(Math.abs(p.x - hP)).toBeLessThanOrEqual(2);
      const who = (await row.getByText('Unassigned', { exact: true }).boundingBox())!;
      expect(Math.abs(who.x - hAssignee)).toBeLessThanOrEqual(2);
      const upd = (await row.locator('span:has(> .sr-only)').filter({ hasText: /^Updated / }).boundingBox())!;
      expect(Math.abs(upd.x - hUpdated)).toBeLessThanOrEqual(2);
    }
  });
});
