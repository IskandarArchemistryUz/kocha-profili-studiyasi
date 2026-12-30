/* Rejada devor chizish: qiya va ketma-ket devor, yoy, doira va oval, uzunlikni yozish, uchidan choʻzish, maslahat satri qavat tugmasini yopmasligi */
import { test, type Page } from './fx';
import { VAQT, begona, expect, xatolar } from './binokor_fx';

test.describe.configure({ timeout: VAQT });
declare const BINOKOR: { holat(): any };
declare const BP: any;
declare const OQ: any;
declare const YOY: any;

type Joy = (x: number, y: number) => [number, number];
const devorlar = (page: Page) => page.evaluate(() => { const S = BINOKOR.holat(); return S.M.el.filter((e: any) => e.cat === 'wall' && e.level === 'L2' && !/^[TF]400$/.test(e.type)).map((e: any) => { const g = BP.pos(S.M, e); return { id: e.id, a: [g.a.x, g.a.y], b: [g.b.x, g.b.y], ...OQ.uzunligi(S, e.id) }; }); });
const xona = (page: Page) => page.evaluate(() => BP.xonalar(BINOKOR.holat().M, 'L2').length);
/** boʻsh loyihani ochadi va «Devor» asbobini tanlaydi */
async function chizishga(page: Page): Promise<Joy> {
  await begona(page); await page.addInitScript(() => localStorage.setItem('mr-lang', 'uz'));
  await page.goto('./binokor.html'); await page.click('#bkpNew'); await page.waitForURL(/binokor\.html\?p=s_/);
  await page.waitForFunction(() => typeof BINOKOR !== 'undefined' && !!BINOKOR.holat()); await expect(page.locator('#reja .oqd')).toHaveCount(7);
  await page.click('[data-amal=asbob][data-v=devor]'); return joylar(page);
}
/** model nuqtasini (mm) ekran nuqtasiga oʻgiradigan funksiya: reja yangi oʻlchamga joylashib boʻlgach olinadi */
async function joylar(page: Page): Promise<Joy> {
  await page.waitForTimeout(700); const o = await page.evaluate(() => { const S = BINOKOR.holat(), M = (k: string) => { const g = document.querySelector(`#reja [data-oq="${k}"]`)!.getBoundingClientRect(); return [g.x + g.width / 2, g.y + g.height / 2]; }; const X = S.oq.x, Y = S.oq.y, a = M('x:' + X[0][0]), b = M('x:' + X[X.length - 1][0]), c = M('y:' + Y[0][0]); return { x0: a[0], s: (b[0] - a[0]) / (X[X.length - 1][1] - X[0][1]), y0: c[1] }; });
  return (x, y) => [o.x0 + x * o.s, o.y0 + y * o.s];
}
const bor = async (page: Page, j: [number, number]) => { await page.mouse.move(j[0] - 9, j[1] - 5); await page.mouse.move(j[0], j[1], { steps: 3 }); await page.waitForTimeout(120); };
const bos = async (page: Page, j: [number, number]) => { await bor(page, j); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(120); };
const tort = async (page: Page, a: [number, number], b: [number, number]) => { await bor(page, a); await page.mouse.down(); await page.mouse.move(b[0], b[1], { steps: 8 }); await page.waitForTimeout(120); await page.mouse.up(); await page.waitForTimeout(150); };

test('Qiya tortilgan devor qiya chiziladi, uchi tashqi devorga yetib boradi va xonani boʻladi', async ({ page }) => {
  const X = xatolar(page), j = await chizishga(page);
  await tort(page, j(4000, 500), j(8000, 11600));
  await expect.poll(async () => (await devorlar(page)).length).toBe(1);
  const [w] = await devorlar(page); expect(w.qiya).toBe(true); expect(w.ochiq).toEqual([]); expect(await xona(page)).toBe(2); expect(X).toEqual([]);
});

