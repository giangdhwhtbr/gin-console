// TC: TC-COST-024@313739d2
import { test, expect } from '../evidence';
import { E12, PROJECT } from '../support/lanes';
import { openEpicStubs } from '../support/epic';
import { figures, stubCost } from '../support/cost';

test('TC-COST-024: Figures (REQ-COST-008)', async ({ page, ev }) => {
  // Precondition: the cost of ex-e12 has main 1 234 567, subagents 12 300, share 0.9, median context 45 000 and 2 reopens.
  await openEpicStubs(page);
  await stubCost(page, PROJECT, { [E12]: figures(E12) });
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step(`1. Open /beads/${PROJECT}/${E12}`, async () => {
    await page.goto(`/beads/${PROJECT}/${E12}`);
    await expect(page.getByRole('tab', { name: 'Overview' })).toHaveAttribute('aria-selected', 'true');
  });

  await ev.step('2. Choose the tab "Cost"', async () => {
    await page.getByRole('tab', { name: 'Cost' }).click();
    await expect(page).toHaveURL(`/beads/${PROJECT}/${E12}?tab=cost`);
    const summary = page.getByRole('region', { name: 'Summary' });
    const figure = (label: string) => summary.locator('div', { has: page.getByText(label, { exact: true }) }).last();
    await expect(figure('Main session')).toContainText('1.2M');
    await expect(figure('Subagents')).toContainText('12.3K');
    await expect(figure('Main share')).toContainText('90%');
    await expect(figure('Median context')).toContainText('45K');
    await expect(figure('Reopened')).toContainText('2');
    // a count under 1000 reads as its number, one over 1000 as K
    const stages = page.getByRole('table', { name: 'Cost by stage' });
    await expect(stages.getByRole('row', { name: /discuss/ })).toContainText('234.6K');
    await expect(stages.getByRole('row', { name: /review/ })).toContainText('950');
  });
});
