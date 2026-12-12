import { test, expect } from './fx';

/** 12.12 (egasi: «atrofi bilan ichi alohida boʻlishi kerak — atrofi faqat maket uchun, ichi fakt uchun»):
 *  reyestrdan chegara ichidagi va chegaradan 25 m gacha daraxtlar olinadi; atrofdagilari `atrof` belgisi bilan — hisobga kirmaydi */
test('daraxt reyestri: ichida (va chetdan 3 m) — fakt, chegaradan 25 m gacha — faqat maket', async ({ page }) => {
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  const o: [number, number] = await page.evaluate(() => { const ed = (window as any).__mr, o = ed.store.doc.origin, mx = 111320 * Math.cos(o[1] * Math.PI / 180), G = (p: number[]) => [o[0] + p[0] / mx, o[1] + p[1] / 111132];
    ed.store.dispatch({ type: 'setSite', rings: [[[-60, -40], [60, -40], [60, 40], [-60, 40]].map(G)] }); return o; });
  const mx = 111320 * Math.cos(o[1] * Math.PI / 180), G = (x: number, y: number) => [+(o[0] + x / mx).toFixed(6), +(o[1] + y / 111132).toFixed(6)];
  const rows = [[...G(0, 0), 'Oq tut', 18, 4, 7, 1], [...G(70, 0), 'Chinor', 30, 6, 12, 1], [...G(0, 55), 'Eldor qaragʻay', 9, 2, 5, 1], [...G(0, -50), 'Shumtol', 12, 3, 6, 1], [...G(150, 0), 'Uzoq', 8, 2, 4, 0], [...G(-30, 42), 'Chetdagi tut', 15, 3, 6, 1]];
  await page.route(/\/data\/trees\?/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ trees: rows }) }));
  await page.click('[data-step=yashil]');
  await page.click('#treeRegLoad');
  await expect(page.locator('#treeRegN')).toContainText('2 ta');
  await expect(page.locator('#treeRegAt')).toContainText('atrofda 3 ta');
  const inv = await page.evaluate(() => ((window as any).__mr.store.doc.treeInv ?? []).map((t: any) => `${t.sp}:${t.atrof ? 'atrof' : 'fakt'}`));
  expect(inv).toEqual(['Oq tut:fakt', 'Chinor:atrof', 'Eldor qaragʻay:atrof', 'Shumtol:atrof', 'Chetdagi tut:fakt']);
  if (process.env.KD_SHOT) { await page.locator('#treeReg').scrollIntoViewIfNeeded(); await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.KD_SHOT}/keyin-4-daraxtlar.png` }); }
});
