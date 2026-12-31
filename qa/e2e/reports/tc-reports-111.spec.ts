// TC: TC-REPORTS-111@84f60697
import { test, expect } from '../evidence';
import { burndownBody, stubReports, teamBody } from '../support/reports';

test('TC-REPORTS-111: Burndown section states (REQ-REPORTS-050)', async ({ page, ev }) => {
  await page.addInitScript(() => window.localStorage.setItem('gin-console.email', 'qa@example.com'));
  await page.setViewportSize({ width: 1280, height: 900 });

  let mode: 'empty-beta' | 'pre-start' | 'zero-scope' | 'retry' | 'late' = 'empty-beta';
  let retryCount = 0;
  let releaseAlpha: () => void = () => undefined;
  let alphaHeld = new Promise<void>((resolve) => { releaseAlpha = resolve; });

  await stubReports(page, { projects: ['alpha', 'beta'] });
  await page.route('**/api/reports/team**', (route) => {
    const project = new URL(route.request().url()).searchParams.get('project') ?? 'alpha';
    if (project === 'beta' && mode === 'empty-beta') {
      return route.fulfill({ json: { ...teamBody('beta', { periodDays: 30 }), milestones: [], milestone: null } });
    }
    return route.fulfill({ json: teamBody(project, { milestone: 'm2' }) });
  });
  await page.route('**/api/reports/burndown**', async (route) => {
    const project = new URL(route.request().url()).searchParams.get('project') ?? 'alpha';
    if (mode === 'empty-beta') {
      return route.fulfill({
        json: burndownBody(project, {
          project_start: null,
          project_end: null,
          summary: {
            scope_points: 0, scope_at_start: 0, burned_points: 0, remaining_points: 0,
            working_days: 0, elapsed_days: 0, days_left: 0,
            burn_rate: null, needed_rate: null, forecast_finish: null, overflow_days: 0,
          },
          series: [],
          milestones: [],
        }),
      });
    }
    if (mode === 'pre-start') {
      return route.fulfill({
        json: burndownBody('alpha', {
          today: '2026-12-31',
          project_start: '2027-01-11',
          project_end: '2027-01-29',
          summary: {
            scope_points: 40, scope_at_start: 40, burned_points: 0, remaining_points: 40,
            working_days: 15, elapsed_days: 0, days_left: 15,
            burn_rate: null, needed_rate: 2.67, forecast_finish: null, overflow_days: 0,
          },
          series: [],
          milestones: [
            {
              id: 'm1', title: 'Kickoff', status: 'planned',
              start: '2027-01-11', end: '2027-01-29', closed_on: null,
              scope_points: 40, burned_points: 0, remaining_points: 40, unestimated_epics: 0,
              projected_burn: null, projected_remaining_at_end: null,
            },
          ],
        }),
      });
    }
    if (mode === 'zero-scope') {
      return route.fulfill({
        json: burndownBody('alpha', {
          summary: {
            scope_points: 0, scope_at_start: 0, burned_points: 0, remaining_points: 0,
            working_days: 20, elapsed_days: 5, days_left: 15,
            burn_rate: 0, needed_rate: null, forecast_finish: null, overflow_days: 0,
          },
          series: [{ day: '2026-11-02', scope_points: 0, burned_points: 0, remaining_points: 0 }],
          milestones: [
            {
              id: 'm2', title: 'Second', status: 'active',
              start: '2026-11-02', end: '2026-11-27', closed_on: null,
              scope_points: 0, burned_points: 0, remaining_points: 0, unestimated_epics: 2,
              projected_burn: null, projected_remaining_at_end: 0,
            },
          ],
          unestimated_epics: 2,
        }),
      });
    }
    if (mode === 'retry') {
      retryCount += 1;
      if (retryCount === 1) {
        return route.fulfill({ status: 502, json: { error: 'snapshot unreadable' } });
      }
      return route.fulfill({
        json: burndownBody('alpha', {
          summary: { scope_points: 200, scope_at_start: 180, burned_points: 70, remaining_points: 130 },
        }),
      });
    }
    // mode === 'late'
    if (project === 'alpha') {
      await alphaHeld;
      return route.fulfill({
        json: burndownBody('alpha', {
          summary: { scope_points: 99, scope_at_start: 99, burned_points: 10, remaining_points: 89 },
        }),
      });
    }
    return route.fulfill({
      json: burndownBody('beta', {
        summary: { scope_points: 55, scope_at_start: 55, burned_points: 25, remaining_points: 30 },
      }),
    });
  });

  const panel = page.getByRole('region', { name: 'Burndown', exact: true });

  await ev.step('1. Open `/reports/burndown?project=beta` with empty milestones', async () => {
    mode = 'empty-beta';
    await page.goto('/reports/burndown?project=beta');
    await expect(panel.getByRole('heading', { level: 2, name: 'beta has no milestones yet' })).toBeVisible();
    await expect(panel.getByText('gin milestone create')).toBeVisible();
    await expect(panel.getByRole('button', { name: /Copy/ })).toBeVisible();
  });

  await ev.step('2. Open `/reports/burndown?project=alpha` before `project_start`', async () => {
    mode = 'pre-start';
    await page.goto('/reports/burndown?project=alpha');
    await expect(panel.getByText('Starts 11 Jan 2027', { exact: true })).toBeVisible();
    await expect(panel.getByRole('group', { name: 'Key figures' }).getByText('40 pts', { exact: true }).first()).toBeVisible();
    await expect(panel.getByRole('heading', { level: 3, name: 'Milestones & forecast' })).toBeVisible();
  });

  await ev.step('3. Open `/reports/burndown?project=alpha` with zero estimated points', async () => {
    mode = 'zero-scope';
    await page.goto('/reports/burndown?project=alpha');
    await expect(panel.getByText('No estimated points yet', { exact: true })).toBeVisible();
    await expect(panel.getByRole('group', { name: 'Key figures' })).toBeVisible();
    await expect(panel.getByRole('heading', { level: 3, name: 'Milestones & forecast' })).toBeVisible();
  });

  await ev.step('4. Open `/reports/burndown?project=alpha` when the first request returns 502, then click Retry', async () => {
    mode = 'retry';
    retryCount = 0;
    await page.goto('/reports/burndown?project=alpha');
    await expect(panel.getByText('The burndown report could not be loaded')).toBeVisible();
    await panel.getByRole('button', { name: 'Retry' }).click();
    await expect(panel.getByRole('group', { name: 'Key figures' }).getByText('200 pts', { exact: true })).toBeVisible();
  });

  await ev.step('5. Open `/reports/burndown?project=alpha` while `alpha`\'s request is held, switch to `beta`, then release `alpha`\'s response', async () => {
    mode = 'late';
    alphaHeld = new Promise<void>((resolve) => { releaseAlpha = resolve; });
    await page.goto('/reports/burndown?project=alpha');
    await expect(panel.getByText('Loading burndown…')).toBeVisible();

    await page.getByRole('button', { name: /alpha/ }).first().click();
    await page.getByRole('list', { name: 'Projects' }).getByRole('button', { name: 'beta', exact: true }).click();
    await expect(page).toHaveURL(/project=beta/);
    await expect(panel.getByRole('group', { name: 'Key figures' }).getByText('55 pts', { exact: true })).toBeVisible();

    const late = page.waitForResponse((r) => r.url().includes('/api/reports/burndown') && r.url().includes('project=alpha'));
    releaseAlpha();
    await late;
    await expect(panel.getByRole('group', { name: 'Key figures' }).getByText('55 pts', { exact: true })).toBeVisible();
    await expect(panel.getByText('99 pts', { exact: true })).toHaveCount(0);
  });
});
