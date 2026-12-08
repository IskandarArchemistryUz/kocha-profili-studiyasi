import { test, expect } from './fx';

/** 07.12 (egasi): «shtukaturka boʻlsa rangi har xil boʻlishi mumkin» — rang materialdan alohida */
test('fasad rangi: boʻyaladigan materialda istalgan, tabiiyda — oʻz tonlari', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.click('[data-step=uchastka]');
  await page.fill('#rw', '160'); await page.fill('#rh', '120'); await page.click('#rectSite');
  await page.click('[data-step=hajm]'); await page.selectOption('#genBlock', '0');
  await page.click('[data-typ=qatorlar]'); await page.click('#genGo');
  await expect(page.locator('#bldSt')).toContainText('shundan avtomatik');
  await page.click('[data-step=fasad]');
  await page.click('[data-mat=suvoq]');
  await page.click('[data-row=col]');
  const sw = page.locator('#colStrip .swb');
  expect(await sw.count()).toBeGreaterThanOrEqual(6);
  await expect(page.locator('#colPick')).toHaveCount(1);              // boʻyaladigan — «Boshqa rang»
  await page.click('#colStrip [data-col="#d9b98f"]');
  const cols = () => page.evaluate(() => (window as any).__mr.store.doc.buildings.map((b: any) => b.col ?? ''));
  expect(new Set(await cols())).toEqual(new Set(['#d9b98f']));
  await expect(page.locator('[data-row=col] .v')).toHaveText('#D9B98F');
  // kompozitga oʻtdi — rang qoldi; gʻishtga — tabiiy, oʻz rangiga qaytadi, «Boshqa rang» yoʻq
  await page.click('[data-row=mat]'); await page.click('[data-mat=kompozit]');
  expect(new Set(await cols())).toEqual(new Set(['#d9b98f']));
  await page.click('[data-mat=gisht]');
  expect(new Set(await cols())).toEqual(new Set(['']));
  await page.click('[data-row=col]');
  await expect(page.locator('#colPick')).toHaveCount(0);
  await page.click('#colStrip [data-col="#a85f45"]');
  expect(new Set(await cols())).toEqual(new Set(['#a85f45']));
  await page.click('#colStrip .swb >> nth=0');                         // «Material rangi»
  expect(new Set(await cols())).toEqual(new Set(['']));
});
