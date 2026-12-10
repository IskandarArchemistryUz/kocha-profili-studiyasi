import { test, expect } from './fx';
import { readFile } from 'node:fs/promises';
test('obj: bo‘sh loyiha — xabar; binolar bilan — fayl', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.click('[data-step=eksport]');
  let got = false; page.on('download', () => { got = true; });
  await page.click('#exObj'); await expect(page.locator('.toast')).toContainText('3D hajm yoʻq'); await page.waitForTimeout(1500); expect(got).toBe(false);
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '300'); await page.fill('#rh', '240'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo'); await page.waitForTimeout(3000);
  await page.click('[data-step=eksport]');
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('#exObj')]);
  const t = await readFile((await d.path())!, 'utf8');
  expect(t).toMatch(/^v /m);
});
