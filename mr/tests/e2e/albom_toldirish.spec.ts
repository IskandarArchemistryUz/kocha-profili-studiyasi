import { test, expect, rectSite } from './fx';
// @ts-expect-error — turlarsiz CommonJS (maplibre bogʻliqligi)
import vtpbf from 'vt-pbf';
import geojsonvt from 'geojson-vt';

/**
 * 11.12 (albom tekshiruvi 5, egasi «ok» maketga): «Albom tarkibi» oynasida maʼlumoti yoʻq varaqlar tasmasi va «Yuklab toʻldirish» oynasi —
 * internetdan (atrof va relyef, atrof obyektlari, iqlim), kompyuterda (insolyatsiya, yuza qizishi), qoʻlda (ijtimoiy bino, cheklov) guruhlari;
 * belgilanganlari bajariladi, holati qatorda, tugagach katalog yangilanadi. Toʻldirilmagan varaq PDF albomga kirmaydi (raqam va «N / M» qolganlar boʻyicha).
 * Testda tashqi tarmoq yopiq (fx.ts) — internet qatorlari oʻchirib qoʻyiladi; iqlim maʼlumoti ilova ichida (climate/uz_climate.json).
 */
type P = import('@playwright/test').Page;
const house = (page: P) => page.evaluate(() => {
  const ed = (window as any).__mr, r0 = ed.store.doc.site.rings[0] as [number, number][], r = r0[0][0] === r0[r0.length - 1][0] && r0[0][1] === r0[r0.length - 1][1] ? r0.slice(0, -1) : r0;
  const c = [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length];
  ed.run(() => ed.store.dispatch({ type: 'addBuilding', footprint: r.map(p => [c[0] + (p[0] - c[0]) * 0.3, c[1] + (p[1] - c[1]) * 0.3]), floors: 9, nonRes: 1, use: 'turar' }));
});
const offN = async (page: P) => Number((await page.locator('#apFillN').innerText()).match(/\d+/)![0]);

