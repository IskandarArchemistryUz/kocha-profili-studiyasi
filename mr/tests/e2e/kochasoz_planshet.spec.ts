import { test, expect, type Page } from './fx';

/* 23.12 (egasi: «Barcha servizlarga … kerak app») — Koʻchasoz planshetda: ish.
   Qabul testi: kesim va reja bitta oʻqda; chegara barmoq bilan suriladi, zona tortib qoʻyiladi va koʻchiriladi, qalam boʻladi va oʻchiradi. Holat kompyuterdagi Kesim oynasi bilan bitta. */
test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true, actionTimeout: 20_000 });
const T = (page: Page, s: string) => page.locator(`.kspl ${s}`);
const xatolar = (page: Page): string[] => { const e: string[] = []; page.on('pageerror', x => e.push(String(x))); return e; };
const S = (page: Page): Promise<any> => page.evaluate(() => { const s = (window as any).__ks.m.inst.state; return JSON.parse(JSON.stringify({ els: s.els, rl: s.rl, U: s.U, showU: s.showU, bL: s.bL, tplName: s.tplName })); });
const turlar = async (page: Page): Promise<string[]> => (await S(page)).els.map((e: any) => e[0]);
const jam = (s: any): number => Math.round(s.els.reduce((a: number, e: any) => a + e[1], 0) * 100) / 100;
async function och(page: Page): Promise<void> { await page.goto('./kochasoz.html?asosiy=1#/b'); await expect(T(page, '.kz').first()).toBeVisible({ timeout: 30_000 }); await page.waitForTimeout(1400); }
const yomon = (page: Page) => page.evaluate(() => { const o: string[] = []; for (const e of document.querySelectorAll<HTMLElement>('.kspl button:not(.kz), .kspl [role=slider]')) { const r = e.getBoundingClientRect(); if (!r.width || getComputedStyle(e).visibility === 'hidden' || e.closest('[hidden],[inert]')) continue;
  if (!e.closest('.chtp') && (r.left < -.5 || r.right > innerWidth + .5)) o.push(`chiqdi: ${e.textContent || e.ariaLabel}`); if (r.height < 43.5 || r.width < 43.5) o.push(`kichik ${Math.round(r.width)}×${Math.round(r.height)}: ${e.textContent || e.ariaLabel}`); } if (document.documentElement.scrollWidth > innerWidth) o.push('yon skroll'); return o; });
const boyoq = (page: Page) => page.evaluate(() => { const c = document.querySelector<HTMLCanvasElement>('.kspm canvas')!; const p = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < p.length; i += 64) if (Math.abs(p[i] - p[0]) + Math.abs(p[i + 1] - p[1]) + Math.abs(p[i + 2] - p[2]) > 24) n++; return n / (p.length / 64); });
async function sur(page: Page, a: [number, number], b: [number, number], kut = 0): Promise<void> { await page.mouse.move(...a); await page.mouse.down(); if (kut) await page.waitForTimeout(kut); for (let i = 1; i <= 12; i++) { await page.mouse.move(a[0] + (b[0] - a[0]) * i / 12, a[1] + (b[1] - a[1]) * i / 12); await page.waitForTimeout(12); } await page.waitForTimeout(260); await page.mouse.up(); await page.waitForTimeout(500); }
const qalam = (page: Page, P: [number, number][]) => page.evaluate(P => { const e = document.querySelector('.kspm')!, f = (t: string, q: number[]) => e.dispatchEvent(new PointerEvent(t, { pointerId: 31, pointerType: 'pen', clientX: q[0], clientY: q[1], bubbles: true })); P.forEach((q, i) => f(i ? 'pointermove' : 'pointerdown', q)); f('pointerup', P[P.length - 1]); }, P);
const orta = async (page: Page, i: number): Promise<{ x: number; y: number; w: number }> => { const id = (await T(page, '.kz').evaluateAll((l, i) => l.map((e, j) => [e.getBoundingClientRect().x, j]).sort((a, b) => a[0] - b[0])[i][1], i)); const r = (await T(page, '.kz').nth(id).boundingBox())!; return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; };

