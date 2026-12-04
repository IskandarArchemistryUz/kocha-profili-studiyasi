import { test, expect, rectSite, pickLang } from './fx';

/** 04.12.2026: «Yiriklashtirilgan smeta» varagʻi (Varaqlar → Smeta). Hisob — 10-qadamdagi «Narx» boʻlimi bilan bitta (core/cost.ts);
 *  varaq albomga oʻzi qoʻshiladi (bino yoki koʻcha bor boʻlsa); hajm yoʻq — sababi yoziladi. */
type P = import('@playwright/test').Page;
const openSheet = async (page: P, re: RegExp) => {
  const idx = await page.evaluate(s => [...document.querySelectorAll('[data-sheet]')].findIndex(e => new RegExp(s).test(e.textContent ?? '')), re.source);
  expect(idx).toBeGreaterThanOrEqual(0); await page.locator('[data-sheet]').nth(idx).click();
};
const house = (page: P) => page.evaluate(() => {   // uchastka oʻrtasida 60 × 48 m, 9 qavat, 1-qavat noturar (smeta_narx bilan bir xil)
  const ed = (window as any).__mr, r0 = ed.store.doc.site.rings[0] as [number, number][], r = r0[0][0] === r0[r0.length - 1][0] && r0[0][1] === r0[r0.length - 1][1] ? r0.slice(0, -1) : r0;
  const c = [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length];
  ed.run(() => ed.store.dispatch({ type: 'addBuilding', footprint: r.map(p => [c[0] + (p[0] - c[0]) * 0.3, c[1] + (p[1] - c[1]) * 0.3]), floors: 9, nonRes: 1, use: 'turar' }));
});
const numOf = (s: string) => parseFloat(s.replace(/\s/g, '').replace(',', '.'));

test('smeta varagʻi: albomda bor, sonlar «Narx» boʻlimi bilan bir xil, quruvchi narxi varaqqa oʻtadi', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await page.click('[data-step=muhandis]'); await expect(page.locator('#costRes')).toBeVisible();
  const panelMid = numOf(await page.locator('#costMid b').innerText());
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible();
  await openSheet(page, /Yiriklashtirilgan smeta/);
  const view = page.locator('#gxView svg');
  for (const id of ['Smeta_korsatkichlar', 'Smeta_jadvali', 'Xarajat_tuzilmasi', 'Smeta_izohlar']) await expect(view.locator(`#${id}`)).toBeAttached({ timeout: 20000 });
  await expect(page.locator('#shMode [data-mode=smeta]')).toHaveAttribute('aria-pressed', 'true');
  // jami (oʻrtacha) — paneldagi bilan bir xil son
  const big = await view.locator('#Smeta_jami text').nth(1).textContent();
  expect(big).toContain('mlrd soʻm'); expect(numOf(big!)).toBeCloseTo(panelMid, 2);
  await expect(view.locator('#Smeta_holat')).toContainText('toʻliq emas');
  await expect(view.locator('[data-cost-row="line:bino_monolit"]')).toContainText('8 000 000–9 200 000');
  await expect(view.locator('[data-cost-row="total:total"]')).toBeAttached();
  await expect(page.locator('#gxView')).toContainText('M — manbali narx');
  if (process.env.GX_SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${process.env.GX_SHOTS}/varaq_smeta.png` }); }
});

test('smeta varagʻi: hajm yoʻq — «Smeta» rejimi yoʻq va varaq qoʻshilmaydi; inglizcha — tarjima bilan', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160);
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible();
  await expect(page.locator('#shMode [data-mode=smeta]')).toHaveCount(0);
  expect(await page.evaluate(() => [...document.querySelectorAll('[data-sheet]')].some(e => /Yiriklashtirilgan smeta/.test(e.textContent ?? '')))).toBe(false);
  await page.keyboard.press('Escape');
  await house(page); await pickLang(page, 'en');
  await page.click('[data-step=eksport]'); await page.click('#exGx'); await expect(page.locator('[data-sheet]').first()).toBeVisible();
  await openSheet(page, /Concept cost estimate/);
  await expect(page.locator('#gxView svg #Smeta_jadvali')).toContainText('Unit price, UZS');
  await expect(page.locator('#gxView svg #Xarajat_tuzilmasi')).toContainText('Cost structure');
});

test('A noxlsx', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('./'); await page.click('#newP').then(() => page.click('#newP-mr')); await page.waitForFunction(() => !!(window as any).__mr?.store);
  await page.click('[data-step=uchastka]'); await rectSite(page, 200, 160); await house(page);
  await page.click('[data-step=eksport]');
  // Chizmadon «Loyihadan»: materiallar roʻyxati (chizmadon_royxat.spec.ts bilan bir xil yoʻl — 5-qadamdan)
  await page.click('[data-step=hajm]'); await page.click('#chOpen'); await page.locator('#chStGo').click();
  const list = page.locator('#chMats'); await expect(list).toBeVisible();
  await expect(list.locator('[data-mat="p:chart:smeta"]')).toHaveCount(1);
  await expect(list.locator('[data-mat="p:smeta"]')).toHaveCount(1);
});