test('albom tarkibi: «Yuklab toʻldirish» — hisoblanadiganlar toʻladi; toʻlmagan varaq PDF ga kirmaydi', async ({ page }) => {
  test.setTimeout(300_000);
  await page.addInitScript(() => { try { sessionStorage.setItem('alb-test', '1'); localStorage.removeItem('mr-albom-tanlash'); } catch { /* */ } });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await page.click('[data-step=eksport]'); await page.click('#exGx');
  const pick = page.locator('#albumPick');
  await expect(pick).toBeVisible();

  // 1) tasma: maʼlumoti yoʻq varaqlar soni va «Yuklab toʻldirish…»
  await expect(page.locator('#apFillN')).toHaveText(/^\d+ varaqda maʼlumot yoʻq$/);
  const n0 = await offN(page); expect(n0).toBeGreaterThanOrEqual(5);
  await page.click('#apFillGo');
  const box = page.locator('#apFillBox');
  await expect(box).toBeVisible();
  for (const k of ['ctx', 'poi', 'wind', 'insol', 'heat']) await expect(box.locator(`[data-need=${k}] input[data-fill=${k}]`)).toBeChecked();
  for (const k of ['social', 'limits']) { await expect(box.locator(`[data-need=${k}] .apf-dash`)).toBeVisible(); await expect(box.locator(`[data-need=${k}] input`)).toHaveCount(0); }
  await expect(box.locator('[data-how=load] .apf-h')).toHaveText('Internetdan yuklanadi');
  await expect(box.locator('[data-need=insol] .apf-note')).toContainText('haftalik bepul yoki tanga');
  await expect(page.locator('#apfMsg')).toHaveText('Toʻldirib boʻlmagan varaqlar PDF albomga kirmaydi.');

  // 2) tarmoq yopiq — internet qatorlari olib tashlanadi; qolganlari bajariladi
  for (const k of ['ctx', 'poi']) await box.locator(`label.ck:has([data-fill=${k}])`).click();
  await page.click('#apfGo');
  await expect(page.locator('#apfClose')).toBeVisible({ timeout: 180_000 });
  for (const k of ['wind', 'insol', 'heat']) await expect(box.locator(`[data-need=${k}] .apf-st`)).toHaveText('Tayyor');
  for (const k of ['ctx', 'poi']) await expect(box.locator(`[data-need=${k}] .apf-st`)).toHaveCount(0);
  await expect(page.locator('#apfMsg')).toHaveText('3 ta varaq toʻldi');
  await page.click('#apfClose');
  await expect(box).toHaveCount(0);
  expect(await offN(page)).toBe(n0 - 3);
  await pick.locator('[data-g=tabiiy] .ap-gb').click();
  await expect(pick.locator('.ap-it[data-item="reja|shamol||"] .ap-nd')).toHaveCount(0);
  await expect(pick.locator('.ap-it[data-item="reja|issiq||"] .ap-nd')).toHaveCount(0);
  await expect(pick.locator('.ap-it[data-item="reja|hand||"] .ap-nd')).toHaveCount(1);   // relyef yuklanmagan

  // 3) maʼlumoti yoʻq varaqni qoʻlda qoʻshish (relyef) — albomda bor, PDF da yoʻq; raqam va «N / M» qolganlar boʻyicha
  await pick.locator('[data-pre=taqdimot]').click();
  await pick.locator('[data-g=muhandis] .ap-gb').click();
  await pick.locator('.ap-it[data-item="reja|relyef||"]').click();
  await page.click('#apGo');
  await expect(page.locator('[data-sheet]').first()).toBeVisible();
  const n = await page.locator('[data-sheet]').count();
  await page.evaluate(() => { const w = window as any; w.__busy = []; const f = () => { const t = document.querySelector('#shBusyN')?.textContent; if (t) w.__busy.push(t); w.__raf = requestAnimationFrame(f); }; f(); });
  const dl = page.waitForEvent('download', { timeout: 180_000 });
  await page.click('#shAlbum');
  expect((await dl).suggestedFilename()).toMatch(/_albom\.pdf$/);
  const seen: string[] = await page.evaluate(() => { const w = window as any; cancelAnimationFrame(w.__raf); return [...new Set(w.__busy as string[])]; });
  expect(seen.some(t => /varaq chizildi/.test(t)), seen.join(' | ')).toBe(true);
  expect(seen.filter(t => /varaq chizildi/.test(t)).every(t => t.includes(`/ ${n - 1}`)), seen.join(' | ')).toBe(true);
  await expect(page.locator('.toast').filter({ hasText: '1 ta varaq maʼlumot yoʻqligi uchun albomga kirmadi' }).first()).toBeVisible({ timeout: 30_000 });
});

/** 11.12 (egasi «ok»): bosh reja va kadastr ham «Yuklab toʻldirish» da; atrof yuklanmagan boʻlsa ham varaq zonalarni chizadi (avval «yuklanmagan» chiqardi).
 *  Geoportal va open.ngis.uz javoblari — sunʼiy (shahar_bosh_reja.spec.ts, kadastr_uchastka.spec.ts dagidek) */