for (const [nom, w, h] of [['yotiq', 1180, 820], ['tik', 820, 1180]] as const) test(`Koʻchasoz planshet ${nom}: kesim, zonalar va reja bitta oʻqda; chegara suriladi, eni panelda`, async ({ page }) => {
  test.setTimeout(120_000); await page.setViewportSize({ width: w, height: h }); const errs = xatolar(page); await och(page);
  const a = await S(page), n = a.els.length; await expect(T(page, '.kz')).toHaveCount(n); expect(await boyoq(page)).toBeGreaterThan(.1); await expect.poll(() => yomon(page)).toEqual([]);
  const m = (await T(page, '.kspm').boundingBox())!, y = (await T(page, '.yon').boundingBox())!; if (h < w) expect(m.x + m.width).toBeLessThanOrEqual(y.x + 1); else expect(m.y + m.height).toBeLessThanOrEqual(y.y);
  // ichki chegara: jami oʻzgarmaydi, roʻparadagi juft chegara ham suriladi
  const d = (await T(page, '[data-ch="1"]').boundingBox())!; await sur(page, [d.x + 15, d.y + 38], [d.x + 15 + 20, d.y + 38]); const b = await S(page);
  expect(b.els[0][1]).toBeGreaterThan(a.els[0][1]); expect(b.els[1][1]).toBeLessThan(a.els[1][1]); expect(jam(b)).toBeCloseTo(jam(a), 2); if (a.els[0][0] === a.els[n - 1][0] && a.els[1][0] === a.els[n - 2][0]) expect(b.els[n - 1][1]).toBeCloseTo(b.els[0][1], 2);
  await T(page, '#ksOrqaga').tap(); await expect.poll(async () => (await S(page)).els[0][1]).toBe(a.els[0][1]); await page.waitForTimeout(900);
  // zona tanlanadi: eni chizgʻichda
  const i = a.els.findIndex((e: any) => e[0] === 'yash'), o = await orta(page, i); await page.touchscreen.tap(o.x, o.y); await expect(T(page, '.yon [data-cz=eni]')).toBeVisible(); await expect.poll(() => yomon(page)).toEqual([]);
  await T(page, '.yon [data-cz=eni]').focus(); await page.keyboard.press('ArrowRight'); await expect.poll(async () => (await S(page)).els[i][1]).toBeGreaterThan(a.els[i][1]); await T(page, '#ksYop').tap(); await T(page, '#ksSigdir').tap(); await expect.poll(async () => jam(await S(page))).toBe(a.rl);
  await page.waitForTimeout(400); const c = await S(page); await page.reload(); await expect(T(page, '.kz')).toHaveCount(n); expect((await S(page)).els).toEqual(c.els); expect(errs).toEqual([]);
});

test('Koʻchasoz planshetda: zona tortib qoʻyiladi, uzoq bosib koʻchiriladi, qalam boʻladi va oʻchiradi', async ({ page }) => {
  test.setTimeout(120_000); const errs = xatolar(page); await och(page); const a = await turlar(page), n = a.length;
  // tortib qoʻyish: tushgan joyida, juft tomoniga ham
  const p = (await T(page, '[data-tur=velo]').boundingBox())!, o1 = await orta(page, 1); await sur(page, [p.x + p.width / 2, p.y + 24], [o1.x - o1.w / 2, o1.y - 60]); await expect.poll(async () => (await turlar(page))[1]).toBe('velo'); expect((await turlar(page)).length).toBeGreaterThan(n);
  await T(page, '#ksOrqaga').tap(); await expect.poll(() => turlar(page)).toEqual(a); await page.waitForTimeout(900);
  // uzoq bosib koʻchirish: birinchi zona ikkinchining oʻrniga
  const k0 = await orta(page, 0), k1 = await orta(page, 1); await sur(page, [k0.x, k0.y], [k0.x + k1.w + 4, k0.y], 520); await expect.poll(async () => (await turlar(page)).slice(0, 2)).toEqual([a[1], a[0]]); await T(page, '#ksOrqaga').tap(); await expect.poll(() => turlar(page)).toEqual(a); await page.waitForTimeout(900);
  // qalam: tik chiziq boʻladi, chalkash chiziq oʻchiradi
  const g = a.indexOf('yash'), z = await orta(page, g), y = z.y - 200; await qalam(page, Array.from({ length: 12 }, (_, i) => [z.x, y + i * 12])); await expect.poll(async () => (await S(page)).els.length).toBe(n + 1); expect((await turlar(page)).slice(g, g + 2)).toEqual(['yash', 'yash']);
  await T(page, '#ksOrqaga').tap(); await expect.poll(() => turlar(page)).toEqual(a); await page.waitForTimeout(900);
  await qalam(page, Array.from({ length: 30 }, (_, i) => [z.x + (i % 6 < 3 ? i % 6 : 6 - i % 6) * 5 - 7, y + i * 3])); await expect.poll(async () => (await S(page)).els.length).toBeLessThan(n); expect(errs).toEqual([]);
});

