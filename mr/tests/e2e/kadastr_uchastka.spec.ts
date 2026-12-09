import { test, expect, pickLang, type Page } from './fx';

/** Yer uchastkalari (kadastr, open.ngis.uz), 09.12.2026: 1-qadamda yuklanadi, sukut — kontur, rang tugma bilan; uchastka → loyiha chegarasi.
 *  Portal javobi testda sunʼiy GeoJSON bilan almashtiriladi (loyiha markazi atrofida: ikki yakka uy, bitta ijtimoiy obyekt yeri) */
async function ngis(page: Page, st: { fail: boolean }): Promise<void> {
  const o: [number, number] = await page.evaluate(() => (window as any).__mr.store.doc.origin);
  const sq = (x0: number, y0: number, x1: number, y1: number) => [[[o[0] + x0, o[1] + y0], [o[0] + x1, o[1] + y0], [o[0] + x1, o[1] + y1], [o[0] + x0, o[1] + y1], [o[0] + x0, o[1] + y0]]];
  const F = (id: number, kind: string, desc: string, coordinates: number[][][]) => ({ type: 'Feature', id, geometry: { type: 'Polygon', coordinates },
    properties: { id, property_kind: kind, land_fund_type_description: desc, land_fund_category_description: 'Aholi punktlarining yerlari', district_name: 'Sinov tumani' } });
  await page.route(/db\.ngis\.uz\/db\/rest\/services\/UZKAD\//, r => {
    const h = { 'access-control-allow-origin': '*' };
    if (st.fail) return r.fulfill({ status: 500, body: '', headers: h });
    const u = r.request().url(), turar = u.includes('/TURAR_');
    const features = turar ? [F(1, 'prop_kind_private_house', 'Yakka tartibdagi uylar bilan band boʻlgan yerlar', sq(0, 0, 0.0003, 0.0003)), F(2, 'prop_kind_private_house', 'Yakka tartibdagi uylar bilan band boʻlgan yerlar', sq(0.0003, 0, 0.0006, 0.0003))]
      : [F(3, 'prop_kind_nonresidential', 'Ijtimoiy soha obyektlari yerlari', sq(-0.002, -0.001, -0.0005, 0.001))];
    return r.fulfill({ status: 200, contentType: 'application/geo+json', headers: h, body: JSON.stringify({ type: 'FeatureCollection', features }) });
  });
}
const layer = (page: Page) => page.evaluate(() => { const ed = (window as any).__mr, m = (ed.store.doc.userLayers ?? []).find((x: any) => x.file === 'open.ngis.uz'), d = m ? ed.ul.data.get(m.id) : null;
  return m ? { colorBy: m.colorBy, opacity: m.opacity, catField: m.catField, cats: m.cats.map((c: any) => c.v), n: d?.length ?? 0, n2: ed.store.doc.userLayers.length } : null; });

test('kadastr uchastkalari: xato — xabar; yuklansa — kontur; rang rejimlari; uchastka loyiha chegarasi boʻladi', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await expect(page.locator('#kdLoad')).toBeVisible(); await expect(page.locator('#kdSt')).toHaveCount(0);
  const st = { fail: true }; await ngis(page, st);
  await page.click('#kdLoad');
  await expect(page.locator('#kdErr')).toBeVisible(); await expect(page.locator('#kdLoad')).toBeEnabled();
  expect(await layer(page)).toBeNull();

  st.fail = false; await page.click('#kdLoad');
  await expect(page.locator('#kdSt')).toContainText('3 uchastka'); await expect(page.locator('#kdSt')).toContainText('turar: 2, noturar: 1'); await expect(page.locator('#kdSt')).toContainText('open.ngis.uz');
  await expect(page.locator('#kdNote')).toContainText('rasmiy koʻchirma emas'); await expect(page.locator('#kdErr')).toHaveCount(0);
  expect(await layer(page)).toMatchObject({ colorBy: 'bir', opacity: 0, n: 3, n2: 1 });
  await expect(page.locator('#kdMode [data-kd=kontur]')).toHaveAttribute('aria-pressed', 'true');
  // 09.12: «Kadastr xaritasi» varagʻi uchun — turi rangida, sahnada qatlam yashirilsa ham
  await page.evaluate(() => { const ed = (window as any).__mr, m = ed.store.doc.userLayers[0]; ed.run(() => ed.store.dispatch({ type: 'updateUserLayer', id: m.id, patch: { visible: false } })); });
  expect(await page.evaluate(() => { const k = (window as any).__mr.kadastrSheet(); return k && { n: k.parcels.length, t: [...new Set(k.parcels.map((q: any) => q.turi))].sort(), src: k.src }; }))
    .toEqual({ n: 3, t: ['Noturar', 'Yakka tartibdagi uy'], src: 'open.ngis.uz' });
  await page.evaluate(() => { const ed = (window as any).__mr, m = ed.store.doc.userLayers[0]; ed.run(() => ed.store.dispatch({ type: 'updateUserLayer', id: m.id, patch: { visible: true } })); });

  await page.click('#kdMode [data-kd=turi]');
  expect(await layer(page)).toMatchObject({ colorBy: 'toifa', catField: 'turi', cats: ['Yakka tartibdagi uy', 'Noturar'] });
  await expect(page.locator('#kdMode [data-kd=turi]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#kdMode [data-kd=maqsad]');
  expect((await layer(page))!.catField).toBe('maqsad');
  // yangilash: takrorlamaydi, rang rejimi saqlanadi
  await page.click('#kdRefresh'); await expect(page.locator('#kdRefresh')).toHaveText('Yangilash');
  expect(await layer(page)).toMatchObject({ catField: 'maqsad', colorBy: 'toifa', n2: 1 });

  // ikki tutash yakka uy uchastkasi tanlanadi → «Loyiha chegarasi qilib olish» — birlashgan chegara (≈ 25 × 33 m ⇒ ~ 1 650 m²)
  await page.evaluate(() => { const ed = (window as any).__mr, m = ed.store.doc.userLayers[0], d = ed.ul.data.get(m.id); ed.setUlSel(m.id, d.map((f: any, i: number) => (f.p.turi === 'Yakka tartibdagi uy' ? i : -1)).filter((i: number) => i >= 0)); });
  await expect(page.locator('#kdToSite')).toBeVisible();
  await page.click('#kdToSite');
  const site = await page.evaluate(() => { const ed = (window as any).__mr, s = ed.store.doc.site; return s ? { rings: s.rings.length, pts: s.rings[0].length } : null; });
  expect(site).toMatchObject({ rings: 1 }); expect(site!.pts).toBeGreaterThanOrEqual(4); expect(site!.pts).toBeLessThanOrEqual(6);
  await expect(page.locator('#kdToSite')).toHaveCount(0);
});

test('kadastr uchastkalari: ruscha — atamalar tarjima qilingan', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await expect(page.locator('#kdLoad')).toBeVisible();
  await ngis(page, { fail: false }); await pickLang(page, 'ru');
  await page.click('#kdLoad'); await expect(page.locator('#kdSt')).toBeVisible();
  const t = await page.locator('.panel.sp').innerText();
  for (const w of ['Земельные участки (кадастр)', 'Участков: 3', 'жилые: 2, нежилые: 1', 'Жилое / нежилое', 'Вид земель', 'не официальная выписка']) expect(t).toContain(w);
  expect(t).not.toMatch(/uchastka|kadastr|turar/i);
});
