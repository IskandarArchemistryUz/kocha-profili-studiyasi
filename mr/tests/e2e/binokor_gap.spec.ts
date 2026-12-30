/* Buyruq satri oddiy gaplarni tushunadi (gap.js): gapning oʻzi tests/unit/bk_gap.test.ts da, bu yerda — ekranda nima koʻrinishi */
import { test } from './fx';
import { VAQT, begona, bino, expect, xatolar, yangi, yoz } from './binokor_fx';

declare const BINOKOR: { holat(): any; ekran(): { tab: string; q: number; f: string; sel: any }; buyruq(b: unknown): void };
declare const BP: any;
test.setTimeout(VAQT);

test('Oddiy gap binoni oʻzgartiradi, nima oʻzgargani aytiladi, bitta «orqaga» hammasini qaytaradi', async ({ page }) => {
  const X = xatolar(page); await begona(page); await yangi(page); const eni = () => page.evaluate(() => BP.tuynuklar(BINOKOR.holat(), { f: 'K', q: [3, 3], o: null, k: 'deraza' }).C[0].d.w), e0 = await eni(), n = (await bino(page)).n;
  await yoz(page, 'Derazalarni kattalashtir va bitta qavat qoʻsh'); await expect.poll(eni).toBeGreaterThan(e0); expect((await bino(page)).n).toBe(n + 1);
  await expect(page.locator('#xabar')).toContainText(/kattalashdi|eni/); await expect(page.locator('#soz')).toHaveValue('');
  await yoz(page, 'orqaga'); await expect.poll(eni).toBe(e0); expect((await bino(page)).n).toBe(n);
  await yoz(page, 'Bino balandligi qancha?'); await expect(page.locator('#xabar')).toContainText('Bino balandligi'); expect((await bino(page)).n).toBe(n);
  await yoz(page, '1-qavatga balkon qoʻsh'); await expect(page.locator('#xabar')).toContainText('2-qavat'); await expect(page.locator('#soz')).toHaveValue('1-qavatga balkon qoʻsh');
  expect(X).toEqual([]);
});

test('Reja ishi rejani ochadi, chala tushunilgan gapga bajarib boʻladigan takliflar chiqadi', async ({ page }) => {
  await begona(page); await yangi(page); const mebel = () => page.evaluate(() => (BINOKOR.holat().meb || []).filter((m: any) => m.t === 'stul').length), m0 = await mebel();
  await yoz(page, 'Oshxonaga 2 ta stul qoʻy'); await expect.poll(mebel).toBe(m0 + 2); await expect.poll(() => page.evaluate(() => BINOKOR.ekran().tab)).toBe('reja');
  await page.locator('#soz').click(); await expect(page.locator('#misollar button').first()).toHaveText('Devor chiz'); await page.keyboard.press('Escape');
  await yoz(page, 'Balkonlarni chiroyliroq qil'); await expect(page.locator('#misollar small')).toContainText('tushunmadim'); const L = page.locator('#misollar button'); await expect(L.first()).toBeVisible();
  const chuq = () => page.evaluate(() => JSON.stringify(BINOKOR.holat().xos ?? BINOKOR.holat())), c0 = await chuq(); await L.nth(1).click(); await expect.poll(chuq).not.toBe(c0); await expect(page.locator('#misollar')).toBeHidden();
});

test('Belgilangan deraza uchun misollar aynan u haqida, «kattalashtir» faqat uni oʻzgartiradi', async ({ page }) => {
  await begona(page); await yangi(page); await page.evaluate(() => BINOKOR.buyruq({ id: 'belgila', v: 'qavat', q: 3 })); await expect.poll(() => page.evaluate(() => BINOKOR.ekran().sel && BINOKOR.ekran().sel.q)).toBe(3);
  await page.locator('#soz').click(); await page.locator('#misollar button', { hasText: 'Kattalashtir' }).click();
  await expect.poll(() => page.evaluate(() => [3, 4].map(q => BP.tuynuklar(BINOKOR.holat(), { f: 'K', q: [q, q], o: null, k: 'deraza' }).C[0].d.w))).toEqual([expect.any(Number), expect.any(Number)]);
  const [a, b] = await page.evaluate(() => [3, 4].map(q => BP.tuynuklar(BINOKOR.holat(), { f: 'K', q: [q, q], o: null, k: 'deraza' }).C[0].d.w)); expect(a).toBeGreaterThan(b);
});

test('Xabar takliflar va misollar roʻyxatini yopmaydi, kamchilik tugmasi past oynada ham bosiladi', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 464 }); await begona(page); await yangi(page); const kesishadi = () => page.evaluate(() => { const [a, b] = ['xabar', 'misollar'].map(i => document.getElementById(i)!), A = a.getBoundingClientRect(), B = b.getBoundingClientRect(); return a.classList.contains('bor') && !b.hidden && A.bottom > B.top && A.top < B.bottom; });
  await yoz(page, 'Bino balandligi qancha?'); await expect(page.locator('#xabar')).toContainText('Bino balandligi'); await yoz(page, 'Balkonlarni chiroyliroq qil'); await expect(page.locator('#misollar small')).toBeVisible(); await expect(page.locator('#xabar')).not.toHaveClass(/bor/, { timeout: 1500 });
  await yoz(page, 'qwxz qwxz'); await expect(page.locator('#xabar')).toHaveClass(/bor/); await expect(page.locator('#misollar')).toBeVisible(); await page.waitForTimeout(400); expect(await kesishadi()).toBe(false);
  await yoz(page, 'Oxirgi qavatni ichkariga ol'); await expect(page.locator('#ogohB')).toBeVisible(); await page.locator('#ogohB').click({ timeout: 5000 }); await expect(page.locator('#panel')).toContainText('Tekshiruv');
});
