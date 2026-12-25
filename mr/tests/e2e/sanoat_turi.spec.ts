import { test, expect } from './fx';

/** 25.12 (egasi: «sayt minimalligini ushlasin, ortiqcha vizual shovqin qilmasin»): sanoat turi — bitta roʻyxat, qisqa SMZ qatori, generator */
for (const [w, dark] of [[1440, false], [1024, true]] as const) test(`sanoat turi · ${w}px${dark ? ' · tungi' : ''}`, async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: w, height: 900 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  if (dark) await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.click('[data-step=uchastka]');
  await page.fill('#rw', '130'); await page.fill('#rh', '100'); await page.click('#rectSite');
  await page.click('[data-step=parsel]'); await page.locator('[data-block="0"]').click();
  // boshqa funksiyada hech narsa qoʻshilmagan
  await expect(page.locator('#sanoatTur')).toHaveCount(0); await expect(page.locator('#prodXizmat')).toHaveCount(0);
  await page.click('[data-use=ofis]'); await expect(page.locator('#prodXizmat')).toHaveCount(0);
  await page.click('[data-use=sanoat]');
  await expect(page.locator('#sanoatTur option')).toHaveCount(11);
  await expect(page.locator('#prodSzz')).toHaveText(/^SMZ 100 m · /);
  await page.selectOption('#sanoatTur', 'elektr'); await expect(page.locator('#prodSzz')).toHaveText('SMZ 100 m');
  await expect(page.locator('#prodSzz')).toHaveAttribute('title', /340/);
  await page.selectOption('#sanoatTur', 'tikuv'); await expect(page.locator('#prodSzz')).toContainText('SMZ 50 m');
  expect(await page.evaluate(() => (window as any).__mr.store.doc.zones[0].sub)).toBe('tikuv');
  if (process.env.GX_SHOTS) { await page.locator('#sanoatTur').evaluate(e => e.closest('.dd')!.scrollIntoView({ block: 'center' })); await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.GX_SHOTS}/sanoat_tur_${w}.png` }); }
  await page.click('[data-step=hajm]');
  await expect(page.locator('#omborInfo')).toContainText('FAR 0,65'); await expect(page.locator('#typoPick')).toHaveCount(0);
  await page.click('#genGo');
  await expect.poll(() => page.evaluate(() => (window as any).__mr.store.doc.buildings.length), { timeout: 10000 }).toBeGreaterThan(0);
  expect(await page.evaluate(() => { const b = (window as any).__mr.store.doc.buildings; return [b.every((x: any) => x.use === 'sanoat'), Math.max(...b.map((x: any) => x.floors))]; })).toEqual([true, 2]);
  if (process.env.GX_SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: `${process.env.GX_SHOTS}/sanoat_hajm_${w}.png` }); }
  // tanlovni bekor qilish — avvalgi andoza
  await page.click('[data-step=parsel]'); await page.selectOption('#sanoatTur', '');
  await expect(page.locator('#prodSzz')).toContainText('SMZ 100 m');
  expect(await page.evaluate(() => 'sub' in (window as any).__mr.store.doc.zones[0])).toBe(false);
});
