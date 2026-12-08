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
  const row = page.locator('#stGreenRow'), chip = page.locator('#greenKpi .chip');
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
});
