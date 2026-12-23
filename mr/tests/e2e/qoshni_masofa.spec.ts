import { test, expect } from './fx';

/**
 * 23.12 (egasi: «yonidagi qoʻshni obyektga ham yaqin qilib qurib qoʻyyapti, fasadma-fasad tomonini»): uchastkadan tashqaridagi mavjud
 * uy hisobga olinadi — ShNQ 2.07.01-23, 79-band, 2-jadval: uzun fasadlar orasi ≥ Hmax (7-izoh, insolyatsiya tekshiruvi bilan; toʻliq — 2·Hmax).
 */
const O = [69.2797, 41.3111], kx = 111_320 * Math.cos(O[1] * Math.PI / 180), ky = 111_132, ll = (x: number, y: number) => ({ lon: O[0] + x / kx, lat: O[1] + y / ky });
const uy = (id: number, x0: number, y0: number, x1: number, y1: number, levels: number) => ({ type: 'way', id, tags: { building: 'apartments', 'building:levels': String(levels) }, geometry: [ll(x0, y0), ll(x1, y0), ll(x1, y1), ll(x0, y1), ll(x0, y0)] });

test('generator qoʻshni mavjud uydan fasadma-fasad meʼyoriy masofada quradi', async ({ page, context }) => {
  test.setTimeout(180_000);
  await context.route(/^(?!http:\/\/127\.0\.0\.1)/, r => r.abort());
  await context.route(/overpass|interpreter/, r => r.fulfill({ json: { elements: [uy(1, -100, -102, 100, -88, 9), uy(2, -190, 100, -170, 130, 5), { type: 'way', id: 9, tags: { highway: 'residential' }, geometry: [ll(-300, -150), ll(300, -150)] }] } }));   // 1 — janubda, chegaradan 8 m
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('#ctxLoad'); await expect(page.locator('#ctxSt')).toContainText('bino', { timeout: 30_000 });
  await page.evaluate(() => { const ed = (window as any).__mr, o = ed.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180);
    ed.store.dispatch({ type: 'setSite', rings: [[[-120, -80], [120, -80], [120, 80], [-120, 80]].map(p => [o[0] + p[0] / mx, o[1] + p[1] / 111132])] }); });
  await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.nbrs?.length ?? 0)).toBeGreaterThan(0);
  await page.click('[data-step=hajm]');
  for (const t of (process.env.QM_TYPES ?? 'perimetr,qatorlar').split(',')) {
    await page.selectOption('#genBlock', '0');
    await page.evaluate(t => { (window as any).__mr.gen.typology = t; }, t); await page.click('#genGo');
    await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.buildings.length), { timeout: 60_000 }).toBeGreaterThan(1);
    // qoʻshni uy fasadi (y = −88) ustidagi oraliq: masofa va shu juftning Hmax i
    const xs = await page.evaluate(() => { const d = (window as any).__mr.store.doc, o = d.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), n = d.nbrs.find((q: any) => q.id === 1), top = Math.max(...n.ring.map((p: number[]) => (p[1] - o[1]) * 111132));
      return d.buildings.filter((b: any) => b.gen?.kind !== 'arka').map((b: any) => { const r = b.footprint.map((p: number[]) => [(p[0] - o[0]) * mx, (p[1] - o[1]) * 111132]); return { d: Math.min(...r.map((p: number[]) => p[1])) - top, f: b.floors, h: n.h, w: Math.max(...r.map((p: number[]) => p[0])) - Math.min(...r.map((p: number[]) => p[0])) }; }); });
    const near = xs.reduce((a: any, b: any) => (b.d < a.d ? b : a));
    console.log(t, xs.length, 'bino; eng yaqini', near.d.toFixed(1), 'm,', near.f, 'qavat; qoʻshni', near.h, 'm; qavatlar yigʻindisi', xs.reduce((s: number, x: any) => s + x.f, 0));
    if (process.env.GX_SHOTS) { await page.waitForTimeout(800); await page.screenshot({ path: `${process.env.GX_SHOTS}/qoshni_${process.env.QM_TAG ?? 'yangi'}_${t}.png` }); }
    for (const x of xs) if (x.w > 20) expect.soft(x.d, `${t}: ${x.f} qavat`).toBeGreaterThanOrEqual(Math.max(x.h, x.f * 3) - 0.6);
  }
});
