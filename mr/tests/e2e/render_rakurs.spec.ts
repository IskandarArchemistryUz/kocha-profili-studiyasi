import { test, expect } from './fx';

/** 05.12 (egasi): Master rejadan Renderga — saqlangan rakurslar koʻrinib turadi; tanlangani Render studiyasiga asos rasm boʻlib oʻtadi */
test('Render tabi: rakurs tanlash oynasi, rakurs → Render studiyasi', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '120'); await page.fill('#rh', '100'); await page.click('#rectSite');
  await page.evaluate(() => { const ed = (window as any).__mr; ed.store.dispatch({ type: 'addView', view: { id: 'v_t1', name: 'Janubdan', frame: 'erkin', ...ed.scene.getCamera() } }); });
  await page.click('#svcTab-ren');
  const pick = page.locator('#renPick');
  await expect(pick).toBeVisible();
  await expect(pick.locator('[data-ren-view]')).toHaveCount(3);   // 16.12: + «Rakurslar toʻplami»
  await expect(pick.locator('[data-ren-view="v_t1"]')).toContainText('Janubdan');
  // 16.12 (saytda sinov): band bosilib yopilgan popning «tashqariga bosish» tinglovchisi qolib, keyingi ochilishni darrov yopardi
  await page.waitForTimeout(50); await page.evaluate(() => (window as any).__mr.closePop()); await expect(pick).toHaveCount(0);
  await page.click('#svcTab-ren'); await page.waitForTimeout(300); await expect(pick).toBeVisible();
  await pick.locator('[data-ren-view="v_t1"]').click();
  await page.waitForURL(/render\.html\?p=/, { timeout: 30_000 });
});

/** 23.12 (egasi, ThinkPad 1024×498): xizmat nuqtalari sigʻmay yashirinadi, menyu va eksportdagi «Render» esa tanlovsiz bitta kadr bilan oʻtib ketardi — «Rakurslar toʻplami» hech qayerda koʻrinmasdi */
test('Kichik ekran: menyu va eksportdagi «Render» ham rakurs tanlovini ochadi, «Rakurslar toʻplami» ekran ichida', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1024, height: 498 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '120'); await page.fill('#rh', '100'); await page.click('#rectSite');
  const toplam = page.locator('#renPick [data-ren-view="toplam"]');
  await page.click('#svcPop'); await page.click('#svcRen');
  await page.waitForTimeout(400); await expect(toplam).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => (window as any).__mr.closePop());
  await page.click('[data-step=eksport]'); await page.click('#exRen');
  await page.waitForTimeout(400); await expect(toplam).toBeInViewport({ ratio: 1 });
  expect(page.url()).not.toContain('render.html');
});
