import { test, expect } from './fx';

/** 11.12 (egasi): Koʻchalar qadamida uchastkadagi mavjud koʻchalar kartasi — yashirib-ochiladigan roʻyxat, birma-bir Saqlash / Oʻchirish,
 *  roʻyxatda tanlangan koʻcha — sahna qorongʻu parda ostida, koʻcha yorqin; Esc — yopish */
test('mavjud koʻchalar kartasi: roʻyxat, tanlash, saqlash va oʻchirish', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '400'); await page.fill('#rh', '300'); await page.click('#rectSite');
  await page.evaluate(() => {
    const ed = (window as any).__mr, o = ed.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), g = (x: number, y: number) => [o[0] + x / mx, o[1] + y / 111132];
    ed.store.dispatch({ type: 'setContext', patch: { loaded: true } });
    ed.ctxMgr.current = { osm: { roads: [
      { id: 31, cls: 'tertiary', w: 10, name: 'Bogʻ koʻchasi', pts: [g(-400, 20), g(400, 30)] },
      { id: 32, cls: 'residential', w: 6, pts: [g(-50, -400), g(-40, 400)] },
      { id: 33, cls: 'residential', w: 6, name: 'Bogʻ koʻchasi', pts: [g(400, 30), g(600, 30)] },   // uchastkadan tashqarida — roʻyxatda yoʻq
    ], buildings: [], green: [], water: [], rail: [] } };
  });
  await page.click('[data-step=kocha]');
  const card = page.locator('#mkCard');
  await expect(card).toContainText('Mavjud koʻchalar: 2');
  await expect(page.locator('#mkList')).toHaveCount(0);                       // yopiq holda roʻyxat joy egallamaydi
  await page.click('#mkHead');
  await expect(page.locator('#mkList [data-mk]')).toHaveCount(2);
  await page.click('[data-mk="31"]');
  expect(await page.evaluate(() => (window as any).__mr.scene.roadFocus.length)).toBeGreaterThan(1);   // parda + koʻcha (+ yorliq)
  await page.click('#mkKeep');
  await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.streets.filter((s: any) => s.osm === 31).length)).toBe(1);
  await page.click('#mkDel');
  await expect.poll(() => page.evaluate(() => { const d = (window as any).__mr.store.doc; return [d.streets.some((s: any) => s.osm === 31), d.removedRoads]; })).toEqual([false, [31]]);
  await page.keyboard.press('Escape');
  expect(await page.evaluate(() => (window as any).__mr.scene.roadFocus.length)).toBe(0);
  await page.click('#siteRoadsDel');
  await expect.poll(() => page.evaluate(() => ((window as any).__mr.store.doc.removedRoads ?? []).slice().sort())).toEqual([31, 32]);
  await expect(card).toContainText('0 tasi saqlanadi, 2 tasi oʻchiriladi');
  await page.click('#mkKeepAll');
  await expect.poll(() => page.evaluate(() => [(window as any).__mr.store.doc.removedRoads, (window as any).__mr.store.doc.streets.length])).toEqual([undefined, 2]);
});
