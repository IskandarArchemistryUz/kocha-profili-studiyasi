import { test, expect } from './fx';
// @ts-ignore
import * as fs from 'node:fs';

/** 22.12.2026 (egasi, DBN 2-toʻplam): pana (укриття) talabi har bir uy boʻyicha — 3038-VI, ст. 31 ч. 10: «понад 50 фізичних осіб» bitta uyga tegishli */
const F = new URL('../fixtures/ua/ua-namuna.archemistry.json', import.meta.url);
test('UA loyihasi: pana faqat 50 kishidan koʻp yashaydigan uyga talab qilinadi va shu uy sahnada koʻrsatiladi', async ({ page }) => {
  test.setTimeout(120_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  const raw = JSON.parse(fs.readFileSync(F, 'utf8')), P = raw.project ?? raw, [ox, oy] = P.origin as [number, number], ky = 111_320, kx = ky * Math.cos(oy * Math.PI / 180);
  // uchta alohida 5 qavatli uy, eni 12 m: ikkitasi kichik (20 m), bittasi katta (66 m)
  const uy = (id: string, x: number, y: number, w: number) => ({ id, floors: 5, nonRes: 0, use: 'turar', footprint: [[x, y], [x + w, y], [x + w, y + 12], [x, y + 12]].map(([a, b]) => [ox + a / kx, oy + b / ky]) });
  P.settings.normSet = 'UA'; P.buildings = [uy('kichik1', -60, -40, 20), uy('kichik2', 0, -40, 20), uy('katta', -50, 20, 66)];
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'ua-pana.archemistry.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(raw)) });
  await page.waitForFunction(() => !!(window as any).__mr?.last?.d?.gfa, undefined, { timeout: 60_000 });
  await page.click('#kMore');
  const rule = page.locator('.drawer [data-rule="ua-shelter-618"]');
  await expect(rule.locator('.chip')).toHaveAttribute('data-s', 'review');
  const r = await page.evaluate(() => { const x = (window as any).__mr.allRules(true).find((q: any) => q.id === 'ua-shelter-618'), d = (window as any).__mr.last.d; return { v: x.value, note: x.note, bids: x.where?.bids, pop: d.population }; });
  expect(r.bids).toEqual(['katta']);
  expect(r.v).toBeLessThan(Math.ceil(r.pop * 0.6));   // jami aholidan emas
  await rule.locator('.li').click();
  await expect(rule.locator('.rnote')).toContainText('50 kishidan koʻp yashaydigan uylar: 1 ta, qolgan koʻp kvartirali uylar: 2 ta (ularda talab yoʻq).');
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/ua_pana.png` });
  expect(errs).toEqual([]);
});
