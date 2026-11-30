// TC: TC-UI-055@da1d5405
import { test, expect } from '../evidence';
import { bead, stubApi } from '../support/api';

test('TC-UI-055: Row content', async ({ page, ev }) => {
  // Precondition: alpha has the blocked P1 bug g-1 assigned to alice, with 2 comments.
  await page.setViewportSize({ width: 1440, height: 900 });
  await stubApi(page, {
    projects: ['alpha'],
    beads: [bead('g-1', { title: 'Crash on save', issue_type: 'bug', priority: 1, assignee: 'alice', comment_count: 2, blocked: true, blocked_by: ['g-2'] })],
  });

  await ev.step('1. Open `/beads?project=alpha&milestone=all`', async () => {
    await page.goto('/beads?project=alpha&milestone=all');
    const row = page.locator('[data-id="g-1"]');
    await expect(row).toBeVisible();
    await expect(row.getByText('g-1', { exact: true })).toBeVisible();
    await expect(row.getByRole('link', { name: 'Crash on save' })).toBeVisible();
    await expect(row.getByText('Blocked')).toBeVisible();
    await expect(row.getByText('bug', { exact: true })).toBeVisible();
    const pill = row.locator('[data-priority="1"]');
    await expect(pill).toHaveText('P1');
    expect(await pill.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
    expect(await pill.evaluate((el) => Number(getComputedStyle(el).fontWeight))).toBeGreaterThanOrEqual(600);
    await expect(row.getByText('2', { exact: true })).toBeVisible();
    await expect(row.getByText('alice')).toBeVisible();
  });
});
