import { test, expect } from './fx';

/**
 * 17.12 (egasi: «varaqda aksonometriya doim bitta burchakdan, oʻzgartirib boʻlmaydi»):
 * akso varagʻi sahnadagi joriy akso burchagini oladi, varaqda tomon / ±15° / balandlik bilan buriladi;
 * oʻng panel qayta chizilganda (rang, qatlam ochish) tepaga sakramaydi.
 */
test('Varaq akso — kamera burchagi va panel aylantirish joyi', async ({ page }) => {
  test.setTimeout(180_000);
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 860 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '240'); await page.fill('#rh', '180'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.buildings.length)).toBeGreaterThan(4);
  // sahnada aksonometriyani boshqa tomondan aylantiramiz (janubi-sharq, baland)
  await page.evaluate(() => (window as any).__mr.scene.setAxoAngle(135, 50));
  await page.click('#gxOpen'); await page.click('#frOpen');
  await page.click('#shMode [data-mode=akso]');
  await expect(page.locator('#shAxAngV')).toHaveText('135° · 50°');
  await expect(page.locator('#shAxSide [data-az="135"]')).toHaveAttribute('aria-pressed', 'true');
  const img = () => page.locator('image[data-axo-img]').first().getAttribute('href');
  const a = await img();
  if (process.env.GX_SHOTS) { await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.GX_SHOTS}/burchak_1_sahnadan.png` }); }
  // varaqda burish
  await page.click('#shAxSide [data-az="315"]');
  await expect(page.locator('#shAxAngV')).toHaveText('315° · 50°');
  const b = await img(); expect(b).not.toBe(a);
  await page.click('#shAxR'); await expect(page.locator('#shAxAngV')).toHaveText('330° · 50°');
  await page.click('#shAxTilt [data-tilt="30"]'); await expect(page.locator('#shAxAngV')).toHaveText('330° · 30°');
  if (process.env.GX_SHOTS) { await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.GX_SHOTS}/burchak_2_varaqda.png` }); }
  // «Sahnadagidek» — sahnadagi burchakka qaytadi
  await page.click('#shAxScene'); await expect(page.locator('#shAxAngV')).toHaveText('135° · 50°');
  // panel: «Qatlamlar va ranglar» ochiq, pastga aylantirib rang ochilsa — joyida qoladi
  await page.click('[data-frow=axo]');
  // pastga aylantirib, eng pastki qatlam rangini ochamiz (DOM bosish — Playwright oʻzi aylantirmasin)
  const [before, after] = await page.evaluate(async () => {
    const sc = () => document.querySelector('.sh-scroll')!; sc().scrollTop = 99999; const a = sc().scrollTop;
    ([...document.querySelectorAll('[data-axc]')].pop() as HTMLElement).click(); await new Promise(r => setTimeout(r, 300)); return [a, sc().scrollTop];
  });
  expect(before).toBeGreaterThan(100); expect(after).toBe(before);
  if (process.env.GX_SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.GX_SHOTS}/burchak_3_panel.png` }); }
});