test('Koʻchasoz planshetda: yaqinlashtirish, koʻz balandligi, bino qavati, yer osti, tayyor kesim', async ({ page }) => {
  test.setTimeout(120_000); const errs = xatolar(page); await och(page); const m = (await T(page, '.kspm').boundingBox())!, o1 = await orta(page, 3);
  await page.mouse.move(o1.x, o1.y - 120); for (let i = 0; i < 3; i++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(60); } await page.waitForTimeout(400); const o2 = await orta(page, 3); expect(o2.w).toBeGreaterThan(o1.w * 1.3); await expect(T(page, '.kmn')).toBeVisible();
  // barmoq ostidagi joy qochmaydi; chizma ekrandan chiqib ketmaydi
  expect(Math.abs(o2.x - o1.x)).toBeLessThan(6); await sur(page, [m.x + 300, m.y + 200], [m.x + 1500, m.y + 900]); await page.waitForTimeout(600); expect(await boyoq(page)).toBeGreaterThan(.05); await T(page, '.kmn').tap(); await page.waitForTimeout(700); await expect(T(page, '.kmn')).toBeHidden();
  await page.touchscreen.tap(m.x + 8, m.y + 160); await expect(T(page, '[data-cz=bL]')).toBeVisible(); const q = (await S(page)).bL; await T(page, '[data-cz=bL]').focus(); await page.keyboard.press('ArrowUp'); await expect.poll(async () => (await S(page)).bL).toBe(q + 1);
  await T(page, '.kso [data-v="3"]').tap(); for (const v of [4, 5, 6, 3]) { await T(page, `[data-koz="${v}"]`).tap(); await page.waitForTimeout(700); expect(await boyoq(page)).toBeGreaterThan(.1); } await expect.poll(() => yomon(page)).toEqual([]);
  await T(page, '.kso [data-v="2"]').tap(); await page.waitForTimeout(700); expect(await boyoq(page)).toBeGreaterThan(.05); await T(page, '.kso [data-v="0"]').tap();
  await T(page, '[data-b=tarmoq]').tap(); await T(page, '#ksTarmoq').tap(); await expect.poll(async () => { const s = await S(page); return s.showU && s.U.length; }).toBeGreaterThan(3); await expect(T(page, '.trm')).toBeVisible();
  await T(page, '[data-b=andoza]').tap(); await T(page, '[data-g=ks]').tap(); await T(page, '.kand button').filter({ hasText: 'Mahalla koʻchasi' }).tap(); await expect.poll(async () => (await S(page)).tplName).toBe('Mahalla koʻchasi'); await page.waitForTimeout(1000); await expect(T(page, '.kz')).toHaveCount((await S(page)).els.length); await expect.poll(() => yomon(page)).toEqual([]);
  await T(page, '#ksMenyu').tap(); await T(page, '#ksToliq').tap(); await expect(page.locator('.ws-b')).toBeVisible({ timeout: 20_000 }); await page.locator('#ksQayt').tap(); await expect(T(page, '.kz').first()).toBeVisible({ timeout: 20_000 }); expect(errs).toEqual([]);
});
