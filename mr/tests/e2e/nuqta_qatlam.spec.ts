import { test, expect } from './fx';

/** 22.12.2026 (egasi tasdiqlagan qabul testi): pana roʻyxati nuqta boʻlib ochiladi, atrofida 500 yoki 300 m radius koʻrsatiladi */
test('Ukraina: 4 808 ta nuqta qatlam boʻlib ochiladi, radius 500 dan 300 m ga oʻzgaradi va qayta ochilganda saqlanadi', async ({ page }) => {
  test.setTimeout(90_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  const O = [30.25, 50.52], N = 4808, kx = 1 / (111_320 * Math.cos(O[1] * Math.PI / 180)), ky = 1 / 111_320;
  // yettitasi uchastka atrofida, qolganlari Kiyev viloyatiga teng sochilgan
  const near = [[-90, 120], [260, -180], [-420, -300], [600, 420], [-650, 500], [100, 800], [900, -500]].map(([x, y]) => [O[0] + x * kx, O[1] + y * ky]);
  const P = Array.from({ length: N }, (_, i) => near[i] ?? [29.5 + 2.57 * (i % 64) / 63, 49.37 + 1.34 * Math.floor(i / 64) / 75]);
  const file = JSON.stringify({ type: 'FeatureCollection', features: P.map((c, i) => ({ type: 'Feature', properties: { nomi: `Pana ${i + 1}`, type: i % 3 ? 'Oddiy pana' : 'Metro bekati' }, geometry: { type: 'Point', coordinates: c } })) });

  await page.goto('./'); await page.click('#newP'); await page.click('#newP-mr'); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '160'); await page.fill('#rh', '140'); await page.click('#rectSite');
  await page.evaluate(o => (window as any).__mr.store.dispatch({ type: 'moveProject', origin: o, carry: true }), O);
  await page.click('#layPop');
  await page.setInputFiles('#ulFile', { name: 'kiyev_panalar.geojson', mimeType: 'application/geo+json', buffer: Buffer.from(file) });
  await expect(page.locator('#ulForm')).toContainText('4 808 ta obyekt');
  await expect(page.locator('#ulKind button[aria-pressed=true]')).toHaveText('Nuqtalar');
  await expect(page.locator('#ulForm [data-ulradius] button[aria-pressed=true]')).toHaveText('500 m');
  await expect(page.locator('#ulForm .note.warn')).toHaveCount(0);
  if (process.env.GX_SHOTS) await page.locator('#ulForm').screenshot({ path: `${process.env.GX_SHOTS}/nuqta_oyna.png` });
  await page.click('#ulOk');
  const row = page.locator('#ulList .li').first();
  await expect(row).toContainText('Nuqtalar · 4 808');
  // sahnada: hamma nuqta; qamrov konturining har uchi eng yaqin nuqtadan aynan radius masofada
  const sahna = () => page.evaluate(() => { const c = [...(window as any).__mr.scene.ul.values()][0].u.group.children, xz = (t: string): number[][] => c.filter((o: any) => o.type === t).flatMap((o: any) => { const a = o.geometry.getAttribute('position'); return Array.from({ length: a.count }, (_, i) => [a.getX(i), a.getZ(i)]); });
    const P = xz('Points'), yaqin = P.filter(q => Math.hypot(q[0], q[1]) < 6000), d = xz('LineSegments').map(e => Math.min(...yaqin.map(q => Math.hypot(q[0] - e[0], q[1] - e[1])))); return { nuqta: P.length, r: [...new Set(d.map(Math.round))] }; });
  expect(await sahna()).toEqual({ nuqta: N, r: [500] });
  if (process.env.GX_SHOTS) { await page.waitForTimeout(800); await page.screenshot({ path: `${process.env.GX_SHOTS}/nuqta_500.png` }); }
  await row.locator('button[aria-label=Sozlash]').click();
  await page.click('#ulList [data-ulradius] button:has-text("300 m")');
  expect(await sahna()).toEqual({ nuqta: N, r: [300] });
  if (process.env.GX_SHOTS) { await page.waitForTimeout(800); await page.screenshot({ path: `${process.env.GX_SHOTS}/nuqta_300.png` }); }
  await expect(page.locator('.save')).toHaveAttribute('data-s', 'saved'); await page.waitForTimeout(800);
  await page.reload(); await page.click('#layPop');
  await expect(row).toContainText('Nuqtalar · 4 808'); await expect(row).not.toContainText('yuklanmoqda');
  expect(await sahna()).toEqual({ nuqta: N, r: [300] });
  expect(errs).toEqual([]);
});
