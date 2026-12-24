import { test, expect, type Page } from './fx';
import { boyoq, och, son, soxta, xatolar, yomon } from './joy-soxta';

/* 23.12 (egasi: «Barcha servizlarga … kerak app») — Joyshunos planshetda: tahlil stoli.
   Qabul testi: pasport qatori ham raqam, ham qatlam; qalam bilan kesim va maydon; kesim yoʻlga aylansa yurish qayta hisoblanadi; kalka; A3 varaq. */
test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });
const T = (page: Page, s: string) => page.locator(`.joypl ${s}`), chiz = async (page: Page, P: [number, number][]) => { await page.mouse.move(...P[0]); await page.mouse.down(); for (const p of P.slice(1)) await page.mouse.move(...p, { steps: 5 }); await page.mouse.up(); };

test('Joyshunos planshetda: pasport qatorlari, quyosh soati, tik holat', async ({ page }) => {
  test.setTimeout(120_000); const errs = xatolar(page); await soxta(page); await och(page, '.joypl'); await expect(T(page, '[data-q]')).toHaveCount(9); await expect(T(page, '[data-q=yurish]')).toHaveAttribute('aria-expanded', 'true'); await expect(T(page, '.jykp')).toContainText('maktabgacha'); await expect.poll(() => boyoq(page), { timeout: 8000 }).toBeGreaterThan(.01); await expect.poll(() => yomon(page, '.joypl')).toEqual([]);
  for (const q of ['relyef', 'shovqin', 'aholi', 'sanash', 'quyosh']) { await T(page, `[data-q=${q}]`).tap(); await expect(T(page, `[data-q=${q}]`)).toHaveAttribute('aria-expanded', 'true'); await page.waitForTimeout(500); await expect.poll(() => yomon(page, '.joypl')).toEqual([]); }
  await page.waitForTimeout(1900); const a = son(await T(page, '[data-q=quyosh] .o').innerText()); await T(page, '[data-k="0"]').tap(); await expect.poll(async () => son(await T(page, '[data-q=quyosh] .o').innerText())).toBeGreaterThanOrEqual(a); await T(page, '#joyKunlar').focus(); const v = await T(page, '#joyKunlar').getAttribute('aria-valuetext'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await expect(T(page, '#joyKunlar')).not.toHaveAttribute('aria-valuetext', v ?? '');
  await page.setViewportSize({ width: 820, height: 1180 }); await expect(page.locator('.joypl')).toHaveClass(/tik/); await expect(T(page, '.jyong')).toBeVisible(); await page.waitForTimeout(500); await expect.poll(() => yomon(page, '.joypl')).toEqual([]); await expect.poll(() => boyoq(page)).toBeGreaterThan(.01); expect(errs).toEqual([]);
});

test('Joyshunos planshetda: qalam — kesim, yangi yoʻl, maydon', async ({ page }) => {
  test.setTimeout(120_000); const errs = xatolar(page); await soxta(page); await och(page, '.joypl'); await T(page, '[data-q=relyef]').tap(); await page.waitForTimeout(900); await T(page, '#joyQalam').tap(); await chiz(page, [[330, 330], [460, 440], [620, 560]]); await expect(T(page, '.yon h2')).toHaveText('Kesim'); await page.waitForTimeout(500); await expect.poll(() => yomon(page, '.joypl')).toEqual([]);
  await T(page, '#joyYol').tap(); await expect(T(page, '[data-yol="0"]')).toBeVisible(); await expect(page.locator('body')).toContainText(/oʻrniga|oʻzgartirmadi/); await page.waitForTimeout(1900); await expect.poll(() => yomon(page, '.joypl')).toEqual([]);
  const A: [number, number][] = Array.from({ length: 17 }, (_, i) => [440 + 170 * Math.cos(i / 16 * 6.283), 620 + 110 * Math.sin(i / 16 * 6.283)]); await chiz(page, A); await expect(T(page, '.yon h2')).toHaveText('Maydon'); const q = T(page, '.yon .tel-qt').filter({ hasText: /^Binolar/ }); expect(son(await q.locator('.o').innerText())).toBeGreaterThan(5);
  await T(page, '#joyQayt2').tap(); await T(page, '[data-yol="0"] button').tap(); await expect(T(page, '[data-yol]')).toHaveCount(0); expect(errs).toEqual([]);
});

test('Joyshunos planshetda: kalka va A3 varaq, toʻliq koʻrinishdan qaytish', async ({ page }) => {
  test.setTimeout(120_000); const errs = xatolar(page); await soxta(page); await och(page, '.joypl'); await T(page, '[data-m=kalka]').tap(); await expect(T(page, '#joyKalka')).toBeVisible(); await page.waitForTimeout(700); await T(page, '#joyKalka [data-k=shovqin]').tap(); await expect(T(page, '#joyKalka [data-k=shovqin]')).toHaveAttribute('aria-pressed', 'true');
  const b = (await T(page, '.jykh').boundingBox())!; await chiz(page, [[b.x + 30, b.y + 20], [b.x + 90, b.y + 60]]); await expect.poll(async () => (await T(page, '.jykh').boundingBox())!.x).toBeGreaterThan(b.x + 30); await expect.poll(() => yomon(page, '.joypl')).toEqual([]);
  await T(page, '[data-m=varaq]').tap(); await expect(T(page, '#joyVaraq')).toBeVisible(); await expect(T(page, '#joyKalka')).toHaveCount(0); await page.waitForTimeout(1200); const z = await boyoq(page, '#joyVaraq'); expect(z).toBeGreaterThan(.02); await T(page, '[data-v=relyef]').tap(); await expect(T(page, '[data-v=relyef]')).toHaveAttribute('aria-pressed', 'false'); await expect(T(page, '[data-v=issiq]')).toBeDisabled(); await expect.poll(() => yomon(page, '.joypl')).toEqual([]);
  const y = page.waitForEvent('download'); await T(page, '#joyVaraqUl').tap(); expect((await y).suggestedFilename()).toMatch(/\.png$/); await T(page, '[data-m=varaq]').tap(); await expect(T(page, '[data-q]')).toHaveCount(9);
  await T(page, '#joyMenyu').tap(); await T(page, '#joyToliq').tap(); await expect(page.locator('#joyQayt')).toBeVisible({ timeout: 40_000 }); await page.locator('#joyQayt').tap(); await expect(page.locator('.joypl')).toBeVisible({ timeout: 40_000 }); expect(errs).toEqual([]);
});

test('Joyshunos planshetda: yozuvlar Labning oʻz shriftida', async ({ page }) => {
  await soxta(page); await och(page, '.joypl', false);
  await expect(page.locator('.joypl button').first()).toHaveCSS('font-family', /^Archivo/);
});
