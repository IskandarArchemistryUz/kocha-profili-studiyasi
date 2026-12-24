import { test, expect, type Page } from './fx';
import { och, son, tayyor, xatolar, yomon } from './binokor-soxta';

/* 23.12 (egasi: «Barcha servizlarga … kerak app») — Binokor telefonda: binoni aylantirib koʻrish, katakni ushlab turini almashtirish, xonalar, tekshiruv, buyruq.
   Qabul testi: hisob kompyuterdagi Binokor dvijokidan; har tahrir bitta «Qaytarish» bilan ortga qaytadi; taklif qabul qilinmaguncha bino oʻzgarmaydi. */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const T = (page: Page, s: string) => page.locator(`.bktl ${s}`), kut = (page: Page) => page.waitForTimeout(900);

test('Binokor telefonda: katak turi va oʻlchami, qaytarish', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page); await och(page, '.bktl'); await expect.poll(() => yomon(page, '.bktl')).toEqual([]); await expect(T(page, '#binQaytar')).toBeDisabled();
  await page.touchscreen.tap(190, 330); await expect(T(page, '[data-k=deraza]')).toBeVisible(); await kut(page); await expect.poll(() => yomon(page, '.bktl')).toEqual([]);
  const yor = T(page, '#binYorug'), y0 = await yor.innerText(); const devor = T(page, '[data-k=devor]'); await expect(devor).toHaveAttribute('aria-pressed', 'false'); await devor.tap(); await expect(T(page, '[data-k=devor]')).toHaveAttribute('aria-pressed', 'true'); await expect.poll(async () => (await yor.count()) ? yor.innerText() : '').not.toBe(y0); /* oyna yopilsa, xona yorugʻligi qayta hisoblanadi */ await expect(T(page, '#binQaytar')).toBeEnabled();
  await T(page, '#binQaytar').tap(); await expect(T(page, '#binQaytar')).toBeDisabled(); expect(errs).toEqual([]);
});

test('Binokor telefonda: fasad, xonalar va tekshiruv', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page); await och(page, '.bktl'); await T(page, '#binQop').tap(); await expect(T(page, '[data-f]')).toHaveCount(16); await kut(page); await expect.poll(() => yomon(page, '.bktl')).toEqual([]); await T(page, '[data-f]').nth(3).tap(); await expect(T(page, '[data-f]').nth(3)).toHaveAttribute('aria-pressed', 'true'); await expect(T(page, '#binQaytar')).toBeEnabled(); await page.keyboard.press('Escape'); await kut(page);
  await T(page, '[data-b=xona]').tap(); await expect(T(page, 'button[data-n]').first()).toBeVisible(); await kut(page); await expect.poll(() => yomon(page, '.bktl')).toEqual([]);
  await T(page, '[data-b=tek]').tap(); await expect(T(page, '.tel-qt[data-t]').first()).toBeVisible(); expect(await T(page, '.tel-qt[data-t]').count()).toBeGreaterThan(4); await kut(page); await expect.poll(() => yomon(page, '.bktl')).toEqual([]); await T(page, '.tel-qt[data-t]').first().tap(); await expect(page.locator('.bktl')).toHaveClass(/kartada/); expect(errs).toEqual([]);
});

test('Binokor telefonda: buyruq taklif beradi, qabul qilinsa maydon oʻzgaradi; toʻliq koʻrinish', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page); await och(page, '.bktl'); const m0 = son(await T(page, '#binMaydon').innerText()); expect(m0).toBeGreaterThan(100);
  await T(page, '[data-b=buy]').tap(); await expect(T(page, '#binBuyruq')).toBeVisible(); await expect.poll(() => yomon(page, '.bktl')).toEqual([]); await T(page, '[data-buy]').first().tap(); await expect(T(page, '#binTaklif')).toBeVisible(); await kut(page); await T(page, '#binRad').tap(); await expect(T(page, '#binTaklif')).not.toBeInViewport(); await expect(T(page, '#binQaytar')).toBeDisabled();
  await T(page, '[data-b=buy]').tap(); await T(page, '[data-buy]').first().tap(); await expect(T(page, '#binTaklif')).toBeVisible(); await T(page, '#binQabul').tap(); await expect(T(page, '#binQaytar')).toBeEnabled(); await T(page, '[data-b=bino]').tap(); await expect.poll(async () => son(await T(page, '#binMaydon').innerText())).not.toBe(m0);
  await T(page, '#binMenyu').tap(); await expect(page.locator('#binRasm')).toBeVisible(); await page.waitForTimeout(400); await page.locator('#binMavzu').tap(); await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark'); await kut(page); await expect.poll(() => yomon(page, '.bktl')).toEqual([]); expect(errs).toEqual([]);
});

