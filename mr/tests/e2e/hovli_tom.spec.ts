import { test, expect } from './fx';

/** 08.12 (egasi, 3-band «tavsiya boʻyicha»): yer usti stilobat tomidagi maysa — sukutda 86-band ulushiga kirmaydi, alohida koʻrinadi;
 *  «Stilobat tomini hisobga olish» yoqilsa — kiradi, tekshiruv «koʻrib chiqish» (TALQIN) */
test('stilobat tomi va hovli balansi: sukutda kirmaydi, sozlama bilan — «koʻrib chiqish»', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr'));
  await page.click('[data-step=uchastka]'); await page.fill('#rw', '220'); await page.fill('#rh', '160'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0');
  await page.click('[data-typ=blok_minora]');
  await page.fill('#gSty', '1'); await page.press('#gSty', 'Tab');
  await page.click('#genGo');
  await expect(page.locator('#bldSt')).toContainText('shundan avtomatik');
  await page.click('[data-step=yashil]');
  const row = page.locator('#stGreenRow'), chip = page.locator('#greenKpi .chip').first();
  await expect(row).toBeVisible({ timeout: 30_000 });
  await expect(row).toContainText('Stilobat tomini hisobga olish'); await expect(row).toContainText('TALQIN');
  await expect(chip).toHaveAttribute('data-s', 'fail');
  await expect(page.locator('#greenKpi .gbar .g-st')).toHaveCount(0);
  const kpi0 = await page.locator('#greenKpi .kpi b').innerText();
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/hovli_tom_off.png` });
  await page.click('#stGreen');
  await expect(page.locator('#greenKpi .gbar .g-st')).toHaveCount(1);
  await expect(page.locator('#greenKpi .glegend')).toContainText('Stilobat tomida');
  await expect(chip).toHaveAttribute('data-s', 'review');
  expect(parseInt(await page.locator('#greenKpi .kpi b').innerText())).toBeGreaterThan(parseInt(kpi0));
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.stGreen)).toBe(true);
  if (process.env.GX_SHOTS) await page.screenshot({ path: `${process.env.GX_SHOTS}/hovli_tom_on.png` });
  await page.click('#stGreen');
  await expect(chip).toHaveAttribute('data-s', 'fail');
  // 08.12 (H2): inshoot ustidagi grunt — sukut 1,0 m; 0,4 m da stilobat tomidan daraxtlar olinadi, sahnada ham
  const soil = page.locator('#soilRow');
  await expect(soil).toContainText('Inshoot ustidagi grunt');
  await expect(page.locator('#soilHint > span')).toHaveCount(4);   // 09.12: izoh faqat « · » da uziladi
  await expect(soil.locator('[data-soil="1"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(soil.locator('.chip')).toHaveAttribute('data-s', 'pass');
  const crowns = () => page.evaluate(() => { let n = 0; (window as any).__mr.scene.world.traverse((o: any) => { if (o.userData?.tree === 'crown') n++; }); return n; });
  const c0 = await crowns();
  await soil.locator('[data-soil="0.4"]').click();
  await expect(page.locator('#soilTreesOff')).toBeVisible();
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.soil)).toBe(0.4);
  await expect.poll(crowns, { timeout: 20_000 }).toBeLessThan(c0);
  await page.locator('#soilRow [data-soil="0.25"]').click();
  await expect(page.locator('#soilRow .chip')).toHaveAttribute('data-s', 'pass');
  await page.locator('#soilRow [data-soil="1"]').click();
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.soil)).toBeUndefined();
  await expect(page.locator('#soilTreesOff')).toHaveCount(0);
});
