// TC: TC-UI-428@aedfc192
import { test, expect } from '../evidence';
import { bead, stubApi } from '../support/api';

test('TC-UI-428: Long column', async ({ page, ev }) => {
  // Precondition: 1280x800 window; 49 ready, 5 in progress and 17 blocked beads, no deferred or closed bead (REQ-UI-031).
  const beads = [
    ...Array.from({ length: 49 }, (_, i) => bead(`r-${i + 1}`, { title: `Ready ${i + 1}`, ready: true })),
    ...Array.from({ length: 5 }, (_, i) => bead(`w-${i + 1}`, { title: `Working ${i + 1}`, status: 'in_progress' })),
    ...Array.from({ length: 17 }, (_, i) => bead(`b-${i + 1}`, { title: `Blocked ${i + 1}`, blocked: true, blocked_by: ['r-1'] })),
  ];
  await stubApi(page, { projects: ['alpha'], beads });
  await page.setViewportSize({ width: 1280, height: 800 });

  await ev.step('1. Open `/beads?project=alpha&milestone=all&view=board`', async () => {
    await page.goto('/beads?project=alpha&milestone=all&view=board');
    await expect(page.getByRole('region', { name: 'Ready' })).toBeVisible();
    const box = async (name: string) => (await page.getByRole('region', { name }).boundingBox())!;
    const [backlog, ready, doing, blocked, done] = [await box('Backlog'), await box('Ready'), await box('In Progress'), await box('Blocked'), await box('Done')];
    expect(Math.round(backlog.width)).toBe(128);
    expect(Math.round(done.width)).toBe(128);
    expect(ready.width).toBeGreaterThan(128);
    // Ready, In Progress and Blocked share the first line
    expect(Math.abs(doing.y - ready.y)).toBeLessThan(2);
    expect(Math.abs(blocked.y - ready.y)).toBeLessThan(2);
    for (const b of [backlog, ready, doing, blocked, done]) expect(b.height).toBeLessThanOrEqual(800);
    // Ready holds 49 cards and scrolls them inside itself
    const scrolls = await page.getByRole('region', { name: 'Ready' }).evaluate((region) =>
      [region, ...region.querySelectorAll<HTMLElement>('*')].some((el) => el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)));
    expect(scrolls).toBe(true);
    // the page does not scroll
    const page_ = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, w: window.innerHeight }));
    expect(page_.h).toBeLessThanOrEqual(page_.w);
  });
});