test('Binokor telefonda: barmoqni bosib tursa nusxa menyusi ochiladi', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page); await och(page, '.bktl'); const bosib = async (x: number, y: number) => { await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(750); await page.mouse.up(); }; await bosib(190, 330); await expect(page.locator('#binNusxa')).toBeVisible(); await page.waitForTimeout(400); await page.locator('#binNusxa').tap(); await expect(page.locator('#binNusxa')).toHaveCount(0); await page.waitForTimeout(500);
  await bosib(190, 390); await expect(page.locator('#binQoyish')).toBeVisible(); await page.waitForTimeout(400); await page.locator('#binQoyish').tap(); await expect(page.locator('#binQoyish')).toHaveCount(0); await tayyor(page, '.bktl'); expect(errs).toEqual([]);
});

test('Binokor telefonda: loyiha kompyuterdagi bilan bitta, roʻyxatga qaytadi, toʻliq koʻrinishdan qaytish bor', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page); await page.goto('binokor.html'); await page.locator('#bkpNew').tap(); await expect(page).toHaveURL(/binokor-qurilma\.html\?p=s_/); await tayyor(page, '.bktl');
  const id = new URL(page.url()).searchParams.get('p')!, m0 = son(await T(page, '#binMaydon').innerText()); await T(page, '[data-b=buy]').tap(); await T(page, '#binBuyruq').fill('Binoni 9 qavat qil'); await page.keyboard.press('Enter'); await T(page, '#binQabul').tap(); await expect(T(page, '#binQaytar')).toBeEnabled();
  await T(page, '#binOrqa').tap(); await expect(page).toHaveURL(/binokor\.html$/); await expect(page.locator('.bkp-card')).toHaveCount(1); expect(await page.evaluate(i => !!localStorage.getItem(`svcthumb@${i}`), id)).toBe(true);
  await page.goto(`binokor.html?p=${id}`); await tayyor(page, '.bktl'); expect(son(await T(page, '#binMaydon').innerText())).toBeGreaterThan(m0); await T(page, '#binMenyu').tap(); await page.waitForTimeout(400); await page.locator('#binToliq').tap(); await expect(page).toHaveURL(new RegExp(`binokor\\.html\\?p=${id}$`)); await expect(page.locator('#uch')).toBeVisible();
  await page.locator('.um-btn[aria-haspopup]').tap(); /* sozlama.js oxirida yuklanadi */ await page.locator('.um-tel').tap(); await tayyor(page, '.bktl'); expect(errs).toEqual([]);
});

test('Binokor telefonda: yozuvlar Labning oʻz shriftida', async ({ page }) => {
  await och(page, '.bktl');
  await expect(page.locator('.bktl button').first()).toHaveCSS('font-family', /^Archivo/);
});

test('Binokor telefonda: xonadon tugmalari bitta qatorda', async ({ page }) => {
  await och(page, '.bktl'); await T(page, '[data-b=xona]').tap(); const b = T(page, '.bkx .tel-seg button'); await expect(b.first()).toBeVisible();
  const qator = await b.evaluateAll(l => l.map(e => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map(q => Math.round(q.top))).size; }));
  expect(qator).toEqual(qator.map(() => 1)); expect(await yomon(page, '.bktl')).toEqual([]);
});
