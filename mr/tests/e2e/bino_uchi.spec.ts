import { test, expect } from './fx';
import type { Page } from '@playwright/test';
// @ts-ignore
import * as fs from 'node:fs';
import { frame } from '../../src/core/geo';

/** 23.12 (egasi, L7 va L2.3): 8-qadamda uchi rejaga sigʻmagan binolar uchun «Bino uchlarini moslash» (core/fitends fitEnds), umurtqaga yopishgan
 *  oʻrta qanot uchun «Qanotni olib tashlash» (dropWing). Hech biri oʻzicha boʻlmaydi; bosilgani tarixda bitta amal */
const R = (x0: number, y0: number, x1: number, y1: number) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const L = (a: number, b: number, D: number) => [[0, 0], [a, 0], [a, D], [D, D], [D, b], [0, b]];
const E = [[0, 0], [66, 0], [66, 39], [51, 39], [51, 15], [40.5, 15], [40.5, 39], [25.5, 39], [25.5, 15], [15, 15], [15, 39], [0, 39]];
type G = (r: number[][]) => [number, number][];
/** yangi loyiha, uchastka 120 × 100 m; qaytaradi: metrdan geografik koordinataga */
const loyiha = async (page: Page): Promise<G> => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.waitForFunction(() => !!(window as any).__mr?.store?.doc?.origin);
  await page.getByRole('button', { name: 'Qoʻyish' }).first().click();   // uchastka qoʻyilgach qadamlar ochiladi
  const fr = frame(await page.evaluate(() => (window as any).__mr.store.doc.origin)); return r => r.map(p => fr.toGeo(p as [number, number]) as [number, number]);
};
const ochish = async (page: Page, floors: number, rings: number[][][], garaj?: { ring: number[][]; at: number[] }): Promise<void> => {
  const geo = await loyiha(page);
  await page.evaluate(q => (window as any).__mr.store.dispatch({ type: 'replaceGroup', grp: 'q1', sections: q.rings.map(footprint => ({ footprint, floors: q.floors, nonRes: 1, use: 'turar', kind: 'seksiya' })),
    ...(q.garaj ? { garage: { kind: 'yer_osti', ring: q.garaj.ring, levels: 1, spaces: 1, stalls: [q.garaj.ring], entries: [{ at: q.garaj.at, kind: 'rampa', dir: 0 }] } } : {}) }),
    { floors, rings: rings.map(geo), garaj: garaj ? { ring: geo(garaj.ring), at: geo([garaj.at])[0] } : null });
  await page.click('[data-step=kvartira]'); await expect(page.locator('#aptPlan')).toBeVisible();
};
const kontur = (page: Page): Promise<string> => page.evaluate(() => JSON.stringify((window as any).__mr.store.doc.buildings.map((b: any) => b.footprint)));
const soni = async (page: Page): Promise<number> => parseInt((await page.locator('#aptPlan b').first().innerText()).replace(/\D/g, ''), 10);
const rasm = async (page: Page, n: string): Promise<void> => { if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/bino_uchi_${n}.png` }); };

for (const [w, dark] of [[1440, false], [1024, true]] as const) test(`ortiqcha uch qoʻshni seksiyaga oʻtadi va bitta bekor qilish bilan qaytadi · ${w}px${dark ? ' · tungi' : ''}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 900 });
  await ochish(page, 5, [L(33, 33, 15), R(33, 0, 53, 15), R(0, 33, 15, 53)]);
  if (dark) await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  const note = page.locator('#aptEnds'); await expect(note).toContainText('1 ta bino'); await expect(note).toContainText('m²');
  const n0 = await soni(page), k0 = await kontur(page); await note.scrollIntoViewIfNeeded(); await rasm(page, `oldin_${w}`);
  await page.click('#endsFit');
  await expect(note).toHaveCount(0); expect(await soni(page)).toBeGreaterThan(n0); expect(await kontur(page)).not.toBe(k0); await rasm(page, `keyin_${w}`);
  // avtomatik tuzatish: binolar «qoʻlda tahrirlangan» boʻlib qolmaydi (qayta generatsiyadan oldin soʻralmaydi)
  expect(await page.evaluate(() => (window as any).__mr.store.doc.buildings.some((b: any) => b.gen.edited))).toBe(false);
  await page.evaluate(() => (window as any).__mr.store.undo());
  await expect(page.locator('#endsFit')).toBeEnabled(); expect(await kontur(page)).toBe(k0); expect(await soni(page)).toBe(n0);
});
test('qoʻshnisining eni boshqa: chok surilmaydi, sababi va keyingi qadam aytiladi', async ({ page }) => {
  await ochish(page, 5, [L(33, 33, 15), R(33, 0, 53, 12), R(0, 33, 12, 53)]);
  const k0 = await kontur(page); await page.click('#endsFit');
  await expect(page.locator('#aptEnds')).toContainText('Avtomatik moslab boʻlmadi'); await expect(page.locator('#endsFit')).toHaveCount(0); expect(await kontur(page)).toBe(k0);
});
test('E shakl: rejaga kirmagan oʻrta qanot olib tashlanadi', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ochish(page, 9, [E]);
  const note = page.locator('#aptWing'), uch = () => page.evaluate(() => (window as any).__mr.store.doc.buildings[0].footprint.length);
  await expect(note).toContainText('1-bino, 360 m²'); await note.scrollIntoViewIfNeeded(); await rasm(page, 'qanot_oldin');
  const n0 = await soni(page); await note.getByRole('button', { name: 'Qanotni olib tashlash' }).click();
  await expect(note).toHaveCount(0); expect(await uch()).toBe(8); expect(await soni(page)).toBe(n0); await rasm(page, 'qanot_keyin');
  await page.evaluate(() => (window as any).__mr.store.undo()); await expect(note).toBeVisible(); expect(await uch()).toBe(12);
});
test('rejasi toʻla bino: ogohlantirish yoʻq', async ({ page }) => {
  await ochish(page, 9, [R(0, 0, 36, 15)]);
  await expect(page.locator('#aptEnds')).toHaveCount(0); await expect(page.locator('#aptWing')).toHaveCount(0);
});
type Garaj = { grp: string; kirish: [number, number]; talab: number; reja: string; joy: number; sath: number; sigim: number; yadro: [number, number][] };
const garajlar = (page: Page): Promise<Garaj[]> => page.evaluate(() => (window as any).__mr.store.doc.garages.map((g: any) => ({ grp: g.grp, kirish: g.entries.find((e: any) => e.kind === 'rampa').at, talab: g.need ?? 0, reja: JSON.stringify([g.stalls, g.cores, g.spaces]),
  joy: g.stalls.length, sath: g.levels, sigim: g.spaces, yadro: (g.cores ?? []).map((q: number[][]) => [q.reduce((t, z) => t + z[0], 0) / q.length, q.reduce((t, z) => t + z[1], 0) / q.length]) })));
