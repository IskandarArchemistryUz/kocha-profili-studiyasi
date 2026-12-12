import { test, expect } from './fx';

/** 09.12 (X1): xorijiy loyihada 11-qadam «Iqtisodiyot» ishlaydi — narx kitobi × ICP 2021 koeffitsiyenti (avval «faqat Oʻzbekiston») */
test('Olmaota: 11-qadamda TIA, narxlar × 1,37 (ICP), sotuv narxi — rasmiy statistika, soliq — OECD, dollar asosiy; Toshkentda izoh yoʻq', async ({ page }) => {
  test.setTimeout(150_000);
  await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.evaluate(() => (window as any).__mr.store.dispatch({ type: 'moveProject', origin: [76.95, 43.24], carry: false }));
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '160'); await page.fill('#rh', '140'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await page.waitForFunction(() => (window as any).__mr.store.doc.buildings.length > 0, null, { timeout: 30000 });
  await page.click('[data-step=iqtisod]');
  await expect(page.locator('#costNoUz')).toHaveCount(0);
  await expect(page.locator('#costIntl')).toContainText('× 1,37');
  await expect(page.locator('#costIntl')).toContainText('ICP 2021');
  await expect(page.locator('#tiaRes')).toBeVisible();
  const e = await page.evaluate(() => (window as any).__mr.tiaIn().t);
  expect(e.X.mid).toBeGreaterThan(0); expect(e.T.mid).toBeGreaterThan(0);
  // 09.12 (X2): sotuv narxi — Olmaota (Qozogʻiston statistika byurosi), $/m²; foyda soligʻi 20 % (OECD); summalar dollarda, soʻm — qoʻshimcha qator
  await expect(page.locator('#feasSalePlace')).toContainText('Olmaota');
  await expect(page.locator('#feasSalePlace')).toContainText('$/m²');
  await expect(page.locator('#feasTaxSrc')).toContainText('20 %');
  await expect(page.locator('#tiaX')).toContainText('$');
  await expect(page.locator('#tiaXusd')).toContainText(/soʻm/);
  await expect(page.locator('#feasPlace')).toHaveCount(0);
  await page.evaluate(() => (window as any).__mr.store.dispatch({ type: 'moveProject', origin: [69.2797, 41.3111], carry: true }));
  await page.click('[data-step=hajm]'); await page.click('[data-step=iqtisod]');
  await expect(page.locator('#costIntl')).toHaveCount(0);
  await expect(page.locator('#tiaX')).toContainText(/soʻm/); await expect(page.locator('#feasTaxSrc')).toHaveCount(0);
});
