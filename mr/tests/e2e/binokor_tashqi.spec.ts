/* Rejada tashqi devorni chizish: doira va oval bino, tomonini yoy qilib tortish, burchagini kesish (tashqiyoy.js) */
import { test, type Page } from './fx';
import { VAQT, begona, expect, xatolar } from './binokor_fx';

test.describe.configure({ timeout: VAQT });
declare const BINOKOR: { holat(): any };
declare const TSD: any;
declare const QSH: any;

type Joy = (x: number, y: number) => [number, number];
/** boʻsh loyihani ochadi, «Devor» asbobida «Tashqi» va shaklni tanlaydi */
async function chizishga(page: Page, shakl: string): Promise<Joy> {
  await begona(page); await page.addInitScript(() => localStorage.setItem('mr-lang', 'uz'));
  await page.goto('./binokor.html'); await page.click('#bkpNew'); await page.waitForURL(/binokor\.html\?p=s_/);
  await page.waitForFunction(() => typeof BINOKOR !== 'undefined' && !!BINOKOR.holat()); await expect(page.locator('#reja .oqd')).toHaveCount(7);
  await page.click('[data-amal=asbob][data-v=devor]'); await page.locator('#tomoni button', { hasText: 'Tashqi' }).click(); await page.locator(`#shakl button[title="${shakl}"]`).click();
  await page.waitForTimeout(700); const o = await page.evaluate(() => { const S = BINOKOR.holat(), M = (k: string) => { const g = document.querySelector(`#reja [data-oq="${k}"]`)!.getBoundingClientRect(); return [g.x + g.width / 2, g.y + g.height / 2]; }; const X = S.oq.x, Y = S.oq.y, a = M('x:' + X[0][0]), b = M('x:' + X[X.length - 1][0]), c = M('y:' + Y[0][0]); return { x0: a[0], s: (b[0] - a[0]) / (X[X.length - 1][1] - X[0][1]), y0: c[1] }; });
  return (x, y) => [o.x0 + x * o.s, o.y0 + y * o.s];
}
const bor = async (page: Page, j: [number, number]) => { await page.mouse.move(j[0] - 9, j[1] - 5); await page.mouse.move(j[0], j[1], { steps: 3 }); await page.waitForTimeout(150); };
const bos = async (page: Page, j: [number, number]) => { await bor(page, j); await page.mouse.down(); await page.mouse.up(); await page.waitForTimeout(150); };
const shakl = (page: Page) => page.evaluate(() => TSD.shakl(BINOKOR.holat()));

test('Doira bino markazidan chiziladi, diametri yozilgandek chiqadi va bitta «Qaytarish» bilan toʻrtburchakka qaytadi', async ({ page }) => {
  const X = xatolar(page), j = await chizishga(page, 'Doira');
  await bos(page, j(9000, 6000)); await bor(page, j(15000, 9000)); await page.keyboard.type('13'); await page.keyboard.press('Enter');
  await expect.poll(async () => (await shakl(page))?.t).toBe('doira'); expect((await shakl(page)).eni).toBe(26000);
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await page.keyboard.press('Control+z');
  await expect.poll(async () => (await shakl(page))?.t ?? null).toBe(null); expect(X).toEqual([]);
});

test('Oval bino markazidan tortib chiziladi', async ({ page }) => {
  const X = xatolar(page), j = await chizishga(page, 'Oval');
  await bos(page, j(9000, 6000)); await bos(page, j(19000, 13000));
  await expect.poll(async () => (await shakl(page))?.t).toBe('oval'); const s = await shakl(page); expect(s.eni).toBeGreaterThan(s.boyi); expect(X).toEqual([]);
});

test('Tashqi devor yon tomonga tortilsa yoy boʻlib egiladi, qolgan tomonlari toʻgʻri qoladi', async ({ page }) => {
  const X = xatolar(page), j = await chizishga(page, 'Yoy');
  await bos(page, j(9000, 0)); await bos(page, j(9000, -2000));
  await expect.poll(async () => (await shakl(page))?.t).toBe('yoy'); const { h } = await shakl(page); expect(h.H).toBeGreaterThan(1500); expect(h.H).toBeLessThan(2500);
  expect(h).toMatchObject({ O: 0, K: 0, C: 0 }); expect(X).toEqual([]);
});

test('Burchagi ikki tomonini bosib kesiladi', async ({ page }) => {
  const X = xatolar(page), j = await chizishga(page, 'Toʻgʻri');
  await bos(page, j(14000, 0)); await bos(page, j(18000, 3000));
  await expect.poll(() => page.evaluate(() => Object.keys(QSH.kesiklar(BINOKOR.holat()) || {}).length)).toBe(1); expect(X).toEqual([]);
});
