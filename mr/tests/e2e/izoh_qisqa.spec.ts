import { test, expect } from './fx';

/** 02.12 audit: uzun izohlar 2 qatorga qisqaradi, «Batafsil» bosilsa toʻliq ochiladi va qayta chizishda ochiq qoladi */
test('uzun izoh: qisqartirilgan, «Batafsil» ochadi', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '160'); await page.fill('#rh', '140'); await page.click('#rectSite');
  const more = page.locator('.clamp-more:visible').first();
  await expect(more).toBeVisible();
  const h0 = await more.evaluate(e => (e.previousElementSibling as HTMLElement).getBoundingClientRect().height);
  const n0 = await page.locator('.clamp').count();
  await more.click();
  await expect(page.locator('.clamp')).toHaveCount(n0 - 1);
  await page.click('[data-step=hajm]'); await page.click('[data-step=uchastka]');
  await expect(page.locator('.clamp')).toHaveCount(n0 - 1);
  expect(h0).toBeLessThan(40);
});
