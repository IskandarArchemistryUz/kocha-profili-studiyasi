import { test, expect, joyClick } from './fx';
// @ts-ignore
import * as fs from 'node:fs';
import { cog } from '../fixtures/aholi/cog';

/** Qabul testi (egasi tasdiqlagan, 22.12.2026): uchastka turgan hromadaning aholi soni, sanasi va manbasi chiqadi — Irpin 102 482 (06.11.2026, deklaratsiyalar);
 *  aholi modeli shu songa moslanadi. Avval Ukrainada panel boʻsh edi, model Irpinda 2,5 marta kam chiqarardi. */
const F = new URL('../fixtures/ua/ua-namuna.archemistry.json', import.meta.url), G = new URL('../fixtures/aholi/irpin.json', import.meta.url), IRPIN: [number, number] = [30.2506, 50.5218];
const shot = process.env.GX_SHOTS;

test('UA: aholi paneli — hromada, soni, sanasi va manbasi; deklaratsiya kam yoki umuman yoʻq joyda ogohlantirish', async ({ page }) => {
  test.setTimeout(150_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  const raw = JSON.parse(fs.readFileSync(F, 'utf8')); (raw.project ?? raw).settings.normSet = 'UA';
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'ua.archemistry.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(raw)) });
  await page.waitForFunction(() => !!(window as any).__mr?.last?.d?.gfa, undefined, { timeout: 60_000 });
  const move = (o: [number, number]) => page.evaluate(p => { (window as any).__mr.store.dispatch({ type: 'moveProject', origin: p, carry: true }); }, o);
  const box = page.locator('#demoBox');
  await move(IRPIN); await page.click('[data-step=uchastka]'); if (!(await box.isVisible())) await page.click('#ctxMore > summary');
  await expect(box).toContainText('Ірпінська міська громада'); await expect(box).toContainText('Київська область');
  await expect(box.locator('#hromN26')).toHaveText(/102\s482 kishi/); await expect(box).toContainText('НСЗУ, 06.11.2026');
  await expect(box.locator('#hromN22')).toHaveText(/73\s162 kishi/); await expect(box).toContainText('Держстат, 01.01.2022');
  await expect(box).toContainText('0–5 yosh 59, 6–17 yosh 165, 60 va undan katta 182'); await expect(box.locator('#hromModel')).toContainText('× 2,49');
  await expect(box).not.toContainText('stat.uz');
  if (shot) { await page.waitForTimeout(600); await page.evaluate(() => document.querySelector('#demoBox')?.scrollIntoView({ block: 'center' })); await page.waitForTimeout(300); await page.screenshot({ path: `${shot}/ua_aholi_panel.png` }); }
  await move([32.3540, 49.1700]); await expect(box).toContainText('Медведівська сільська громада'); await expect(box.locator('#hromModel')).toContainText('yarmidan kam');
  await move([30.5238, 50.4501]); await expect(box).toContainText('місто Київ'); await expect(box.locator('#hromN26')).toHaveText(/2\s437\s805 kishi/);
  await move([34.1024, 44.9521]); await expect(box).toContainText('Bu joy uchun hromada aholisi maʼlumoti yoʻq');   // Simferopol — sanoqda ham, deklaratsiyalarda ham yoʻq
  expect(errs).toEqual([]);
});

test('Joyshunos, Irpin: aholi modeli hromada soniga moslangan va manbasi yozilgan', async ({ page }) => {
  test.setTimeout(120_000);
  const errs: string[] = [], tif = Buffer.from(await cog(JSON.parse(fs.readFileSync(G, 'utf8')))); page.on('pageerror', e => errs.push(e.message));
  await page.route(/^(?!http:\/\/127\.0\.0\.1)/, r => r.abort());
  await page.route(/jrc-ghsl\.s3/, r => { const m = /bytes=(\d+)-(\d+)/.exec(r.request().headers().range ?? '')!, a = +m[1], b = Math.min(+m[2], tif.length - 1); return r.fulfill({ status: 206, headers: { 'content-range': `bytes ${a}-${b}/${tif.length}`, 'access-control-allow-origin': '*' }, body: tif.subarray(a, b + 1) }); });
  await page.addInitScript(c => { try { if (!localStorage.getItem('joy-state')) { localStorage.setItem('mr-lang', 'uz'); localStorage.setItem('joy-state', JSON.stringify({ c, r: 1000, on: ['relyef'] })); } } catch { /* */ } }, IRPIN);
  await page.goto('./joyshunos.html?asosiy=1'); await joyClick(page, 'uylar', '.switch');
  const card = page.locator('[data-card=uylar]');
  await expect(card.locator('.big')).toHaveText(/kishi/, { timeout: 30_000 });
  await expect(card).toContainText('Ірпінська міська громада'); await expect(card).toContainText(/102\s482 kishi/); await expect(card).toContainText('НСЗУ deklaratsiyalari, 06.11.2026'); await expect(card).toContainText('× 2,49');
  if (shot) { await card.scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await page.screenshot({ path: `${shot}/ua_aholi_joy.png` }); }
  expect(errs).toEqual([]);
});
