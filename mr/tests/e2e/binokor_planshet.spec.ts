import { test, expect, type Page } from './fx';
import { och, son, sur, tayyor, xatolar, yomon } from './binokor-soxta';

/* 23.12 (egasi: «Barcha servizlarga … kerak app») — Binokor planshetda: epyur stoli (reja fasad ustida, hajm yonida).
   Qabul testi: dastak surilsa qavat va chiqiq oʻzgaradi; qalamda toʻrtburchak deraza oʻlchamini beradi; devor surilsa ikki xona birga hisoblanadi; dvijokning oʻz varaqlari ochiladi. */
test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true });
const T = (page: Page, s: string) => page.locator(`.bkpl ${s}`), kut = (page: Page, ms = 900) => page.waitForTimeout(ms), qavat = async (page: Page) => son(await T(page, '.bkkp').innerText());

test('Binokor planshetda: dastaklar qavat va chiqiqni oʻzgartiradi, qaytarish', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page); await och(page, '.bkpl'); await expect.poll(() => yomon(page, '.bkpl')).toEqual([]); const n0 = await qavat(page); expect(n0).toBeGreaterThan(2);
  await sur(page, '#binTomF', 0, -80); await expect.poll(() => qavat(page)).toBeGreaterThan(n0); await T(page, '#binQaytar').tap(); await expect.poll(() => qavat(page)).toBe(n0); await kut(page);
  const oldin = await T(page, '#chiqiq, [aria-label="Birinchi qavat"][role=slider]').first().getAttribute('aria-valuetext'); await sur(page, '#binChiqD', 30, 45); await expect(T(page, '#binQaytar')).toBeEnabled(); expect(await T(page, '#chiqiq, [aria-label="Birinchi qavat"][role=slider]').first().getAttribute('aria-valuetext')).not.toBe(oldin); await expect.poll(() => yomon(page, '.bkpl')).toEqual([]); expect(errs).toEqual([]);
});

test('Binokor planshetda: qalam bilan deraza va yana bir qavat', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page); await och(page, '.bkpl'); const n0 = await qavat(page), t = (await T(page, '#binTomF').boundingBox())!; await T(page, '#binQalam').tap(); await expect(T(page, '#binQalam')).toHaveAttribute('aria-pressed', 'true');
  const ch = async (P: [number, number][]) => { await page.mouse.move(...P[0]); await page.mouse.down(); for (const p of P.slice(1)) await page.mouse.move(...p, { steps: 4 }); await page.mouse.up(); await kut(page, 700); };
  const f = (await T(page, '.bkq.fasad').boundingBox())!; await ch([[210, 585], [245, 585], [245, 612], [210, 612], [210, 587]]); await expect(T(page, '#binYop')).toBeVisible(); await expect(T(page, '#binQaytar')).toBeEnabled(); await T(page, '#binYop').tap(); await kut(page);
  await ch([[f.x + 60, t.y + 4], [f.x + 150, t.y + 2], [f.x + 270, t.y + 4], [f.x + 300, t.y + 3]]); await expect.poll(() => qavat(page)).toBe(n0 + 1); expect(errs).toEqual([]);
});

test('Binokor planshetda: reja, qoplama, tekshiruv, varaqlar va tik holat', async ({ page }) => {
  test.setTimeout(200_000); const errs = xatolar(page); await och(page, '.bkpl');
  for (const k of ['hajm', 'fasad', 'reja', 'qop', 'tek', 'buy']) { await T(page, `[data-b=${k}]`).tap(); await expect(T(page, `[data-b=${k}]`)).toHaveAttribute('aria-pressed', 'true'); await kut(page); await expect.poll(() => yomon(page, '.bkpl')).toEqual([]); if (k === 'reja') { const x = async () => (await T(page, '.tel-qt[data-n] .o').allInnerTexts()).join(' '), a = await x(), b = (await T(page, '.bkdst').boundingBox())!; await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 30, b.y + b.height / 2, { steps: 6 }); await page.mouse.up(); await expect.poll(x).not.toBe(a); } }
  await T(page, '[data-b=varaq]').tap(); await expect(T(page, '[data-v]')).toHaveCount(4, { timeout: 30_000 }); await expect(T(page, '.bkqg svg')).toBeVisible(); await T(page, '[data-v]').nth(1).tap(); await expect(T(page, '[data-v]').nth(1)).toHaveAttribute('aria-pressed', 'true', { timeout: 20_000 });
  const y = page.waitForEvent('download', { timeout: 40_000 }); await T(page, '#binVaraqU').tap(); expect((await y).suggestedFilename()).toMatch(/\.png$/);
  await T(page, '[data-b=epyur]').tap(); await page.setViewportSize({ width: 820, height: 1180 }); await expect(page.locator('.bkpl')).toHaveClass(/tik/); await kut(page); await expect.poll(() => yomon(page, '.bkpl')).toEqual([]); expect(errs).toEqual([]);
});

test('Binokor planshetda: hovli tomoni va chap qoʻl', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page); await och(page, '.bkpl'); await T(page, '[data-s=H]').tap(); await expect(T(page, '.bkq.reja .tesk')).toBeAttached(); await expect(T(page, '[data-s=H]')).toHaveAttribute('aria-pressed', 'true');
  await T(page, '#binMenyu').tap(); await page.waitForTimeout(500); await page.locator('#binChapqol').tap(); await page.waitForLoadState(); await tayyor(page, '.bkpl'); await expect(page.locator('.bkpl')).toHaveClass(/chapqol/); expect((await T(page, '.yon').boundingBox())!.x).toBe(0); await expect.poll(() => yomon(page, '.bkpl')).toEqual([]); expect(errs).toEqual([]);
});

test('Binokor planshetda: yozuvlar Labning oʻz shriftida', async ({ page }) => {
  await och(page, '.bkpl');
  await expect(page.locator('.bkpl button').first()).toHaveCSS('font-family', /^Archivo/);
});