/** kirish belgisi rampa ogʻziga taqaladi (core/parkyol, 2 m gacha), boshqa chetga koʻchmaydi */
const siljish = (a: Garaj, b: Garaj): number => { const [x, y] = frame(a.kirish).toLocal(b.kirish); return Math.hypot(x, y); };
test('yer osti parkovkasi: garaj rejasi yangi zina-lift oʻrniga moslanadi, kirish joyi va sathlar soni oʻsha', async ({ page }) => {
  await ochish(page, 5, [L(33, 33, 15), R(33, 0, 53, 15), R(0, 33, 15, 53)], { ring: R(1, 1, 61, 61), at: [61, 40] });
  await expect(page.locator('#endsFit')).toBeVisible(); const [g0] = await garajlar(page); await page.click('#endsFit'); await expect(page.locator('#aptEnds')).toHaveCount(0);
  const [g1] = await garajlar(page); expect(siljish(g0, g1)).toBeLessThan(2.1); expect(g1.sath).toBe(1); expect(g1.joy).toBeGreaterThan(40); expect(g1.sigim).toBe(g1.joy);
  // burchak seksiyasining zina-lift tuguni garajda ham oʻsha joyda
  const mr = (): Promise<number> => page.evaluate(y => { const m = (window as any).__mr, b = m.store.doc.buildings[0].footprint, xs = b.map((p: number[]) => p[0]), ys = b.map((p: number[]) => p[1]); return y.filter((c: number[]) => c[0] > Math.min(...xs) && c[0] < Math.max(...xs) && c[1] > Math.min(...ys) && c[1] < Math.max(...ys)).length; }, g1.yadro);
  expect(await mr()).toBeGreaterThan(0);
  await page.evaluate(() => (window as any).__mr.store.undo()); expect((await garajlar(page))[0].reja).toBe(g0.reja);
});
const F = 'tests/fixtures/etalon/etalon-mu.archemistry.json';
test('chok surilgach oʻzgargan guruhning garaji talabga yetadi, soni xabarda aytiladi, qoʻshni garajlarga tegilmaydi', async ({ page }) => {
  test.skip(!fs.existsSync(F), 'etalon fayl yoʻq'); test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('./');
  await page.setInputFiles('#file', { name: 'mu.archemistry.json', mimeType: 'application/json', buffer: fs.readFileSync(F) });
  await expect(page).toHaveURL(/#\/p\/p_/); await page.waitForFunction(() => !!(window as any).__mr?.store?.doc?.garages?.length);
  // eski loyihada garajning joylari chizilmagan (faqat konturi va soni): sathdagi joylar soni qadar yozib qoʻyiladi
  await page.evaluate(() => { const s = (window as any).__mr.store; for (const g of s.doc.garages) s.dispatch({ type: 'updateGarage', id: g.id, patch: { stalls: Array.from({ length: Math.round(g.spaces / g.levels) }, () => g.ring.slice(0, 4)) } }); });
  await page.click('[data-step=kvartira]'); await expect(page.locator('#endsFit')).toBeVisible({ timeout: 30_000 });
  const bino = (): Promise<Record<string, [string, string]>> => page.evaluate(() => Object.fromEntries((window as any).__mr.store.doc.buildings.map((b: any) => [b.id, [b.gen?.grp ?? '', JSON.stringify(b.footprint)]])));
  const g0 = await garajlar(page), b0 = await bino(); await page.click('#endsFit'); await expect(page.locator('#endsFit')).toHaveCount(0, { timeout: 60_000 });
  const g1 = await garajlar(page), b1 = await bino(), grps = new Set(Object.keys(b0).filter(k => b1[k][1] !== b0[k][1]).map(k => b0[k][0])); expect(grps.size).toBeGreaterThan(0);
  for (const [i, g] of g0.entries()) {
    expect(siljish(g, g1[i])).toBeLessThan(2.1);
    if (!grps.has(g.grp)) { expect(g1[i].reja, g.grp).toBe(g.reja); continue; }
    expect(g1[i].joy * g1[i].sath, g.grp).toBe(g1[i].sigim); expect(g1[i].sigim, g.grp).toBeGreaterThanOrEqual(g1[i].talab);
  }
  const jami = (gs: Garaj[]): string => String(gs.reduce((t, g) => t + g.sigim, 0)), matn = (await page.locator('.toast[role=status]').innerText()).replace(/(\d)\s(?=\d{3})/g, '$1');
  expect(jami(g1)).not.toBe(jami(g0)); expect(matn).toContain(`avtoturargoh joylari: ${jami(g0)} → ${jami(g1)}`);
});

// 23.12 (egasi: «bitta seksiyada ikkita kvartira oʻzini oqlamaydi»): liftli 12 × 12,5 m li minoraga xonadon joylanmaydi, 8-qadamda sababi yozilgan
test('kichik liftli minora: xonadon joylanmaydi va sababi aytiladi, yonidagi blok rejasi joyida', async ({ page }) => {
  await ochish(page, 9, [R(0, 0, 30, 15), R(60, 0, 72, 12.5)]);
  const note = page.locator('#aptFew'); await expect(note).toContainText('1 ta'); await expect(note).toContainText('12,5 × 12,0 m'); await expect(note).toContainText('kamida 3 ta xonadon');
  expect(await soni(page)).toBeGreaterThan(3); await note.scrollIntoViewIfNeeded(); await rasm(page, 'kichik_minora');
});