test('albom tarkibi: bosh reja va kadastr — «Yuklab toʻldirish» bilan; atrofsiz ham varaqda zonalar', async ({ page }) => {
  test.setTimeout(240_000);
  await page.addInitScript(() => { try { sessionStorage.setItem('alb-test', '1'); localStorage.removeItem('mr-albom-tanlash'); } catch { /* */ } });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  const o: [number, number] = await page.evaluate(() => (window as any).__mr.store.doc.origin);
  const sq = (x0: number, y0: number, x1: number, y1: number) => [[[o[0] + x0, o[1] + y0], [o[0] + x1, o[1] + y0], [o[0] + x1, o[1] + y1], [o[0] + x0, o[1] + y1], [o[0] + x0, o[1] + y0]]];
  const Z = (id: string, color: string, props: Record<string, unknown>, coordinates: number[][][]) => ({ type: 'Feature' as const, properties: { id, color, props_json: JSON.stringify(props) }, geometry: { type: 'Polygon' as const, coordinates } });
  const idx = geojsonvt({ type: 'FeatureCollection', features: [
    Z('{Z1}', '#FD8A04', { funksiya: 'Aralash_foydalanish', qavatlilik: 9 }, sq(-0.002, -0.002, 0.002, 0.001)),
    Z('{Q1}', '#E60000', { funksiya: 'Qizil_chiziqlar', qavatlilik: 0 }, sq(-0.002, 0.001, 0.002, 0.0013))] } as never, { maxZoom: 16, indexMaxZoom: 16, buffer: 64, tolerance: 0 });
  const hd = { 'access-control-allow-origin': '*' };
  await page.route(/api-dshk\.shaffofqurilish\.uz\/api\/genplan/, r => { const q = new URL(r.request().url()).searchParams, t = idx.getTile(+q.get('z')!, +q.get('x')!, +q.get('y')!);
    return r.fulfill({ status: 200, contentType: 'application/x-protobuf', headers: hd, body: Buffer.from(vtpbf.fromGeojsonVt({ genplan: t ?? { features: [] } }, { version: 2 })) }); });
  await page.route(/db\.ngis\.uz\/db\/rest\/services\/UZKAD\//, r => { const turar = r.request().url().includes('/TURAR_');
    const P = (id: number, kind: string, desc: string, c: number[][][]) => ({ type: 'Feature', id, geometry: { type: 'Polygon', coordinates: c }, properties: { id, property_kind: kind, land_fund_type_description: desc, land_fund_category_description: 'Aholi punktlarining yerlari', district_name: 'Sinov tumani' } });
    const features = turar ? [P(1, 'prop_kind_private_house', 'Yakka tartibdagi uylar bilan band boʻlgan yerlar', sq(0, 0, 0.0003, 0.0003))] : [P(2, 'prop_kind_nonresidential', 'Ijtimoiy soha obyektlari yerlari', sq(-0.002, -0.001, -0.0005, 0.001))];
    return r.fulfill({ status: 200, contentType: 'application/geo+json', headers: hd, body: JSON.stringify({ type: 'FeatureCollection', features }) }); });
  expect(await page.evaluate(() => !!(window as any).__mr.ctxMgr.current)).toBe(false);   // atrof yuklanmagan (tarmoq yopiq)

  await page.click('[data-step=eksport]'); await page.click('#exGx');
  const pick = page.locator('#albumPick'); await expect(pick).toBeVisible();
  const n0 = await offN(page);
  await page.click('#apFillGo');
  const box = page.locator('#apFillBox');
  await expect(box.locator('[data-how=load] [data-need=layers] input[data-fill=layers]')).toBeChecked();
  for (const k of ['ctx', 'poi', 'wind', 'insol', 'heat']) await box.locator(`label.ck:has([data-fill=${k}])`).click();
  await page.click('#apfGo');
  await expect(page.locator('#apfClose')).toBeVisible({ timeout: 120_000 });
  await expect(box.locator('[data-need=layers] .apf-st')).toHaveText('Tayyor');
  await expect(page.locator('#apfMsg')).toHaveText('2 ta varaq toʻldi');
  await page.click('#apfClose');
  expect(await offN(page)).toBe(n0 - 2);

  // varaqlar: atrof yoʻq, lekin zonalar va uchastkalar chiziladi
  await pick.locator('[data-pre=taqdimot]').click();
  await pick.locator('[data-g=tahlil] .ap-gb').click();
  for (const k of ['genplan', 'kadastr']) { const it = pick.locator(`.ap-it[data-item="reja|${k}||"]`); await expect(it.locator('.ap-nd')).toHaveCount(0); if (!(await it.locator('input').isChecked())) await it.click(); }
  await page.click('#apGo');
  await expect(page.locator('[data-sheet]').first()).toBeVisible();
  for (const [re, has] of [[/bosh rejasi koʻchirmasi/i, 'Aralash foydalanish'], [/Kadastr xaritasi/i, 'open.ngis.uz']] as const) {
    const names: string[] = await page.evaluate(() => [...document.querySelectorAll('[data-sheet]')].map(e => (e.textContent ?? '').trim()));
    await page.locator('[data-sheet]').nth(names.findIndex(x => re.test(x))).click();
    const view = page.locator('#gxView svg').first();
    await expect(view).toContainText(has, { timeout: 30_000 });
    await expect(view).not.toContainText('yuklanmagan');
  }
});
