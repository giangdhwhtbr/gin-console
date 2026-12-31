// TC: TC-UI-436@633b27e7
import { test, expect } from '../evidence';
import { stubReports } from '../support/reports';

test('TC-UI-436: Burndown section and headline (REQ-UI-095)', async ({ page, ev }) => {
  // Precondition: alpha has a burndown report with scope 200, remaining 130, overflow 12; window is 900px wide.
  await page.addInitScript(() => window.localStorage.setItem('gin-console.email', 'qa@example.com'));
  await page.setViewportSize({ width: 900, height: 900 });
  const stub = await stubReports(page, {
    projects: ['alpha'],
    burndown: {
      summary: {
        scope_points: 200,
        scope_at_start: 180,
        burned_points: 70,
        remaining_points: 130,
        overflow_days: 12,
      },
    },
  });
  const strip = page.getByRole('navigation', { name: 'Report sections' });
  const burndownRequests = () => stub.calls.filter((u) => u.pathname === '/api/reports/burndown');

  await ev.step('1. Open `/reports/velocity?project=alpha&milestone=m2`', async () => {
    await page.goto('/reports/velocity?project=alpha&milestone=m2');
    const links = strip.getByRole('link');
    await expect(links).toHaveCount(7);
    for (const [i, name] of ['Status', 'Team', 'Delivery', 'Velocity', 'Burndown', 'Rework', 'Bugs'].entries()) {
      await expect(links.nth(i)).toContainText(name);
    }
    const burndown = strip.getByRole('link', { name: /^Burndown/ });
    await expect(burndown).toContainText('130 of 200 pts left');
    await expect(burndown.locator('svg.lucide-triangle-alert')).toHaveCount(1);
    await expect.poll(() => burndownRequests().length).toBe(1);
    expect(burndownRequests()[0].searchParams.get('project')).toBe('alpha');
  });

  await ev.step('2. Open the Burndown section', async () => {
    await strip.getByRole('link', { name: /^Burndown/ }).click();
    await expect(page).toHaveURL((u) => u.pathname + u.search === '/reports/burndown?project=alpha&milestone=m2');
    await expect(strip.getByRole('link', { name: /^Burndown/ })).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveTitle('Reports · Burndown · alpha · gin-console');
    await expect(page.getByRole('region', { name: 'Burndown', exact: true }).getByText('200 pts', { exact: true })).toBeVisible();
    expect(burndownRequests()).toHaveLength(1);
  });
});
