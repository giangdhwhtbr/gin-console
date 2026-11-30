// TC: TC-UI-062@bdd693f0
import { test, expect } from '../evidence';
import { bead, stubApi } from '../support/api';

test('TC-UI-062: Row limit', async ({ page, ev }) => {
  // Precondition: alpha has 2100 root beads.
  const beads = Array.from({ length: 2100 }, (_, i) => bead(`a-${i + 1}`, { title: `Bead ${i + 1}`, ready: true }));
  await stubApi(page, { projects: ['alpha'], beads });
  await page.setViewportSize({ width: 1440, height: 900 });

  await ev.step('1. Open `/beads?project=alpha&milestone=all`', async () => {
    await page.goto('/beads?project=alpha&milestone=all');
    await expect(page.getByText('100 more not shown')).toBeVisible();
    await expect(page.getByRole('treeitem')).toHaveCount(2000);
  });
});
