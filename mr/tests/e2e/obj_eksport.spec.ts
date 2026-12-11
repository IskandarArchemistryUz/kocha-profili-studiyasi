import { test, expect } from './fx';

const O = [69.2797, 41.3111], kx = 111_320 * Math.cos(O[1] * Math.PI / 180), ky = 111_132;
const ll = (x: number, y: number) => ({ lon: O[0] + x / kx, lat: O[1] + y / ky });
const city = () => ({ elements: [
  { type: 'way', id: 1, tags: { highway: 'residential' }, geometry: [ll(-300, -60), ll(300, -60)] },
  { type: 'way', id: 2, tags: { building: 'apartments', 'building:levels': '5' }, geometry: [ll(-30, -20), ll(30, -20), ll(30, 20), ll(-30, 20), ll(-30, -20)] }] });
import { readFile } from 'node:fs/promises';
test('obj: bo‘sh loyiha — xabar; binolar bilan — fayl', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.click('[data-step=eksport]');
  let got = false; page.on('download', () => { got = true; });
  await page.click('#exObj'); await expect(page.locator('.toast')).toContainText('3D hajm yoʻq'); await page.waitForTimeout(1500); expect(got).toBe(false);
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '300'); await page.fill('#rh', '240'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo'); await page.waitForTimeout(3000);
  await page.click('[data-step=eksport]');
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('#exObj')]);
  const t = await readFile((await d.path())!, 'utf8');
  expect(t).toMatch(/^v /m);
});

/** 11.12 (egasi): «bino bor edi» — bino atrofdagi (OSM) bino edi; loyihada hajm yoʻq. OBJ — xabar, «atrof bilan» OBJ — bino bilan */
test('obj: faqat atrof binosi — xabar; «atrof bilan» OBJ — fayl', async ({ page, context }) => {
  test.setTimeout(120_000);
  await context.route(/overpass|interpreter/, r => r.fulfill({ json: city() }));
  await context.route(/elevation-tiles|arcgisonline|openfreemap\.org/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.click('#ctxLoad'); await expect(page.locator('#ctxSt')).toContainText('1 bino', { timeout: 15000 });
  await page.click('[data-step=eksport]');
  let got = false; page.on('download', () => { got = true; });
  await page.click('#exObj'); await expect(page.locator('.toast')).toContainText('3D model atrof bilan'); await page.waitForTimeout(1000); expect(got).toBe(false);
  const [d] = await Promise.all([page.waitForEvent('download'), page.click('#exObjCtx')]);
  expect(d.suggestedFilename()).toMatch(/_atrof\.obj$/);
  expect(await readFile((await d.path())!, 'utf8')).toMatch(/^v /m);
});
