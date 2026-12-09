import { test, expect } from './fx';

/**
 * 09.12 (jonli sinov Q1, Q6): shahar yoki viloyat — Master rejaning oʻz Toshkent shahri chegarasi (OSM) bilan.
 * Avval uz-geo.json qoʻpol poligoni bilan Sergeli loti «Toshkent viloyati» (kod 1727…, nom «Yakkasaroy tumani») chiqardi.
 */
const go = (page: import('@playwright/test').Page, at: [number, number]) =>
  page.evaluate(a => { const ed = (window as any).__mr; ed.goTo({ at: a, name: `${a[1]}, ${a[0]}` }, false); }, at);

test('Sergeli loti — Toshkent shahri (1726, nom «Toshkent shahri»); Chirchiq — viloyat; Yangi Toshkent — oʻz nomi', async ({ page }) => {
  test.setTimeout(120_000);
  await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  const st = () => page.evaluate(() => { const d = (window as any).__mr.store.doc; return { dist: d.settings.district as string, name: d.name as string }; });

  await go(page, [69.218, 41.239]);
  await expect.poll(async () => (await st()).name, { timeout: 20_000 }).toMatch(/^Toshkent shahri, /);
  expect((await st()).dist).toBe('1726');

  await go(page, [69.58, 41.47]);   // Chirchiq — viloyat
  await expect.poll(async () => (await st()).dist, { timeout: 20_000 }).toMatch(/^1727/);

  await page.evaluate(() => (window as any).__mr.store.dispatch({ type: 'rename', name: 'Yangi loyiha' }));
  await go(page, [69.44106, 41.291]);
  await expect.poll(async () => (await st()).name, { timeout: 20_000 }).toMatch(/^Yangi Toshkent, /);
});
