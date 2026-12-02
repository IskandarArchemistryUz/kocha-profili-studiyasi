import { test, expect, rectSite } from './fx';

/** 01.12.2026: vertikal rejalashtirish varaqlari — «Relyefni tashkil etish rejasi» va «Yer massalari kartogrammasi» (Varaqlar namunasi).
 *  10-qadamga kirmasdan ham ochiladi (hisob varaq ochilganda bir marta bajariladi); relyef yoʻq — sababi yoziladi. */
const openSheet = async (page: import('@playwright/test').Page, re: RegExp) => {
  const idx = await page.evaluate(s => [...document.querySelectorAll('[data-sheet]')].findIndex(e => new RegExp(s).test(e.textContent ?? '')), re.source);
  expect(idx).toBeGreaterThanOrEqual(0); await page.locator('[data-sheet]').nth(idx).click();
};
const relief = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const ed = (window as any).__mr, n = 81, step = 10, r = (n - 1) / 2 * step, h = new Float32Array(n * n), o = ed.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), G = (x: number, y: number) => [o[0] + x / mx, o[1] + y / 111132];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = -r + i * step, y = -r + j * step; h[j * n + i] = 420 + 0.012 * x + 0.006 * y + 0.8 * Math.sin(x / 45) * Math.cos(y / 40); }
  ed.ctxMgr.current = { fetched: 1, osm: { roads: [], buildings: [], green: [], water: [], waterways: [], rails: [], trees: [] }, terrain: { n, step, radius: r, center: o, h, min: 400, max: 450 } };
  ed.store.dispatch({ type: 'addStreet', axis: [G(-100, 0), G(100, 0)], profile: 'mahalla-15' });
  ed.store.dispatch({ type: 'addBuilding', footprint: [G(20, 20), G(70, 20), G(70, 36), G(20, 36)], floors: 5 });
});

test('vertikal reja varaqlari: gorizontallar, otmetkalar, kartogramma toʻri va hajmlar jadvali', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await relief(page);
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible();
  const view = page.locator('#gxView svg');
  await openSheet(page, /Relyefni tashkil etish rejasi/);
  for (const id of ['Loyiha_gorizontallari', 'Mavjud_gorizontallar', 'Vertikal_reja_yozuvlari', 'Hajmlar_vedomosti']) await expect(view.locator(`#${id}`)).toBeAttached({ timeout: 20000 });
  await expect(page.locator('#gxView')).toContainText('Loyiha gorizontallari: har');
  await expect(page.locator('#gxView')).toContainText('‰');
  if (process.env.GX_SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.GX_SHOTS}/varaq_vertikal.png` }); }
  await openSheet(page, /Yer massalari kartogrammasi/);
  for (const id of ['Kartogramma', 'Kartogramma_jadvali', 'Qazish_shtrixi', 'Hajmlar_vedomosti']) await expect(view.locator(`#${id}`)).toBeAttached();
  await expect(page.locator('#gxView')).toContainText('Kvadrat tomoni'); await expect(page.locator('#gxView')).toContainText('4. Jami yaroqli grunt');
  // varaqdagi yigʻindi = 10-qadamdagi hajm (bitta hisob)
  const tot = await page.evaluate(() => { const r = (window as any).__mr.grd.res; return [Math.round(r.out.fill), Math.round(r.out.cut)]; });
  const sp = (v: number) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  await expect(page.locator('#gxView #Kartogramma_jadvali')).toContainText(`+${sp(tot[0])}`);
  if (process.env.GX_SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.GX_SHOTS}/varaq_kartogramma.png` }); }
});

test('vertikal reja varaqlari: relyef yoʻq — varaqda sababi yoziladi', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160);
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible();
  await openSheet(page, /Yer massalari kartogrammasi/);
  await expect(page.locator('#gxView')).toContainText('Relyef yuklanmagan');
  await expect(page.locator('#gxView svg #Kartogramma')).toHaveCount(0);
});
