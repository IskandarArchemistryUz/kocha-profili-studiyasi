import { test, expect, pickLang, type Page } from './fx';
import { ngisTiles, sqAt } from './ngis';

/** Yer uchastkalari (kadastr, open.ngis.uz), 09.12.2026: 1-qadamda yuklanadi, sukut — kontur, rang tugma bilan; uchastka → loyiha chegarasi.
 *  17.12: manba — open.ngis.uz vektor plitkalari (eski UZKAD «Token Required»); javob sunʼiy (ngis.ts): ikki yakka uy, bitta noturar yer */
async function ngis(page: Page, st: { fail: boolean }): Promise<void> {
  const sq = await sqAt(page);
  await ngisTiles(page, [{ id: 1, scope: 'IZHS', fund: 'SETTLEMENTS', c: sq(0, 0, 0.0003, 0.0003) }, { id: 2, scope: 'IZHS', fund: 'SETTLEMENTS', c: sq(0.0003, 0, 0.0006, 0.0003) },
    { id: 3, scope: 'NON_RESIDENTIAL', fund: 'INDUSTRY_TRANSPORT_DEFENSE', c: sq(-0.002, -0.001, -0.0005, 0.001) }], { fail: () => st.fail });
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

/** 17.12: yangi manbada barcha toifalar (portal afsonasi boʻyicha); plitka osilib qolsa — muddatdan keyin qolganlari chiqadi, «toʻliq emas» eslatmasi */
test('kadastr: barcha toifalar; osilgan plitka — qolganlari chiqadi, «toʻliq emas»', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await expect(page.locator('#kdLoad')).toBeVisible();
  const sq = await sqAt(page), st = { hang: false }, o: [number, number] = await page.evaluate(() => (window as any).__mr.store.doc.origin);
  // osiladigan plitkalar: 1-uchastka markazi turgan plitkadan boshqa hammasi (u doim keladi — qatlam boʻsh qolmaydi)
  const t16 = (lon: number, lat: number) => { const n = 2 ** 16, r = lat * Math.PI / 180; return `16/${Math.floor((lon + 180) / 360 * n)}/${Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n)}`; };
  const keep = t16(o[0] + 0.00015, o[1] + 0.00015);
  await ngisTiles(page, [
    { id: 1, scope: 'IZHS', fund: 'SETTLEMENTS', c: sq(0, 0, 0.0003, 0.0003) }, { id: 2, scope: 'MULTIFAMILY', fund: 'SETTLEMENTS', c: sq(0.001, -0.002, 0.002, -0.0005) },
    { id: 3, scope: 'NON_RESIDENTIAL', fund: 'INDUSTRY_TRANSPORT_DEFENSE', c: sq(-0.002, -0.001, -0.0005, 0.001) }, { id: 4, scope: 'AGR_LANDS', fund: 'AGRICULTURAL', c: sq(0.0025, 0.0005, 0.0035, 0.0015) },
    { id: 5, scope: 'LAND', fund: 'RESERVE', c: sq(-0.002, 0.0012, -0.0008, 0.002) }, { id: 6, scope: 'NON_RESIDENTIAL', fund: 'WATER', c: sq(0.0008, 0.0008, 0.0011, 0.0025) }],
    { hang: u => st.hang && u.includes('/land/') && !u.includes(`/land/${keep}.pbf`), mahalla: [{ name: 'Sinov MFY', c: sq(-0.001, -0.001, 0.001, 0.001) }] });
  await page.click('#kdLoad');
  await expect(page.locator('#kdSt')).toContainText('6 uchastka');
  await page.click('#kdMode [data-kd=turi]');
  expect(await layer(page)).toMatchObject({ cats: ['Yakka tartibdagi uy', 'Koʻp kvartirali uy', 'Noturar', 'Qishloq xoʻjaligi yeri', 'Zaxira yeri', 'Suv fondi yeri'] });
  await expect(page.locator('#kdPart')).toHaveCount(0); await expect(page.locator('#kdCut')).toHaveCount(0);
  // pasport: sarlavha — yer toifasi, tuman va mahalla
  expect(await page.evaluate(() => { const ed = (window as any).__mr, m = ed.store.doc.userLayers[0], d = ed.ul.data.get(m.id); return d.find((f: any) => f.p.turi === 'Yakka tartibdagi uy').p; }))
    .toMatchObject({ maqsad: 'Aholi punktlarining yerlari', tuman: 'Sinov tumani', mahalla: 'Sinov MFY' });
  if (process.env.KD_SHOT) await page.locator('.panel.sp').screenshot({ path: `${process.env.KD_SHOT}/keyin-1-barcha-toifalar.png` });

  st.hang = true; await page.click('#kdRefresh');
  await expect(page.locator('#kdCut')).toBeVisible({ timeout: 40_000 });
  await expect(page.locator('#kdSt')).toContainText('uchastka');
  await expect(page.locator('#kdRefresh')).toHaveText('Yangilash');   // yuklash tugadi; qisman kelgan qatlam «boshqa joy uchun» deb koʻrinmaydi
  await expect(page.locator('#kdAway')).toHaveCount(0);
  if (process.env.KD_SHOT) { await page.locator('#kdCut').scrollIntoViewIfNeeded(); await page.locator('.panel.sp').screenshot({ path: `${process.env.KD_SHOT}/keyin-2-plitka-osildi.png` }); }
});
