import { test, expect } from './fx';
// @ts-ignore
import * as fs from 'node:fs';

/** Eskizlar (09.12.2026): yuqori paneldagi tugma — toza eskiz, nusxa, almashtirish, asosiy, bekor qilish, qayta ochilganda asosiy eskiz */
const F = 'tests/fixtures/etalon/etalon-mu.archemistry.json';
const shot = process.env.ESKIZ_SHOT;

test('eskizlar: toza, nusxa, almashtirish, asosiy', async ({ page }) => {
  test.setTimeout(180_000);
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'mu.archemistry.json', mimeType: 'application/json', buffer: fs.readFileSync(F) });
  await expect(page).toHaveURL(/#\/p\/p_/);
  await page.waitForFunction(() => !!(window as any).__mr?.store);
  const doc = () => page.evaluate(() => { const d = (window as any).__mr.store.doc; return { n: d.buildings.length, e: (d.eskizlar ?? []).map((x: any) => x.name), act: d.eskizActive, base: d.eskizBase }; });
  const n0 = (await doc()).n; expect(n0).toBeGreaterThan(0);
  const computed = () => page.waitForFunction(() => !!(window as any).__mr.last?.d?.gfa, undefined, { timeout: 60000 });
  await computed();
  await expect(page.locator('#eskizPop')).toBeVisible();
  await expect(page.locator('#eskizPop')).toContainText('Eskizlar');
  // toza eskiz — binolar yoʻq, uchastka bor
  await page.click('#eskizPop'); await expect(page.locator('.esk-row')).toHaveCount(1);
  await page.click('#eskNew');
  let d = await doc(); expect(d.n).toBe(0); expect(d.e).toEqual(['Eskiz A', 'Eskiz B']);
  await expect(page.locator('#eskizPop')).toContainText('Eskiz B');
  // bekor qilish — A ga qaytadi, qaytarish — yana B
  await page.keyboard.press('Control+z'); d = await doc(); expect(d.n).toBe(n0); expect(d.e).toEqual([]);
  await page.keyboard.press('Control+Shift+z'); d = await doc(); expect(d.n).toBe(0);
  // A ga oʻtish va undan nusxa
  await page.click('#eskizPop'); await expect(page.locator('.esk-row')).toHaveCount(2);
  if (shot) { await page.waitForTimeout(600); } if (shot) await page.screenshot({ path: `${shot}/eskiz-menyu.png` });
  await page.locator('.esk-row').nth(0).locator('.esk-open').click();
  d = await doc(); expect(d.n).toBe(n0);
  await computed();
  await page.click('#eskizPop'); await page.click('#eskCopy');
  d = await doc(); expect(d.n).toBe(n0); expect(d.e).toHaveLength(3); expect(d.e[2]).toMatch(/^Eskiz C \(Eskiz A\)$/);
  // nusxa — asosiy qilinadi; qayta ochilganda asosiy eskiz ochiladi
  await page.click('#eskizPop'); await page.locator('.esk-row').nth(2).locator('.esk-star').click();
  await page.click('#eskizPop'); await page.locator('.esk-row').nth(1).locator('.esk-open').click();
  d = await doc(); expect(d.n).toBe(0); const base = d.base;
  await page.click('#eskizPop');
  // oxirgi hisob roʻyxatda: tark etilgan eskizlar GFA si bilan
  await expect(page.locator('.esk-row').nth(0)).toContainText('m²');
  if (shot) { await page.waitForTimeout(600); } if (shot) await page.screenshot({ path: `${shot}/eskiz-3.png` });
  await page.keyboard.press('Escape'); await expect(page.locator('.pop')).toHaveCount(0);   // Esc menyuni yopadi
  await page.evaluate(async () => { await (window as any).__mr.saver?.flush?.(); });
  await page.waitForTimeout(1200);
  await page.reload();
  await page.waitForFunction(() => !!(window as any).__mr?.store);
  d = await doc(); expect(d.act).toBe(base); expect(d.n).toBe(n0); expect(d.e).toHaveLength(3);
});
