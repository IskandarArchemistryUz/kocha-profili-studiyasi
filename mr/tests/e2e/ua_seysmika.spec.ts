import { test, expect } from './fx';
// @ts-ignore
import * as fs from 'node:fs';

/** Qabul testi (egasi tasdiqlagan, 22.12.2026): seysmik ball loyiha joyidan olinadi — Odesa 7, Izmayil 8, Kiyevda cheklov yoʻq;
 *  А.1-jadvalda yoʻq joyda «xaritadan aniqlang». Avval butun Ukrainada 6 ball turardi. */
const F = new URL('../fixtures/ua/ua-namuna.archemistry.json', import.meta.url);
test('UA: seysmik ball joydan — Odesa 7, Izmayil 8, Kiyevda cheklov yoʻq; jadvalda yoʻq joyda ogohlantirish', async ({ page }) => {
  test.setTimeout(150_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  const raw = JSON.parse(fs.readFileSync(F, 'utf8')), S = (raw.project ?? raw).settings; S.normSet = 'UA'; S.seismic = 6; delete S.seismicSet;
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'ua.archemistry.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(raw)) });
  await page.waitForFunction(() => !!(window as any).__mr?.last?.d?.gfa, undefined, { timeout: 60_000 });
  const move = (o: [number, number]) => page.evaluate(p => { (window as any).__mr.store.dispatch({ type: 'moveProject', origin: p, carry: true }); }, o);
  const ball = () => page.evaluate(() => (window as any).__mr.store.doc.settings.seismic as number);
  const row = page.locator('.drawer #seisRow'), rule = page.locator('.drawer [data-rule="ua-seis-a"]');
  const look = async (o: [number, number], b: number, btn: string, text: RegExp, shot: string) => {
    await move(o); await expect.poll(ball).toBe(b);
    if (!(await page.locator('.drawer').isVisible())) { await page.click('#kMore'); await rule.locator('.li').click(); await page.click('#regSet > summary'); }
    await expect(row.locator(`#seisBall [data-ball="${btn}"]`)).toHaveAttribute('aria-pressed', 'true');
    await expect(row.locator('#seisUa')).toBeVisible(); await expect(row.locator('#seisUa')).toHaveText(text); await expect(rule.locator('.rnote')).toContainText(text);
    if (process.env.GX_SHOTS) { await row.scrollIntoViewIfNeeded(); await page.waitForTimeout(200); await page.screenshot({ path: `${process.env.GX_SHOTS}/ua_seys_${shot}.png` }); }
  };
  await look([30.72, 46.40], 7, '7', /Одеса: A xarita — 7, B — 7, C — 8 ball/, 'odesa');
  await expect(row.locator('#seisLim')).toContainText('boʻlma ≤ 80 m');
  await look([28.85, 45.34], 8, '8', /Ізмаїл: A xarita — 8/, 'izmayil');
  await look([30.62, 50.50], 5, '6', /Київ: A xarita — < 6/, 'kiyev');
  await expect(row.locator('#seisLim')).toContainText('cheklanmagan');
  await look([28.95, 45.60], 8, '8', /xaritasidan aniqlang/, 'royxatda_yoq');
  // qoʻlda tanlangan ball joy oʻzgarsa ham saqlanadi, lekin jadvaldagidan past boʻlsa qoida aytadi (6.1.4)
  await page.click('.drawer #seisBall [data-ball="6"]'); await move([30.72, 46.40]); await expect.poll(ball).toBe(6);
  await expect(rule.locator('.rnote')).toContainText('6.1.4');
  expect(errs).toEqual([]);
});