test('Devorlar ketma-ket chiziladi, uzunligi yoziladi, devorga yetganda zanjir tugaydi', async ({ page }) => {
  const X = xatolar(page), j = await chizishga(page);
  await bos(page, j(9000, 200)); await bor(page, j(9000, 3000)); await page.keyboard.type('4,2');
  await expect(page.locator('#reja')).toContainText('4,2'); await page.keyboard.press('Enter');
  await expect.poll(async () => (await devorlar(page)).length).toBe(1);
  expect((await devorlar(page))[0]).toMatchObject({ v: 4200, qiya: false });
  await bos(page, j(17700, 4400));   // birinchi devorning uchidan davom etadi
  await expect.poll(async () => (await devorlar(page)).length).toBe(2); expect(await xona(page)).toBe(2);
  await bor(page, j(14000, 9000)); await page.mouse.down(); await page.mouse.up();   // zanjir tugagan: bu bosish yangi devorni boshlaydi, chizmaydi
  expect((await devorlar(page)).length).toBe(2); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await expect(page.locator('[data-amal=asbob][data-v=devor]')).toHaveAttribute('aria-pressed', 'false'); expect(X).toEqual([]);
});

test('Tanlangan devor uchidan ushlab choʻziladi, uzunligi panelda yoziladi', async ({ page }) => {
  const X = xatolar(page); let j = await chizishga(page);
  await tort(page, j(9000, 200), j(9000, 7000)); await expect(page.locator('#xabar')).toContainText('ochiq');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); expect(await xona(page)).toBe(1); j = await joylar(page);
  await bos(page, j(9000, 3500)); await expect(page.locator('#reja [data-uch]')).toHaveCount(2); await page.waitForTimeout(700);
  const uz = page.getByLabel('Uzunligi, m'); await expect(uz).toBeVisible(); await uz.fill('5'); await uz.press('Enter');
  await expect.poll(async () => (await devorlar(page))[0].v).toBe(5000);
  const uch = page.locator('#reja [data-uch]').last(), q = (await uch.boundingBox())!, r = await page.evaluate(() => { const g = document.querySelector('#reja')!.getBoundingClientRect(); return g.y + g.height; });
  await tort(page, [q.x + q.width / 2, q.y + q.height / 2], [q.x + q.width / 2, Math.min(r - 30, q.y + 2000)]);
  await expect.poll(() => xona(page)).toBe(2); expect((await devorlar(page))[0].ochiq).toEqual([]); expect(X).toEqual([]);
});

for (const [w, h] of [[1198, 743], [1024, 498], [390, 780]]) test(`Maslahat satri qavat tugmasini yopmaydi (${w}×${h})`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h }); await chizishga(page);
  const ustma = () => page.evaluate(() => { const q = (e: Element | null) => e && e.getClientRects().length ? e.getBoundingClientRect() : null, k = q(document.querySelector('#koz'))!, p = q(document.querySelector('#asbob p')); return p ? p.left < k.right && p.right > k.left && p.top < k.bottom && p.bottom > k.top : null; });
  expect(await ustma()).toBe(false);
});

/** L2 dagi bukilgan devorlar: yoyning oʻzi, doira va ovalning esa bitta umumiy shakli */
const bukilgan = (page: Page) => page.evaluate(() => { const S = BINOKOR.holat(), k = new Set<string>(); return S.M.el.filter((e: any) => e.cat === 'wall' && e.level === 'L2' && YOY.yoymi(e) && !k.has(e.yoy || e.id) && k.add(e.yoy || e.id)).map((e: any) => { const s = YOY.shakl(S.M, e); return { id: e.id, t: s.t, c: s.c.map(Math.round), R: Math.round(s.t === 'yoy' ? s.R : s.r[0]), r1: s.t === 'yoy' ? 0 : Math.round(s.r[1]) }; }); });
const shakl = async (page: Page, v: string) => { await page.click(`#shakl [data-v=${v}]`); await expect(page.locator(`#shakl [data-v=${v}]`)).toHaveAttribute('aria-pressed', 'true'); };
const qoy = async (page: Page) => { await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await expect(page.locator('[data-amal=asbob][data-v=devor]')).toHaveAttribute('aria-pressed', 'false'); return joylar(page); };

