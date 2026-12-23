import { test, expect } from './fx';
import { frame, type XY } from '../../src/core/geo';

/** V3: qavat albomida «Variantlar» — joriy reja + generator variantlari, aralashma slayderlari, qoʻllash → «Reja» (tahrir, Orqaga bilan qaytariladi) */
for (const [w, dark] of [[1440, false], [1024, true]] as const) test(`reja variantlari (V3) · ${w}px${dark ? ' · tungi' : ''}`, async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: w, height: 860 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  if (dark) await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.click('[data-step=uchastka]');
  await page.fill('#rw', '120'); await page.fill('#rh', '100'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await page.click('[data-step=kvartira]');
  await expect(page.locator('#aptPlan')).toContainText('xonadon');
  await page.click('#planEditBtn');
  await page.click('#albView [data-view=variantlar]');
  await expect(page.locator('#albVars .alb-var[data-var=A]')).toContainText('Joriy');
  // 23.12: joriy reja takrorlanmaydi — boshqa boʻlinish topilmasa shu aytiladi
  const xil = async (): Promise<string[]> => page.locator('#albVars .alb-var-th').evaluateAll(xs => xs.map(x => [...x.querySelectorAll('[data-apt]')].map(a => a.getAttribute('d') ?? a.getAttribute('points') ?? a.innerHTML).sort().join('|')));
  const k0 = await xil(); expect(new Set(k0).size).toBe(k0.length); if (k0.length < 2) await expect(page.locator('#albVars')).toContainText('boshqa variant topa olmadi');
  await expect(page.locator('#albVars .alb-var-th svg').first()).toBeVisible();
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/v3_${w}${dark ? 'd' : 'l'}.png` });
  // aralashmani oʻzgartirish va yangilash
  await page.locator('#albVars .alb-mix input[type=range]').first().evaluate(e => { const i = e as HTMLInputElement; i.value = '60'; i.dispatchEvent(new Event('input')); });
  await page.click('#albVarsGo');
  await expect(page.locator('#albVars .alb-var').first()).toBeVisible();
  // 23.12: genplanda boshqa bino bosilsa — variantlar shu binoniki (kartalar bir konturda); hech boʻlmasa bitta binoda boshqa boʻlinish topiladi
  const cards = page.locator('#albVars .alb-var'), kontur = () => page.locator('#albVars .alb-var-th svg').evaluateAll(xs => xs.map(x => x.getAttribute('viewBox')));
  let topildi = await cards.count() > 1;
  for (let i = 1; i < await page.locator('#album .alb-gpbox [data-bld]').count() && !topildi; i++) {
    await page.locator('#album .alb-gpbox [data-bld]').nth(i).click();
    const v = await kontur(); expect(new Set(v).size, `${i + 1}-bino`).toBe(1); topildi = v.length > 1;
  }
  expect(topildi).toBe(true);
  // tavsiya — joriy boʻlmagan variantni qoʻllash → reja koʻrinishi, Orqaga faol
  const apply = page.locator('#albVars [data-var-apply]:not([disabled])').first();
  await apply.click();
  await expect(page.locator('#albView [data-view=reja]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#albUndo')).toBeEnabled();
  await expect(page.locator('#albSave')).toBeEnabled();
  await page.click('#albUndo');
  await page.click('#albView [data-view=variantlar]');
  await expect(page.locator('#albVars .alb-var[data-var=A]')).toBeVisible();
});

/** 23.12: variant oʻz zina-lifti va derazalari bilan ochiladi va saqlanadi. Ilgari 36 × 16 m blokda kichik kvartirali variant saqlangach joriy rejaning zina-lifti ustida qolardi */
test('tanlangan variant saqlangach butun qoladi: kvartiralar oʻz zina-lifti atrofida', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 860 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.waitForFunction(() => !!(window as any).__mr?.store?.doc?.origin);
  await page.getByRole('button', { name: 'Qoʻyish' }).first().click();   // uchastka qoʻyilgach qadamlar ochiladi
  const fr = frame(await page.evaluate(() => (window as any).__mr.store.doc.origin)), blok = ([[0, 0], [36, 0], [36, 16], [0, 16]] as XY[]).map(p => fr.toGeo(p));
  await page.evaluate(footprint => (window as any).__mr.store.dispatch({ type: 'replaceGroup', grp: 'q1', sections: [{ footprint, floors: 9, nonRes: 1, use: 'turar', kind: 'seksiya' }] }), blok);
  await page.click('[data-step=kvartira]'); await expect(page.locator('#aptPlan')).toBeVisible();
  await page.click('#planEditBtn'); const kv = page.locator('#albPlan [data-apt]'), n0 = await kv.count(); expect(n0).toBeGreaterThan(5);
  // insolyatsiya joriy rejada bir marta hisoblanadi — variantda ham har derazaning soati chiqadi (derazalar boshqa boʻlingan)
  await page.click('#albView [data-view=insol]'); await page.click('#albInsolGo'); await expect(page.locator('#albInsolKpi')).toBeVisible({ timeout: 60_000 });
  await page.click('#albView [data-view=variantlar]');
  for (const [i, v] of [80, 20, 0, 0].entries()) await page.locator('#albVars .alb-mix input[type=range]').nth(i).evaluate((e, x) => { (e as HTMLInputElement).value = String(x); e.dispatchEvent(new Event('input')); }, v);
  await page.click('#albVarsGo');
  const B = page.locator('#albVars .alb-var[data-var=B]'); await expect(B).toBeVisible();
  const n1 = await B.locator('.alb-var-th [data-apt]').count(); expect(n1).not.toBe(n0); await expect(B).not.toContainText('qoida buzilgan');
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/v3_kichik.png` });
  await B.locator('[data-var-apply]').click(); await expect(kv).toHaveCount(n1);
  await page.click('#albUndo'); await expect(kv).toHaveCount(n0);
  await page.click('#albView [data-view=variantlar]'); await B.locator('[data-var-apply]').click();
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/v3_kichik_reja.png` });
  await page.click('#albView [data-view=insol]'); await expect(page.locator('#albInsolKpi')).toBeVisible();
  const soat = await page.locator('#albPlan [data-win] text').allTextContents(); expect(soat.length).toBeGreaterThan(20); expect(soat.filter(t => t === '—')).toHaveLength(0);
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/v3_kichik_insol.png` });
  await page.click('#albView [data-view=reja]');
  await page.click('#albSave'); await expect(kv).toHaveCount(n1); await page.click('#albClose');
  await expect(page.locator('#planEditClear')).toBeVisible(); await expect(page.locator('#aptPlan')).not.toContainText('eskirgan');
  await expect(page.locator('#aptPlan b').first()).toHaveText(new RegExp(`${n1 * 8}`));
  const e = await page.evaluate(() => (window as any).__mr.store.doc.buildings[0].planEdit), pin = (p: XY, r: XY[]) => r.reduce((c, a, i) => { const b = r[(i + 1) % r.length]; return a[1] > p[1] !== b[1] > p[1] && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0] ? !c : c; }, false);
  const zl = [...e.core.plan.stairs, ...e.core.plan.lifts] as XY[][], apts = e.apts.map((a: any) => a.ring.map(fr.toLocal)) as XY[][];
  expect(zl.length).toBeGreaterThanOrEqual(3); for (const z of zl) { const c: XY = [z.reduce((t, p) => t + p[0], 0) / z.length, z.reduce((t, p) => t + p[1], 0) / z.length]; expect(apts.some(r => pin(c, r))).toBe(false); }
  // qayta ochilganda ham shu reja; «Asl reja» — generator rejasi, saqlangach hujjatdagi tahrir oʻchadi
  await page.click('#planEditBtn'); await expect(kv).toHaveCount(n1); await page.click('#albReset'); await expect(kv).toHaveCount(n0);
  await page.click('#albSave'); await page.click('#albClose'); await expect(page.locator('#planEditClear')).toHaveCount(0);
  await expect(page.locator('#aptPlan b').first()).toHaveText(new RegExp(`${n0 * 8}`));
  expect(await page.evaluate(() => (window as any).__mr.store.doc.buildings[0].planEdit ?? null)).toBeNull();
});
