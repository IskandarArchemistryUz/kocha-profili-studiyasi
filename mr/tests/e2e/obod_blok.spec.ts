import { test, expect } from './fx';
// @ts-ignore
import * as fs from 'node:fs';

/** 10.12 (egasi «ok», maket «Obodonlashtirish smetasi — soddalashtirilgan panel»): 11-qadamda obodonlashtirish — bitta blok.
 *  Batafsil: jami, ulush shkalasi, 4 guruh; guruh → bandlar, band → manba va «oʻz narxingiz». Boshqa boʻlimlar ham shunday ochiladi (narx kitobi yoʻq).
 *  Ochiq guruh panel qayta chizilganda saqlanadi. TIK: faqat tepa qismi va guruhlar izohi. Etalon — Mirzo Ulugʻbek. */
const F = 'tests/fixtures/etalon/etalon-mu.archemistry.json';
const numOf = (s: string) => parseFloat(s.replace(/\s/g, '').replace(',', '.'));
/** 11.12: rejada tanlangan guruh qatlami (sahna) — boʻyalgan joylar soni */
const focus = (page: import('@playwright/test').Page) => page.evaluate(() => (window as any).__mr.scene.focusG.children.filter((o: any) => o.userData.focus === 'fill').length as number);

test('obodonlashtirish bloki: guruhlar, band narxi, narx kitobi va TIK', async ({ page }) => {
  test.skip(!fs.existsSync(F), 'etalon fayl yoʻq');
  test.setTimeout(180_000);
  await page.route(/^(?!http:\/\/127\.0\.0\.1)(?=.*(?:overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws|cartocdn|tile))/, r => r.fulfill({ status: 404, body: '' }));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./');
  await page.setInputFiles('#file', { name: 'etalon-mu.archemistry.json', mimeType: 'application/json', buffer: fs.readFileSync(F) });
  await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=iqtisod]');
  if (await page.locator('#costMode [data-mode=batafsil][aria-pressed=false]').count()) await page.click('#costMode [data-mode=batafsil]');
  const card = page.locator('#costSec-obod');
  await expect(card).toBeVisible({ timeout: 30_000 });
  // boʻlimlar roʻyxati blok atrofida ikkiga boʻlingan, obod qatori yoʻq
  await expect(page.locator('#costSecs')).toBeVisible(); await expect(page.locator('#costSecs2')).toBeVisible();
  await expect(page.locator('.li#costSec-obod')).toHaveCount(0);
  await expect(card.locator('.obod-gb')).toHaveCount(4);
  await expect(card.locator('[data-grp]')).toHaveText([/Inshoot ustida/, /Qoplamalar/, /Maydonchalar/, /Koʻkalamzorlik/]);
  const share = parseFloat(await page.locator('#obodShare').getAttribute('data-share') ?? '');
  expect(share).toBeGreaterThan(0.2); expect(share).toBeLessThan(1.5);
  await expect(page.locator('#obodShare')).toHaveAttribute('data-low', 'true');
  const sum0 = numOf(await page.locator('#obodSum').innerText());
  // guruh → bandlar (yopiq holatda bandlar yoʻq); grunt — 4-qadamga havola
  await expect(card.locator('.obod-it')).toHaveCount(0);
  expect(await focus(page)).toBe(0);
  await card.locator('[data-grp=ug]').click();
  await expect.poll(() => focus(page)).toBeGreaterThan(0);   // 11.12: rejada — yer osti avtoturargohi ustidagi maysa
  await expect(card.locator('[data-grp=ug]')).toHaveAttribute('aria-expanded', 'true');
  await expect(card.locator('.obod-it')).toHaveCount(2);
  await expect(card.locator('[data-item=inshoot_grunt]')).toContainText('Grunt, 1,0 m');
  await expect(page.locator('#obodSoilGo')).toContainText('4-qadamda');
  // band → manba va oʻz narxi; narx kiritilsa summa oʻzgaradi, guruh va band ochiq qoladi
  const nUg = await focus(page);
  await card.locator('[data-grp=pave]').click();
  await expect(card.locator('[data-grp=ug]')).toHaveAttribute('aria-expanded', 'false');
  await expect.poll(() => focus(page)).not.toBe(nUg);
  await expect(page.locator('#costP-hovli_yongin')).toHaveCount(0);
  await card.locator('[data-item=hovli_yongin]').click();
  await expect(page.locator('#costDet-hovli_yongin')).toContainText('16 t');
  await expect(card.locator('[data-stale=hovli_yongin]')).toHaveCount(1);
  await page.fill('#costP-hovli_yongin', '100000'); await page.press('#costP-hovli_yongin', 'Tab');
  await expect.poll(async () => numOf(await page.locator('#obodSum').innerText())).toBeLessThan(sum0);
  await expect(page.locator('[data-grp=pave]')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#costP-hovli_yongin')).toHaveValue('100000');
  expect(await page.evaluate(() => (window as any).__mr.store.doc.settings.cost?.prices?.hovli_yongin?.mid)).toBe(100000);
  await expect(page.locator('[data-stale=hovli_yongin]')).toHaveCount(0);
  await page.fill('#costP-hovli_yongin', ''); await page.press('#costP-hovli_yongin', 'Tab');
  await expect.poll(async () => numOf(await page.locator('#obodSum').innerText())).toBeCloseTo(sum0, 1);
  // narx kitobi yoʻq (faqat ustamalar); boshqa boʻlimlar ham bosib ochiladi, bitta bandli boʻlimda band darhol ochiq
  await expect(page.locator('#costBook')).toHaveCount(0); await expect(page.locator('#costPctBox')).toHaveCount(1);
  await expect(page.locator('.csec-items')).toHaveCount(0);
  await page.click('[data-secb=bino]');
  await expect(page.locator('[data-secb=bino]')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#costP-bino_monolit')).toBeVisible();
  await page.click('[data-secb=tarmoq]');   // boshqa roʻyxatdagi boʻlim — avvalgisi yopiladi
  await expect(page.locator('[data-secb=bino]')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#costSec-tarmoq .obod-it')).toHaveCount(2);
  // TIK: faqat tepa qismi — guruhlar roʻyxati va bandlar yoʻq, izoh 4 guruh
  await page.click('#costMode [data-mode=tia]');
  const mini = page.locator('#tiaObod');
  await expect(mini).toBeVisible(); await expect(mini.locator('.obod-gb')).toHaveCount(0);
  await expect(mini.locator('.obod-leg > span')).toHaveCount(4);
  await expect(page.locator('#costSec-obod')).toHaveCount(0);
  expect(await focus(page)).toBe(0);   // TIK — rejada boʻyalmaydi
  // Batafsil ga qaytsa — ochiq guruh va rejadagi qatlam qaytadi; boshqa qadamda — yoʻq
  await page.click('#costMode [data-mode=batafsil]');
  await expect(page.locator('[data-grp=pave]')).toHaveAttribute('aria-expanded', 'true');
  await expect.poll(() => focus(page)).toBeGreaterThan(0);
  await page.click('[data-step=yashil]');
  expect(await focus(page)).toBe(0);
});
