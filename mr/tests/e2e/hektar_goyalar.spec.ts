import { test, expect } from './fx';

/** 09.12 (egasi, Hektar g‘oyalari): «Oq maket» uslubi, koʻrsatkich ustida binolar 3D da koʻk, chizishda kursor yonida oʻlcham kartasi */
test('Hektar g‘oyalari — Oq maket, KPI ↔ 3D, oʻlcham kartasi', async ({ page }) => {
  test.setTimeout(180_000);
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '240'); await page.fill('#rh', '180'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0'); await page.click('#genGo');
  await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.buildings.length)).toBeGreaterThan(4);
  // 1) uslub
  await page.locator('.mapctl button', { hasText: 'Uslub' }).first().click();
  await page.locator('[data-style=oqmaket]').click();
  await expect(page.locator('[data-style=oqmaket]')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  // 3) koʻrsatkich ustida — binolar koʻk qobiqda, chiqilganda yoʻqoladi
  const hov = () => page.evaluate(() => (window as any).__mr.scene.hoverG?.children.length ?? 0);
  await page.hover('#kGfa');
  await expect.poll(hov).toBeGreaterThan(4);
  await page.mouse.move(5, 300);
  await expect.poll(hov).toBe(0);
  // qator qayta chizilsa (hisob tugadi), eski katak «chiqdi» hodisasini bermaydi: koʻk qobiq osilib qolmasin
  await page.hover('#kGfa');
  await expect.poll(hov).toBeGreaterThan(4);
  expect(await page.evaluate(() => { const m = (window as any).__mr; m.renderKpi(); return m.scene.hoverG?.children.length ?? 0; })).toBe(0);
  await page.mouse.move(5, 300);
  await expect.poll(hov).toBe(0);
  // 2) oʻlcham kartasi
  await page.click('#drawBld');
  const box = (await page.locator('#scene canvas').first().boundingBox())!;
  const x = box.x + box.width * 0.8, y = box.y + box.height * 0.25;
  await page.mouse.click(x, y); await page.mouse.move(x + 90, y + 60, { steps: 4 });
  await expect(page.locator('.drawhud')).toBeVisible();
  await expect(page.locator('.drawhud .r').first()).toContainText('Eni');
  await page.keyboard.type('32x1');
  await expect(page.locator('.drawhud .r.on')).toContainText('Boʻyi');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await page.mouse.move(x + 100, y + 70);
  await expect(page.locator('.drawhud')).toBeHidden();
});
