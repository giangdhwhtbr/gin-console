// TC: TC-UI-430@20730aad
import { test, expect } from '../evidence';
import { bead, stubApi } from '../support/api';

test('TC-UI-430: Title before labels', async ({ page, ev }) => {
  // Precondition: 1440px window; epic e-1 with 9 tracks (3 closed) and three labels (REQ-UI-044).
  const tracks = Array.from({ length: 9 }, (_, i) =>
    bead(`t-${i + 1}`, i < 3
      ? { parent: 'e-1', status: 'closed', closed_at: '2026-10-09T00:00:00Z', labels: [`track:${i + 1}`], track: { plan: 'p.md', number: i + 1 } }
      : { parent: 'e-1', ready: true, labels: [`track:${i + 1}`], track: { plan: 'p.md', number: i + 1 } }));
  await stubApi(page, {
    projects: ['alpha'],
    beads: [bead('e-1', { title: 'Checkout payments', issue_type: 'epic', labels: ['area:backend', 'domain:auth', 'security'] }), ...tracks],
  });
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step('1. Open `/beads?project=alpha&milestone=all&closed=1`', async () => {
    await page.goto('/beads?project=alpha&milestone=all&closed=1');
    const row = page.locator('[data-id="e-1"]');
    await expect(row.getByText('3/9')).toBeVisible();
    const link = (await row.getByRole('link', { name: 'Checkout payments' }).boundingBox())!;
    const id = (await row.getByText('e-1', { exact: true }).boundingBox())!;
    const progress = (await row.getByText('3/9').boundingBox())!;
    const label = (await row.getByText('area:backend').boundingBox())!;
    expect(Math.abs(link.y - id.y)).toBeLessThan(12);
    expect(progress.y).toBeGreaterThan(link.y + link.height - 4);
    expect(label.y).toBeGreaterThan(link.y + link.height - 4);
    expect(Math.abs(progress.y - label.y)).toBeLessThan(12);
    // the title takes at least half of the Title column
    const header = page.getByRole('tree').locator('xpath=preceding-sibling::div[1]');
    const column = (await header.getByText('State', { exact: true }).boundingBox())!.x - (await header.getByText('Title', { exact: true }).boundingBox())!.x;
    expect(link.width).toBeGreaterThanOrEqual(Math.min(column / 2, 'Checkout payments'.length * 6));
    const cell = row.locator('span[title="Checkout payments"]');
    expect((await cell.boundingBox())!.width).toBeGreaterThanOrEqual(column / 2 - 2);
  });
});
