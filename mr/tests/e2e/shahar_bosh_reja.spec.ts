import { test, expect, pickLang, type Page } from './fx';
// @ts-expect-error — turlarsiz CommonJS (maplibre bogʻliqligi)
import vtpbf from 'vt-pbf';
import geojsonvt from 'geojson-vt';

/** Shahar bosh rejasi va qizil chiziqlar (02.12.2026): 1-qadamda Davlat shaharsozlik kadastri geoportalidan zonalar yuklanadi va qatlam boʻlib qoʻshiladi.
 *  Geoportal javobi testda sunʼiy plitkalar bilan almashtiriladi (loyiha markazi atrofida uchta zona: aralash, qizil chiziq koridori, turar joy) */
async function geoportal(page: Page, st: { fail: boolean }): Promise<void> {
  const o: [number, number] = await page.evaluate(() => (window as any).__mr.store.doc.origin);
  const sq = (x0: number, y0: number, x1: number, y1: number) => [[[o[0] + x0, o[1] + y0], [o[0] + x1, o[1] + y0], [o[0] + x1, o[1] + y1], [o[0] + x0, o[1] + y1], [o[0] + x0, o[1] + y0]]];
  const F = (id: string, color: string, props: Record<string, unknown>, coordinates: number[][][]) => ({ type: 'Feature' as const, properties: { id, color, props_json: JSON.stringify(props) }, geometry: { type: 'Polygon' as const, coordinates } });
  const idx = geojsonvt({ type: 'FeatureCollection', features: [
    F('{Z1}', '#FD8A04', { funksiya: 'Aralash_foydalanish', strategiya: 'Rekonstruksiya', qavatlilik: 9, qurilish_maydonining_yer_maydoniga_nisbati: 30, umumiy_maydonning_yer_maydoniga: 2.5, mahalla_nomi: 'Sinov MFY' }, sq(-0.002, -0.001, 0.002, 0.001)),
    F('{Q1}', '#E60000', { funksiya: 'Qizil_chiziqlar', qavatlilik: 0 }, sq(-0.002, 0.001, 0.002, 0.0013)),
    F('{Z2}', '#FFB190', { funksiya: 'Aholi_yashash_joyi', qavatlilik: 5 }, sq(-0.002, 0.0013, 0.002, 0.003))] } as never, { maxZoom: 16, indexMaxZoom: 16, buffer: 64, tolerance: 0 });
  await page.route(/api-dshk\.shaffofqurilish\.uz\/api\/genplan/, r => {
    const h = { 'access-control-allow-origin': '*' };
    if (st.fail) return r.fulfill({ status: 500, body: '', headers: h });
    const q = new URL(r.request().url()).searchParams, t = idx.getTile(+q.get('z')!, +q.get('x')!, +q.get('y')!);
    return r.fulfill({ status: 200, contentType: 'application/x-protobuf', headers: h, body: Buffer.from(vtpbf.fromGeojsonVt({ genplan: t ?? { features: [] } }, { version: 2 })) });
  });
}
const layers = (page: Page) => page.evaluate(() => { const ed = (window as any).__mr, L = ed.store.doc.userLayers ?? [], m = L[0], d = m ? ed.ul.data.get(m.id) : null;
  return { n: L.length, file: m?.file, kind: m?.kind, cats: (m?.cats ?? []).map((c: any) => c.v), data: d?.length ?? 0, p: d?.find((f: any) => f.p.qavat === 9)?.p }; });

