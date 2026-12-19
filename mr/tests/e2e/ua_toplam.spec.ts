import { test, expect } from './fx';
// @ts-ignore
import * as fs from 'node:fs';

/** 19.12.2026 — Ukraina toʻplami: meʼyorlar reyestri ochiladi («tekshirilmagan» daraja bilan), Oʻzbekiston hujjati koʻrinmaydi */
const F = new URL('../fixtures/ua/ua-namuna.archemistry.json', import.meta.url);
test('UA loyihasi: reyestr ochiladi, ShNQ yoʻq', async ({ page }) => {
  test.setTimeout(120_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  const raw = JSON.parse(fs.readFileSync(F, 'utf8')); (raw.project ?? raw).settings.normSet = 'UA';   // faylda «intl» saqlangan — saqlangan tanlov hurmat qilinadi
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'ua.archemistry.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(raw)) });
  await page.waitForFunction(() => !!(window as any).__mr?.last?.d?.gfa, undefined, { timeout: 60_000 });
  await page.click('#kMore');
  await expect(page.locator('.drawer .rrow').first()).toBeVisible();
  await expect(page.locator('.drawer [data-lvl="tekshirilmagan"]').first()).toBeVisible();
  const text = await page.locator('.drawer').innerText();
  await expect(page.locator('#regSetChips')).toContainText('Ukraina · DBN');
  expect(text).toContain('ДБН Б.2.2-12:2019');
  expect(text).not.toMatch(/ShNQ|SanQvaN|QMQ/);
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/ua_reyestr.png` });
  expect(errs).toEqual([]);
});
