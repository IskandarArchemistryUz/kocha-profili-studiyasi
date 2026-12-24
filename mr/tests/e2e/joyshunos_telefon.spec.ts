import { test, expect, type Page } from './fx';
import { boyoq, och, soxta, xatolar, yomon } from './joy-soxta';

/* 23.12 (egasi: «Barcha servizlarga … kerak app») — Joyshunos telefonda: joyda turib koʻrish va odam sanash.
   Qabul testi: pasport, quyosh, yurish va sanash haqiqiy maʼlumotdan; qisqa sanoq soatlik songa aylantirilmaydi; internet yoʻq boʻlsa qayta urinish bor. */
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const T = (page: Page, s: string) => page.locator(`.joytl ${s}`), tab = (page: Page, b: string) => T(page, `.tel-past [data-b=${b}]`).tap();

test('Joyshunos telefonda: pasport qatlamlari, quyosh, yurish', async ({ page }) => {
  test.setTimeout(120_000); const errs = xatolar(page); await soxta(page); await och(page, '.joytl'); await expect.poll(() => boyoq(page), { timeout: 8000 }).toBeGreaterThan(.01); await expect.poll(() => yomon(page, '.joytl')).toEqual([]);
  for (const q of ['relyef', 'shovqin', 'aholi']) { await T(page, `.jyt [data-q=${q}]`).tap(); await expect(T(page, `.jyt [data-q=${q}]`)).toHaveAttribute('aria-selected', 'true'); await expect(T(page, '.jyr b').first()).toHaveText(/\d/, { timeout: 15_000 }); }
  await page.waitForTimeout(400); await expect.poll(() => yomon(page, '.joytl')).toEqual([]);
  await tab(page, 'quyosh'); await expect(T(page, '#joyOsmon')).toBeVisible(); await page.waitForTimeout(2400); const a = await T(page, '#joyOsmon').getAttribute('aria-valuetext'); await T(page, '#joyOsmon').focus(); for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight'); await expect(T(page, '#joyOsmon')).not.toHaveAttribute('aria-valuetext', a ?? ''); await expect.poll(() => yomon(page, '.joytl')).toEqual([]);
  await tab(page, 'yurish'); await expect(T(page, '[data-x=maktab]')).toContainText(/\d/, { timeout: 8000 }); await page.waitForTimeout(1800); await expect.poll(() => yomon(page, '.joytl')).toEqual([]); await T(page, '[data-x=maktab]').tap(); await page.waitForTimeout(1900); await expect(T(page, '.jyp')).toContainText(/daqiqa/); expect(errs).toEqual([]);
});

test('Joyshunos telefonda: sanash va saqlangan natija; bir daqiqadan kam boʻlsa soatlik son yoʻq', async ({ page }) => {
  test.setTimeout(120_000); const errs = xatolar(page); await soxta(page); await och(page, '.joytl'); await tab(page, 'sanash'); await expect(T(page, '[data-j]')).toHaveCount(3); await page.waitForTimeout(700); await expect.poll(() => yomon(page, '.joytl')).toEqual([]);
  await T(page, '[data-j="0"]').tap(); await expect(T(page, '.jyo').first()).toBeVisible(); await page.waitForTimeout(600); for (let i = 0; i < 5; i++) await T(page, '.jyo').first().tap(); await expect(T(page, '.jyo b').first()).toHaveText('5'); await expect.poll(() => yomon(page, '.joytl')).toEqual([]);
  await T(page, '#joyTugat').tap(); await expect(T(page, '#joyNatija, .jys').first()).toBeVisible(); await expect(page.locator('.joytl')).toContainText('Soatlik son uchun kamida bir daqiqa sanang'); await expect(page.locator('.joytl .jyp')).not.toContainText('kishi/soat'); await expect(T(page, '#joyMosla')).toHaveCount(0); expect(errs).toEqual([]);
});

test('Joyshunos telefonda: xarita kelmasa qayta urinish, toʻliq koʻrinishdan qaytish', async ({ page }) => {
  test.setTimeout(150_000); const errs = xatolar(page), h = await soxta(page, { xarita: false }); await och(page, '.joytl', false); await expect(T(page, '#joyQayta')).toBeVisible({ timeout: 90_000 }); h.xarita = true; await T(page, '#joyQayta').tap(); await expect(T(page, '.joykut')).toBeHidden({ timeout: 40_000 });
  await page.waitForTimeout(700); await T(page, '#joyMenyu').tap(); await page.waitForTimeout(400); await expect.poll(() => yomon(page, '.joytl')).toEqual([]); await T(page, '.tel-qt').filter({ hasText: 'Toʻliq koʻrinish' }).tap(); await expect(page.locator('#joyQayt')).toBeVisible({ timeout: 40_000 }); await page.locator('#joyQayt').tap(); await expect(page.locator('.joytl')).toBeVisible({ timeout: 40_000 }); expect(errs).toEqual([]);
});

test('Joyshunos telefonda: yozuvlar Labning oʻz shriftida', async ({ page }) => {
  await soxta(page); await och(page, '.joytl', false);
  await expect(page.locator('.joytl button').first()).toHaveCSS('font-family', /^Archivo/);
});