test('shahar bosh rejasi: geoportal javob bermasa — xabar; yuklansa — zonalar va qizil chiziq koridori qatlam boʻladi; yangilash takrorlamaydi', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await expect(page.locator('#gpLoad')).toBeVisible(); await expect(page.locator('#gpSt')).toHaveCount(0);
  const st = { fail: true }; await geoportal(page, st);
  await page.click('#gpLoad');
  await expect(page.locator('#gpErr')).toBeVisible(); await expect(page.locator('#gpLoad')).toBeEnabled();
  expect((await layers(page)).n).toBe(0);

  st.fail = false; await page.click('#gpLoad');
  await expect(page.locator('#gpSt')).toBeVisible();
  await expect(page.locator('#gpSt')).toContainText('3 zona'); await expect(page.locator('#gpSt')).toContainText('qizil chiziq yoʻlagi: 1'); await expect(page.locator('#gpSt')).toContainText('dshk.shaffofqurilish.uz');
  await expect(page.locator('#gpNote')).toContainText('rasmiy koʻchirma emas'); await expect(page.locator('#gpErr')).toHaveCount(0); await expect(page.locator('#gpNoStreet')).toHaveCount(0);
  const L = await layers(page);
  expect(L).toMatchObject({ n: 1, file: 'dshk.shaffofqurilish.uz', kind: 'yer', data: 3 });
  expect(L.cats).toEqual(['Qizil chiziq — koʻcha koridori', 'Aralash foydalanish', 'Aholi yashash joyi']);
  expect(L.p).toEqual({ zona: 'Aralash foydalanish', strategiya: 'Rekonstruksiya', qavat: 9, zichlik_foiz: 30, far: 2.5, mahalla: 'Sinov MFY' });
  // varaqlar uchun (02.12): zonalar mahalliy metrda, koʻcha koridori belgisi, manba
  expect(await page.evaluate(() => { const g = (window as any).__mr.genplanSheet(); return g && { n: g.zones.length, st: g.zones.filter((z: any) => z.street).length, src: g.src, col: g.zones[0].color }; }))
    .toEqual({ n: 3, st: 1, src: 'dshk.shaffofqurilish.uz', col: expect.stringMatching(/^#[0-9a-f]{6}$/) });
  // 09.12 (egasi; #969 qarori): sahnada qatlam yashirilsa yoki toifa oʻchirilsa ham varaqda barcha zonalar chiqadi
  await page.evaluate(() => { const ed = (window as any).__mr, m = ed.store.doc.userLayers[0]; ed.run(() => ed.store.dispatch({ type: 'updateUserLayer', id: m.id, patch: { visible: false, cats: m.cats.map((c: any) => ({ ...c, on: false })) } })); });
  expect(await page.evaluate(() => (window as any).__mr.genplanSheet()?.zones.length ?? 0)).toBe(3);
  await page.evaluate(() => { const ed = (window as any).__mr, m = ed.store.doc.userLayers[0]; ed.run(() => ed.store.dispatch({ type: 'updateUserLayer', id: m.id, patch: { visible: true, cats: m.cats.map((c: any) => ({ ...c, on: true })) } })); });

  // yangilash: oʻsha qatlam yangilanadi, foydalanuvchi oʻchirgan toifa oʻchiq qoladi
  await page.evaluate(() => { const ed = (window as any).__mr, m = ed.store.doc.userLayers[0]; ed.run(() => ed.store.dispatch({ type: 'updateUserLayer', id: m.id, patch: { cats: m.cats.map((c: any, i: number) => (i === 2 ? { ...c, on: false } : c)) } })); });
  await page.click('#gpRefresh'); await expect(page.locator('#gpRefresh')).toBeEnabled(); await expect(page.locator('#gpRefresh')).toHaveText('Yangilash');
  expect((await layers(page)).n).toBe(1);
  expect(await page.evaluate(() => (window as any).__mr.store.doc.userLayers[0].cats.map((c: any) => c.on))).toEqual([true, true, false]);

  // loyiha joyi koʻchsa (02.12: egasida qatlam Amir Temur xiyobonida qolib ketdi) — ogohlantirish va «Shu joy uchun yuklash»
  await expect(page.locator('#gpAway')).toHaveCount(0);
  await page.evaluate(() => { const ed = (window as any).__mr, o = ed.store.doc.origin; ed.run(() => ed.store.dispatch({ type: 'setOrigin', origin: [o[0] + 0.05, o[1] + 0.03] })); });
  await expect(page.locator('#gpAway')).toContainText('boshqa joy uchun'); await expect(page.locator('#gpRefresh')).toHaveText('Shu joy uchun yuklash');
});

test('shahar bosh rejasi: ruscha — atamalar tarjima qilingan', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await expect(page.locator('#gpLoad')).toBeVisible();
  await geoportal(page, { fail: false }); await pickLang(page, 'ru');
  await page.click('#gpLoad'); await expect(page.locator('#gpSt')).toBeVisible();
  const t = await page.locator('.panel.sp').innerText();
  for (const w of ['Генплан города и красные линии', '3 зон', 'коридоров красных линий: 1', 'не официальная выписка', 'Обновить']) expect(t).toContain(w);
  expect(t).not.toMatch(/Shahar bosh rejasi|qizil chiziq|rasmiy/i);
});

test('qizil chiziq koʻcha chizishda: oʻq koridor oʻrtasiga tortiladi, profil chetlari chiqsa — ogohlantirish', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await expect(page.locator('#gpLoad')).toBeVisible();
  await geoportal(page, { fail: false });
  await page.click('#gpLoad'); await expect(page.locator('#gpSt')).toBeVisible();
  await page.fill('#rw', '300'); await page.fill('#rh', '300'); await page.click('#rectSite');
  await page.click('[data-step=kocha]'); await page.getByRole('tab', { name: 'Chizish' }).click();
  await page.click('#rlKq > summary');   // 22.12: qizil chiziqlar — yigʻma qator
  await expect(page.locator('#rlNote')).toBeVisible();
  // koridor (sunʼiy: ≈ 33 m kenglikda, gorizontal) — mahalliy metrda; oʻrtasidan 6 m chetdagi nuqta oʻrtaga tortiladi
  const c = await page.evaluate(() => { const ed = (window as any).__mr, r = ed.corridors()[0][0][0] as [number, number][], ys = r.map(p => p[1]), xs = r.map(p => p[0]);
    const y0 = (Math.min(...ys) + Math.max(...ys)) / 2, x0 = (Math.min(...xs) + Math.max(...xs)) / 2, s = ed.snapStreet([x0, y0 + 6]);
    return { y0, x0, w: Math.max(...ys) - Math.min(...ys), sy: s[1] }; });
  expect(c.w).toBeGreaterThan(30); expect(c.w).toBeLessThan(36); expect(c.sy).toBeCloseTo(c.y0, 0);
  // koridor oʻrtasida 15 m profil — mos; 10 m siljigan — chetlari qizil chiziqdan chiqadi
  await page.evaluate(({ x0, y0 }) => { const ed = (window as any).__mr;
    const g = (x: number, y: number) => { const o = ed.store.doc.origin, k = 111_320; return [o[0] + x / (k * Math.cos(o[1] * Math.PI / 180)), o[1] + y / 110_574]; };
    ed.run(() => { ed.store.dispatch({ type: 'addStreet', axis: [g(x0 - 100, y0), g(x0 + 100, y0)], profile: 'mahalla-15' }); ed.store.dispatch({ type: 'addStreet', axis: [g(x0 - 100, y0 + 10), g(x0 + 100, y0 + 10)], profile: 'mahalla-15' }); });
  }, c);
  await expect(page.locator('#rlList .li')).toHaveCount(2);
  await expect(page.locator('#rlList .li').nth(0).locator('.chip')).toHaveAttribute('data-s', 'pass');
  await expect(page.locator('#rlList .li').nth(1).locator('.chip')).toHaveAttribute('data-s', 'review');
  await expect(page.locator('#rlList .li').nth(1)).toContainText('qizil chiziqdan chiqadi');
  if (process.env.GX_SHOTS) { await page.waitForTimeout(800); await page.screenshot({ path: `${process.env.GX_SHOTS}/qizil_chiziq_kocha.png` }); }
});
