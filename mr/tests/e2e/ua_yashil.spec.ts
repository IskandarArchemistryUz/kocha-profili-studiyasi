import { test, expect } from './fx';
// @ts-ignore
import * as fs from 'node:fs';

/** 22.12.2026 (egasi, DBN 2-toʻplam): kishi boshiga koʻkalamzor talabi uchastka zonasidan olinadi — ДБН Б.2.2-12:2019, табл. 8.1, додаток А */
const F = new URL('../fixtures/ua/ua-namuna.archemistry.json', import.meta.url);
test('UA loyihasi: koʻkalamzor talabi zona boʻyicha — namuna (I zona) 6, Odesaga koʻchirilsa (IV zona) 7 m²/kishi', async ({ page }) => {
  test.setTimeout(120_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  const raw = JSON.parse(fs.readFileSync(F, 'utf8')), P = raw.project ?? raw, [ox, oy] = P.origin as [number, number]; P.settings.normSet = 'UA';
  // hamma koordinatani bir xil siljitish: [uzunlik, kenglik] juftlari
  const move = (v: any, dx: number, dy: number): any => Array.isArray(v) ? (v.length === 2 && Math.abs(v[0] - ox) < 1 && Math.abs(v[1] - oy) < 1 ? [v[0] + dx, v[1] + dy] : v.map(x => move(x, dx, dy)))
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, move(x, dx, dy)])) : v;
  for (const [nom, doc, lim, zona] of [['namuna', raw, '≥ 6', 'I-zona (aralash va keng bargli oʻrmonlar)'], ['odesa', move(raw, 30.7326 - ox, 46.4775 - oy), '≥ 7', 'IV-zona (dasht)']] as const) {
    await page.goto('./');
    await page.setInputFiles('#file', { name: `ua-${nom}.archemistry.json`, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(doc)) });
    await page.waitForFunction(() => !!(window as any).__mr?.last?.d?.gfa, undefined, { timeout: 60_000 });
    await page.click('#kMore'); await page.locator('.drawer #regSet > summary').click();
    const rule = page.locator('.drawer [data-rule="ua-green-81"]');
    await expect(rule.locator('.chip')).toHaveAttribute('data-s', 'pass'); await expect(rule).toContainText(lim);
    await rule.locator('.li').click(); await expect(rule.locator('.rnote')).toContainText(zona);
    if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/ua_yashil_${nom}.png` });
  }
  expect(errs).toEqual([]);
});
