import { test, expect, rectSite } from './fx';

/** 08.12 (egasi: TIA rejimi): yangi loyihada iqtisodiy qism sukutda TIA darajasida — xarajat 6 satrda, tushum va foyda;
 *  narx kitobi, pul oqimi va sezgirlik yashirin. «Batafsil hisob» bir bosishda; rejim saqlanadi. Albom, varaq va Excel — rejimga mos */
type P = import('@playwright/test').Page;
const house = (page: P) => page.evaluate(() => {   // uchastka oʻrtasida 60 × 48 m, 9 qavat, 1-qavat noturar (smeta_varaq bilan bir xil)
  const ed = (window as any).__mr, r0 = ed.store.doc.site.rings[0] as [number, number][], r = r0[0][0] === r0[r0.length - 1][0] && r0[0][1] === r0[r0.length - 1][1] ? r0.slice(0, -1) : r0;
  const c = [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length];
  ed.run(() => ed.store.dispatch({ type: 'addBuilding', footprint: r.map(p => [c[0] + (p[0] - c[0]) * 0.3, c[1] + (p[1] - c[1]) * 0.3]), floors: 9, nonRes: 1, use: 'turar' }));
});
const mode = (page: P) => page.evaluate(() => (window as any).__mr.store.doc.settings.cost?.mode);

test('TIA: yangi loyiha sukutda TIA — TIK satrlari, batafsil bloklar yashirin; «Batafsil hisob» bir bosishda va saqlanadi', async ({ page }) => {
  test.setTimeout(150_000);
  await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  expect(await mode(page)).toBe('tia');
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  // 08.12 (egasi «a»): iqtisodiyot — alohida 11-qadam; 10-qadamda faqat vertikal reja
  await page.click('[data-step=muhandis]'); await expect(page.locator('#gradeGo, #gradeNoRelief').first()).toBeVisible();
  await expect(page.locator('#costMode')).toHaveCount(0); await expect(page.locator('#stagesRes')).toHaveCount(0);
  await page.click('[data-step=iqtisod]'); await expect(page.locator('.sp-step')).toContainText('11-qadam / 13');
  await expect(page.locator('#stagesRes')).toBeVisible();
  await expect(page.locator('#costMode [data-mode=tia]')).toHaveAttribute('aria-pressed', 'true');
  const res = page.locator('#tiaRes'); await expect(res).toBeVisible();
  // 10.12 (TIK): koʻchirish va tutash koʻchalar kirmaydi — 4 satr: tarmoqlar, obodonlashtirish, qurilish, loyiha/nazorat/boshqaruv
  await expect(res.locator('.li[id^="tia-"]:not(#tiaX):not(#tiaXusd):not(#tiaBud)')).toHaveCount(4);
  for (const id of ['#tia-kochirish', '#tia-kocha']) await expect(page.locator(id)).toHaveCount(0);
  await expect(page.locator('#tia-qurilish b')).not.toHaveText('—');
  await expect(page.locator('#tiaX b')).toContainText('soʻm');
  // yuqori daraja: tushum va foyda bor; narx kitobi, bandlar, pul oqimi va sezgirlik — yoʻq
  await expect(page.locator('#feasRes')).toBeVisible(); await expect(page.locator('#swotRes')).toBeVisible();
  for (const id of ['#costRes', '#costSecs', '#costPctBox', '#flowRes', '#sensRes']) await expect(page.locator(id)).toHaveCount(0);
  // «Batafsil hisob» — bitta bosish, hammasi qaytadi; rejim saqlanadi
  await page.click('#costMode [data-mode=batafsil]');
  expect(await mode(page)).toBe('batafsil');
  for (const id of ['#costRes', '#costPctBox', '#flowRes', '#sensRes']) await expect(page.locator(id)).toBeVisible();
  await expect(page.locator('#tiaRes')).toHaveCount(0);
  await page.click('#costMode [data-mode=tia]');
  expect(await mode(page)).toBe('tia');
  await page.waitForTimeout(1500);   // IndexedDB ga yozilishi
  await page.reload(); await page.waitForFunction(() => !!(window as any).__mr?.store?.doc?.buildings?.length);
  expect(await mode(page)).toBe('tia');
});

test('TIA: albomda «Moliyaviy-iqtisodiy model» varagʻi (smeta, moliya, sezgirlik oʻrniga), Excel — «TIA» varagʻi', async ({ page }) => {
  test.setTimeout(150_000);
  await page.route(/overpass|openfreemap|elevation|arcgis|openstreetmap|amazonaws/, r => r.fulfill({ status: 404, body: '' }));
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await page.click('[data-step=eksport]');
  // Excel: «TIA» va «SWOT»; batafsil «Smeta» va «Moliya» yoʻq
  const [xl] = await Promise.all([page.waitForEvent('download'), page.click('#exXlsx')]);
  const { unzipSync, strFromU8 } = await import('fflate');
  const z = unzipSync(new Uint8Array(await (await import('node:fs/promises')).readFile((await xl.path())!)));
  const wb = strFromU8(z['xl/workbook.xml']);
  expect(wb).toContain('name="TIK"'); expect(wb).toContain('name="SWOT"'); expect(wb).not.toContain('name="Smeta"'); expect(wb).not.toContain('name="Moliya"');
  const sh = strFromU8(z['xl/worksheets/sheet2.xml']);
  expect(sh).not.toContain('Koʻchirish va buzish');   // 10.12 (TIK)
  for (const t of ['Muhandislik tarmoqlari', 'Loyiha, nazorat, boshqaruv va sotuv', 'Jami xarajat (investor)', 'Jami tushum', 'Rentabellik (foyda ÷ (xarajat + yer))']) expect(sh).toContain(t);   // 11.12 (Q3): Toshkentda yer toʻlovi namunasi bor — maxraj xarajat + yer
  // varaqlar: «Moliyaviy-iqtisodiy model» bor, «Yiriklashtirilgan smeta» yoʻq; rejim tugmalarida «TIA», «Smeta» yoʻq
  await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible();
  const names = await page.evaluate(() => [...document.querySelectorAll('[data-sheet]')].map(e => e.textContent ?? ''));
  expect(names.some(n => /Moliyaviy-iqtisodiy model/.test(n))).toBe(true);
  expect(names.some(n => /Yiriklashtirilgan smeta|Sezgirlik tahlili/.test(n))).toBe(false);
  const idx = names.findIndex(n => /Moliyaviy-iqtisodiy model/.test(n)); await page.locator('[data-sheet]').nth(idx).click();
  for (const id of ['TIA_sarlavha', 'TIA_xarajat', 'TIA_jami', 'TIA_tushum', 'TIA_natija', 'TIA_sharshara', 'TIA_m2', 'TIA_izohlar']) await expect(page.locator(`#gxView svg #${id}`)).toBeAttached({ timeout: 20000 });
  await expect(page.locator('#shMode [data-mode=tia]')).toHaveCount(1); await expect(page.locator('#shMode [data-mode=smeta]')).toHaveCount(0);
});
