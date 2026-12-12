import { test, expect } from './fx';

/** 09.12 (egasi): ochiq sahifa yangi chiqarishdan keyin oʻchirilgan qismni (chunk) soʻraydi — brauzer xatosi oʻrniga «Sayt yangilandi» + «Yangilash» */
test('eski sahifa: Render qismi topilmasa — «Sayt yangilandi» xabari', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '120'); await page.fill('#rh', '100'); await page.click('#rectSite');
  await page.evaluate(() => { const ed = (window as any).__mr; ed.store.dispatch({ type: 'addView', view: { id: 'v_t1', name: 'Janubdan', frame: 'erkin', ...ed.scene.getCamera() } }); });
  await page.route(/\/assets\/inbox-[^/]+\.js$/, r => r.fulfill({ status: 404, body: '' }));   // yangi chiqarish eski faylni oʻchirgan
  await page.click('#svcTab-ren');
  await page.locator('#renPick [data-ren-view="v_t1"]').click();
  const box = page.locator('.stale-site');
  await page.waitForTimeout(1500); await page.screenshot({ path: process.env.SHOT || 'test-results/sayt-yangilandi.png' });
  await expect(box).toBeVisible();
  await expect(box).toContainText('Sayt yangilandi');
  await expect(page.locator('.toast:visible', { hasText: 'dynamically imported module' })).toHaveCount(0);
});
