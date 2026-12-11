import { test, expect } from './fx';
// @ts-ignore
import * as fs from 'node:fs';

/** 11.12 (egasi: «sukut qolsin + rezidual»): «Yerga koʻpi bilan» doim koʻrinadi — 15 % namuna marja, 1 m² ga va Toshkent auksion oʻrtachasi bilan solishtirish */
test('11-qadam: yerga koʻpi bilan — marja kiritilmasa ham', async ({ page }) => {
  test.setTimeout(180_000);
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'mu.archemistry.json', mimeType: 'application/json', buffer: fs.readFileSync('tests/fixtures/etalon/etalon-mu.archemistry.json') });
  await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.waitForFunction(() => !!(window as any).__mr.last?.d?.gfa, undefined, { timeout: 60000 });
  await page.click('[data-step=iqtisod]');
  await expect(page.locator('#feasMaxL')).toBeVisible({ timeout: 30000 });
  await expect(page.locator('#feasMaxL')).toContainText('Yerga koʻpi bilan');
  const note = page.locator('#feasMaxLNote');
  await expect(note).toContainText('15 % foyda bilan (namuna)');
  await expect(note).toContainText('mln soʻm/m²');
  await expect(note).toContainText('baravar koʻp');
  if (process.env.REZ_SHOT) { await page.locator('#feasRes').scrollIntoViewIfNeeded(); await page.waitForTimeout(400); await page.screenshot({ path: process.env.REZ_SHOT }); }
});
