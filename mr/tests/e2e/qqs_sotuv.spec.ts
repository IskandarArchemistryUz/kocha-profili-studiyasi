import { test, expect } from './fx';
// @ts-ignore
import * as fs from 'node:fs';

/** 11.12 (egasi): sotuvdagi QQS — 11-qadamda «QQS (sotuvdan)» qatori, katakcha sukutda yoqiq; oʻchirilsa qator yoʻqoladi va foyda oshadi */
test('11-qadam: sotuvdagi QQS — qator va katakcha', async ({ page }) => {
  test.setTimeout(180_000);
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'mu.archemistry.json', mimeType: 'application/json', buffer: fs.readFileSync('tests/fixtures/etalon/etalon-mu.archemistry.json') });
  await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.waitForFunction(() => !!(window as any).__mr.last?.d?.gfa, undefined, { timeout: 60000 });
  await page.click('[data-step=iqtisod]');
  await expect(page.locator('#feasVat')).toBeVisible({ timeout: 30000 });
  await expect(page.locator('#feasVat')).toContainText('QQS (sotuvdan)');
  await expect(page.locator('#feasVatNote')).toContainText('243-modda');
  if (process.env.QQS_SHOT) { await page.locator('#feasRes').scrollIntoViewIfNeeded(); await page.waitForTimeout(400); await page.screenshot({ path: process.env.QQS_SHOT }); }
  const f0 = await page.locator('#feasF0').innerText();
  await page.locator('#feasVatOn').click();
  await expect(page.locator('#feasVat')).toHaveCount(0);
  await expect(page.locator('#feasVatNote')).toContainText('QQS hisobga olinmagan');
  await expect(page.locator('#feasF0')).not.toHaveText(f0);
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.cost?.feas?.vatSale)).toBe(false);
});