test('Yoy devor ikki uchi va egilishi bilan chiziladi, tanlangach radiusi panelda yoziladi', async ({ page }) => {
  const X = xatolar(page); let j = await chizishga(page); await shakl(page, 'yoy');
  await bos(page, j(3000, 200)); await bos(page, j(9000, 200)); await bor(page, j(6000, 3000)); await expect(page.locator('#reja')).toContainText('adius');
  await bos(page, j(6000, 3000)); await expect.poll(async () => (await bukilgan(page)).map((w: any) => w.t)).toEqual(['yoy']); expect(await xona(page)).toBe(2);
  j = await qoy(page); const o = await page.evaluate(() => { const S = BINOKOR.holat(), s = YOY.shakl(S.M, S.M.el.find((e: any) => e.arc && e.level === 'L2')); return [s.m.x, s.m.y]; });
  await bos(page, j(o[0], o[1])); await expect(page.locator('#reja [data-uch]')).toHaveCount(3);
  const r = page.getByLabel('Radiusi, m'); await expect(r).toBeVisible(); await r.fill('4'); await r.press('Enter');
  await expect.poll(async () => Math.abs((await bukilgan(page))[0].R - 4000)).toBeLessThan(5); expect(await xona(page)).toBe(2); expect(X).toEqual([]);
});

test('Doira xona markazi va radiusi bilan chiziladi, suriladi va oʻchiriladi', async ({ page }) => {
  const X = xatolar(page); let j = await chizishga(page); await shakl(page, 'doira');
  await bos(page, j(9000, 6000)); await bor(page, j(11000, 6400)); await page.keyboard.type('2,5'); await page.keyboard.press('Enter');
  await expect.poll(() => bukilgan(page)).toMatchObject([{ t: 'doira', R: 2500, r1: 2500 }]); expect(await xona(page)).toBe(2);
  j = await qoy(page); const [w] = await bukilgan(page), k = 2500 * Math.SQRT1_2, n: [number, number] = [w.c[0] - k, w.c[1] - k];
  await bos(page, j(n[0], n[1])); await expect(page.locator('#panel')).toContainText('Doira devor'); await page.waitForTimeout(700); j = await joylar(page);
  await tort(page, j(n[0], n[1]), j(n[0] + 2000, n[1])); await expect.poll(async () => (await bukilgan(page))[0].c[0]).toBeGreaterThan(w.c[0] + 1500);
  expect((await bukilgan(page))[0]).toMatchObject({ R: 2500, r1: 2500 }); await page.keyboard.press('Delete'); await expect.poll(() => bukilgan(page)).toEqual([]); expect(await xona(page)).toBe(1); expect(X).toEqual([]);
});

test('Oval xona oʻlchami yozib chiziladi, devoriga eshik qoʻyiladi', async ({ page }) => {
  const X = xatolar(page), j = await chizishga(page); await shakl(page, 'oval');
  await bos(page, j(9000, 6000)); await bor(page, j(11000, 7400)); await page.keyboard.type('6x4'); await page.keyboard.press('Enter');
  await expect.poll(() => bukilgan(page)).toMatchObject([{ t: 'oval', R: 3000, r1: 2000 }]);
  await page.click('[data-amal=asbob][data-v=eshik]'); const [w] = await bukilgan(page), eshik = () => page.evaluate(() => { const S = BINOKOR.holat(); return S.M.el.filter((e: any) => { const h = e.cat === 'door' && S.M.el.find((w: any) => w.id === e.host); return h && h.level === 'L2' && YOY.halqami(h); }).length; });
  await bos(page, j(w.c[0] + 3000 * Math.SQRT1_2, w.c[1] + 2000 * Math.SQRT1_2)); await expect.poll(eshik).toBe(1); expect(await xona(page)).toBe(2); expect(X).toEqual([]);
});
