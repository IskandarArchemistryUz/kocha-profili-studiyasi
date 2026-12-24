import { test, expect } from './fx';

/** Koʻchasoz B · «3D» (24.12): alohida koʻrinish — Akso (SVG) oʻz holida; aylantirish, masshtab, yer osti qatlami, PNG */
type P = import('@playwright/test').Page;
const och = async (page: P, lang = 'uz') => {
  await page.route(/fonts\.g/, r => r.abort());
  await page.addInitScript(l => localStorage.setItem('mr-lang', l), lang);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('./kochasoz.html?asosiy=1&beta=0#/b');
  await expect(page.locator('.ws-b')).toBeVisible();
  await page.locator('.ws-b main .seg button', { hasText: /^3D$/ }).click();
  await expect(page.locator('[data-axo3d][data-tayyor]')).toBeVisible({ timeout: 45_000 });
};
const rasm = (page: P) => page.evaluate(() => (document.querySelector('[data-axo3d] canvas') as HTMLCanvasElement).toDataURL('image/png').length);

test('B · 3D: chiziladi, aylanadi, yaqinlashadi; Aksoga qaytganda olib tashlanadi', async ({ page }) => {
  await och(page);
  const w = page.locator('[data-axo3d]'), cv = w.locator('canvas');
  await expect(w.locator('.cap')).toContainText('3D koʻrinish');
  expect(Number(await w.getAttribute('data-uchburchak'))).toBeGreaterThan(20_000);
  const a = await rasm(page), b = (await cv.boundingBox())!; expect(a).toBeGreaterThan(50_000);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 160, b.y + b.height / 2, { steps: 3 }); await page.mouse.up();
  await expect.poll(() => rasm(page), { timeout: 20_000 }).not.toBe(a);
  await w.locator('[data-zm3=in]').click(); await expect(w.locator('.pct')).toHaveText('125%');
  await w.locator('[data-zm3=fit]').click(); await expect(w.locator('.pct')).toHaveText('100%');
  await w.locator('[data-axoq]').click(); await expect(w.locator('[data-axoq]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.ws-b main .seg button', { hasText: 'Aksonometriya' }).click();
  await expect(w).toHaveCount(0);
});

test('B · 3D: PNG eksport va ruscha', async ({ page }) => {
  await och(page, 'ru');
  await expect(page.locator('[data-axo3d] .cap')).toContainText('Перетащите');
  await page.locator('[data-ksexp]').click();
  const dl = page.waitForEvent('download', { timeout: 45_000 });
  await page.locator('.ks-menu button', { hasText: 'PNG 2×' }).click();
  expect((await dl).suggestedFilename()).toMatch(/\.png$/);
});
