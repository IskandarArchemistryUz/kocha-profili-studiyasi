import { test, expect } from './fx';
import { frame } from '../../src/core/geo';

/** Qabul testi (egasi tasdiqlagan, 22.12.2026): «Panagacha masofa 500 m, koʻp qavatli uylar uchun 300 m dan oshsa, ogohlantirish chiqadi» (КМУ № 138, п. 5) */
test('Ukraina: panalar roʻyxati qoʻshilsa, uydan panagacha masofa tekshiriladi — 500 m, 6 qavatdan 300 m', async ({ page }) => {
  test.setTimeout(90_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  const O: [number, number] = [30.25, 50.52], fr = frame(O), g = (x: number, y: number) => fr.toGeo([x, y]);
  const uy = (x: number, floors: number) => ({ type: 'addBuilding', footprint: [g(x, 0), g(x + 20, 0), g(x + 20, 10), g(x, 10)], floors, nonRes: 0 });
  await page.goto('./'); await page.click('#newP'); await page.click('#newP-mr'); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '160'); await page.fill('#rh', '140'); await page.click('#rectSite');
  // ikki uy: 3 qavatli va 9 qavatli, yonma-yon
  await page.evaluate(([o, a, b]) => { const s = (window as any).__mr.store; s.dispatch({ type: 'moveProject', origin: o, carry: true }); s.dispatch({ type: 'setSettings', patch: { normSet: 'UA' } }); s.dispatch(a); s.dispatch(b); }, [O, uy(-40, 3), uy(0, 9)] as const);
  const qoida = () => page.evaluate(() => { const r = (window as any).__mr.allRules(true).find((q: any) => q.id === 'ua-shelter-138'); return r ? [r.status, r.value ?? null, r.limit ?? null, r.where?.bids?.length ?? 0] : null; });
  expect(await qoida()).toEqual(['na', null, null, 0]);

  // pana 9 qavatli uyning eng uzoq burchagidan 250 m: atrof yoʻllari yuklanmagan, shuning uchun ×1,3 = 325 m — 300 m dan uzoq, 500 m ichida
  const file = JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { nomi: 'Найпростіше укриття' }, geometry: { type: 'Point', coordinates: g(-230, 0) } }] });
  await page.click('#layPop');
  await page.setInputFiles('#ulFile', { name: 'royxat.geojson', mimeType: 'application/geo+json', buffer: Buffer.from(file) });
  await expect(page.locator('#ulForm [data-ulpana]')).toHaveAttribute('aria-checked', 'true');   // укриття — taniydi
  if (process.env.GX_SHOTS) await page.locator('#ulForm').screenshot({ path: `${process.env.GX_SHOTS}/masofa_oyna.png` });
  await page.click('#ulOk');
  await expect(page.locator('#ulList .li').first()).toContainText('Nuqtalar · 1');
  await expect.poll(qoida).toEqual(['review', 325, '≤ 300 / 500', 1]);
  await page.click('#kMore');
  const li = page.locator('.drawer [data-rule="ua-shelter-138"]'); await expect(li).toContainText('Panagacha masofa'); await expect(li).toContainText('≤ 300 / 500 m');
  await li.locator('.li').click(); await expect(li.locator('.rnote')).toContainText('2 ta uydan 1 tasi panadan meʼyordagidan uzoq'); await expect(li.locator('.rnote')).toContainText('1,3');
  if (process.env.GX_SHOTS) { await li.scrollIntoViewIfNeeded(); await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.GX_SHOTS}/masofa_qoida.png` }); }
  await page.click('#kMore');

  // belgi oʻchirilsa — roʻyxat sanalmaydi; yoqilsa — yana sanaladi va qayta ochilganda saqlanadi
  await page.click('#layPop'); const row = page.locator('#ulList .li').first(); await row.locator('button[aria-label=Sozlash]').click();
  await page.click('#ulList [data-ulpana]'); await expect.poll(qoida).toEqual(['na', null, null, 0]);
  await page.click('#ulList [data-ulpana]'); await expect.poll(qoida).toEqual(['review', 325, '≤ 300 / 500', 1]);
  // qayta ochilganda: nuqtalar bazadan kelgach qoida ham, pastdagi «Meʼyorlar» soni ham oʻz holida
  const son = await page.locator('#kMore').innerText(); expect(son).toMatch(/\d/);
  await expect(page.locator('.save')).toHaveAttribute('data-s', 'saved'); await page.waitForTimeout(800);
  await page.reload(); await page.waitForFunction(() => !!(window as any).__mr?.last?.d); await expect.poll(qoida).toEqual(['review', 325, '≤ 300 / 500', 1]);
  await expect(page.locator('#kMore')).toHaveText(son, { useInnerText: true });
  // Oʻzbekiston toʻplamida bu qoida ham, belgi ham yoʻq
  await page.evaluate(() => (window as any).__mr.store.dispatch({ type: 'setSettings', patch: { normSet: 'UZ' } })); expect(await qoida()).toBeNull();
  await page.click('#layPop'); await page.locator('#ulList .li').first().locator('button[aria-label=Sozlash]').click(); await expect(page.locator('#ulList [data-ulradius]')).toBeVisible(); await expect(page.locator('[data-ulpana]')).toHaveCount(0);
  expect(errs).toEqual([]);
});
